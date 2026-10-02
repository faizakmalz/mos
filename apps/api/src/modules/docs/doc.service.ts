import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Inject,
  forwardRef,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import type { Readable } from 'node:stream'
import { Document, Packer, Paragraph } from 'docx'
import { DocEntity, DocType } from './entities/doc.entity'
import type { CreateDocDto } from './dto/create-doc.dto'
import type { UpdateDocDto } from './dto/update-doc.dto'
import { ActivityService } from '../activity/activity.service'
import { AbstractStorageService } from '../../common/storage/storage.types'
import {
  applyPagination,
  DEFAULT_LIMIT,
  type Pagination,
} from '../../common/pagination/list-pagination'

export interface DocFilters {
  scope?: 'workspace' | 'project' | 'personal'
  projectId?: string
  archived?: boolean
  pinned?: boolean
  type?: DocType
}

const MIME_BY_TYPE: Record<DocType, string> = {
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
}

@Injectable()
export class DocService {
  constructor(
    @InjectRepository(DocEntity)
    private readonly docRepo: Repository<DocEntity>,
    @Inject(forwardRef(() => ActivityService))
    private readonly activityService: ActivityService,
    @Inject(AbstractStorageService)
    private readonly storage: AbstractStorageService,
  ) {}

  private fileKey(workspaceId: string, id: string, ext: string): string {
    return `docs/${workspaceId}/${id}.${ext}`
  }

  async createBlank(
    workspaceId: string,
    userId: string,
    dto: CreateDocDto,
    scope: 'workspace' | 'personal' = 'workspace',
  ): Promise<DocEntity> {
    const ext = dto.type
    const fileName = `${dto.title}.${ext}`
    const doc = this.docRepo.create({
      workspaceId,
      createdBy: userId,
      updatedBy: userId,
      title: dto.title,
      type: dto.type,
      projectId: dto.projectId ?? null,
      profileId: scope === 'personal' ? userId : null,
      fileKey: null,
      fileName,
      mimeType: MIME_BY_TYPE[dto.type],
      isPinned: dto.isPinned ?? false,
      position: dto.position ?? 0,
      version: 1,
    })
    await this.docRepo.save(doc)
    doc.fileKey = this.fileKey(workspaceId, doc.id, ext)
    await this.docRepo.save(doc)

    // Generate a blank document binary and persist it.
    if (dto.type === 'docx') {
      await this.writeBlankDocx(doc)
    } else {
      await this.writeBlankXlsx(doc)
    }

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'doc',
      entityId: doc.id,
      event: 'doc.created',
      payload: { title: doc.title, scope },
    })
    return doc
  }

  async upload(
    workspaceId: string,
    userId: string,
    dto: CreateDocDto,
    file: Express.Multer.File,
    scope: 'workspace' | 'personal' = 'workspace',
  ): Promise<DocEntity> {
    if (!file?.buffer?.length) {
      throw new BadRequestException('A .docx or .xlsx file is required')
    }
    const type: DocType = dto.type
    const ext = type
    const fileName = file.originalname
    const doc = this.docRepo.create({
      workspaceId,
      createdBy: userId,
      updatedBy: userId,
      title: dto.title,
      type,
      projectId: dto.projectId ?? null,
      profileId: scope === 'personal' ? userId : null,
      fileKey: null,
      fileName,
      fileSize: file.size,
      mimeType: file.mimetype || MIME_BY_TYPE[type],
      isPinned: dto.isPinned ?? false,
      position: dto.position ?? 0,
      version: 1,
    })
    await this.docRepo.save(doc)
    doc.fileKey = this.fileKey(workspaceId, doc.id, ext)
    await this.docRepo.save(doc)
    await this.storage.upload(doc.fileKey!, file.buffer, doc.mimeType!)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'doc',
      entityId: doc.id,
      event: 'doc.created',
      payload: { title: doc.title, scope, fileName },
    })
    return doc
  }

  async findAll(
    workspaceId: string,
    userId: string,
    filters: DocFilters = {},
    pagination: Pagination = { limit: DEFAULT_LIMIT, offset: 0 },
  ): Promise<{ items: DocEntity[]; total: number }> {
    const qb = this.docRepo
      .createQueryBuilder('d')
      .where('d.workspace_id = :workspaceId', { workspaceId })
      .andWhere('d.deleted_at IS NULL')

    if (filters.scope === 'personal') {
      qb.andWhere('d.profile_id = :userId', { userId })
      qb.andWhere('d.project_id IS NULL')
    } else {
      qb.andWhere('d.profile_id IS NULL')
      if (filters.scope === 'project' && filters.projectId) {
        qb.andWhere('d.project_id = :projectId', { projectId: filters.projectId })
      } else if (filters.scope === 'project') {
        qb.andWhere('d.project_id IS NOT NULL')
      } else {
        qb.andWhere('d.project_id IS NULL')
      }
    }

    if (typeof filters.archived === 'boolean') {
      qb.andWhere('d.is_archived = :archived', { archived: filters.archived })
    }
    if (typeof filters.pinned === 'boolean') {
      qb.andWhere('d.is_pinned = :pinned', { pinned: filters.pinned })
    }
    if (filters.type) {
      qb.andWhere('d.type = :type', { type: filters.type })
    }

    return applyPagination(
      qb
        .orderBy('d.is_pinned', 'DESC')
        .addOrderBy('d.position', 'ASC')
        .addOrderBy('d.updated_at', 'DESC'),
      pagination,
    )
  }

  async findOne(id: string, workspaceId: string, userId?: string): Promise<DocEntity> {
    const doc = await this.docRepo.findOne({ where: { id, workspaceId } })
    if (!doc) throw new NotFoundException('Document not found')
    if (doc.profileId && doc.profileId !== userId) {
      throw new ForbiddenException('You do not have access to this document')
    }
    return doc
  }

  async update(
    id: string,
    workspaceId: string,
    userId: string,
    dto: UpdateDocDto,
  ): Promise<DocEntity> {
    const doc = await this.findOne(id, workspaceId, userId)
    const update: Partial<DocEntity> = { updatedBy: userId }

    if (dto.title !== undefined) update.title = dto.title
    if (dto.content !== undefined) update.content = dto.content
    if (dto.isPinned !== undefined) update.isPinned = dto.isPinned
    if (dto.isArchived !== undefined) update.isArchived = dto.isArchived
    if (dto.position !== undefined) update.position = dto.position

    Object.assign(doc, update)
    await this.docRepo.save(doc)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'doc',
      entityId: doc.id,
      event: 'doc.updated',
      payload: { title: doc.title },
    })
    return doc
  }

  async togglePin(id: string, workspaceId: string, userId: string, pinned: boolean): Promise<DocEntity> {
    const doc = await this.findOne(id, workspaceId, userId)
    doc.isPinned = pinned
    doc.updatedBy = userId
    await this.docRepo.save(doc)
    return doc
  }

  async archive(id: string, workspaceId: string, userId: string, archived: boolean): Promise<DocEntity> {
    const doc = await this.findOne(id, workspaceId, userId)
    doc.isArchived = archived
    doc.updatedBy = userId
    await this.docRepo.save(doc)
    return doc
  }

  /**
   * Soft-delete the row. The stored binary is deliberately RETAINED: this is a
   * soft delete, so the document must remain recoverable. Deleting the object
   * made the "soft" delete unrecoverable -- the row came back with `deleted_at`
   * cleared but its contents gone for good.
   *
   * Purging orphaned objects is a separate concern and should be a scheduled job
   * that only removes objects for rows still soft-deleted after a retention
   * window.
   */
  async delete(id: string, workspaceId: string, userId: string): Promise<void> {
    const doc = await this.findOne(id, workspaceId, userId)
    await this.docRepo.softRemove(doc)
    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'doc',
      entityId: doc.id,
      event: 'doc.deleted',
      payload: { title: doc.title },
    })
  }

  /** Persist a replacement binary for an existing doc (e.g. xlsx save-back). */
  async saveFile(id: string, workspaceId: string, userId: string, file: Express.Multer.File): Promise<DocEntity> {
    if (!file?.buffer?.length) {
      throw new BadRequestException('A .docx or .xlsx file is required')
    }
    const doc = await this.findOne(id, workspaceId, userId)
    doc.fileSize = file.size
    doc.mimeType = file.mimetype || doc.mimeType
    doc.version += 1
    doc.updatedBy = userId
    if (!doc.fileKey) {
      doc.fileKey = this.fileKey(workspaceId, doc.id, doc.type)
    }
    await this.storage.upload(doc.fileKey, file.buffer, doc.mimeType!)
    await this.docRepo.save(doc)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'doc',
      entityId: doc.id,
      event: 'doc.file_saved',
      payload: { title: doc.title, version: doc.version },
    })
    return doc
  }

  async download(
    id: string,
    workspaceId: string,
    userId?: string,
  ): Promise<{ stream: Readable; size?: number; fileName: string; mimeType: string }> {
    const doc = await this.findOne(id, workspaceId, userId)
    if (!doc.fileKey) throw new BadRequestException('Document has no file yet')
    // Streamed rather than buffered: a 25 MB document previously had to be held
    // in memory in full, and several concurrent downloads could exhaust the heap.
    const object = await this.storage.getStream(doc.fileKey)
    return {
      stream: object.stream,
      size: object.size ?? doc.fileSize ?? undefined,
      fileName: doc.fileName ?? `${doc.title}.${doc.type}`,
      mimeType: doc.mimeType ?? MIME_BY_TYPE[doc.type],
    }
  }

  /** Generate a signed URL for direct access (R2 mode). */
  async signedUrl(id: string, workspaceId: string, userId?: string): Promise<string> {
    const doc = await this.findOne(id, workspaceId, userId)
    if (!doc.fileKey) throw new BadRequestException('Document has no file yet')
    return this.storage.getSignedUrl(doc.fileKey, 3600)
  }

  private async writeBlankDocx(doc: DocEntity): Promise<void> {
    const d = new Document({
      sections: [
        {
          children: [new Paragraph({ children: [] })],
        },
      ],
    })
    const buffer = await Packer.toBuffer(d)
    doc.fileSize = buffer.length
    await this.storage.upload(doc.fileKey!, buffer, doc.mimeType!)
    await this.docRepo.save(doc)
  }

  private async writeBlankXlsx(doc: DocEntity): Promise<void> {
    // Minimal valid xlsx (empty workbook) as bytes.
    const zip = await this.buildEmptyXlsx()
    doc.fileSize = zip.length
    await this.storage.upload(doc.fileKey!, zip, doc.mimeType!)
    await this.docRepo.save(doc)
  }

  private async buildEmptyXlsx(): Promise<Buffer> {
    const { zipSync } = await import('fflate')
    const files: Record<string, Uint8Array> = {
      '[Content_Types].xml': Buffer.from(
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`,
      ),
      '_rels/.rels': Buffer.from(
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
      ),
      'xl/workbook.xml': Buffer.from(
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets>
</workbook>`,
      ),
      'xl/_rels/workbook.xml.rels': Buffer.from(
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
</Relationships>`,
      ),
      'xl/worksheets/sheet1.xml': Buffer.from(
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData/></worksheet>`,
      ),
    }
    const zip = zipSync(files)
    return Buffer.from(zip)
  }

  async updateFileViaSave(doc: DocEntity, buffer: Buffer, mimeType: string): Promise<void> {
    doc.fileSize = buffer.length
    doc.mimeType = mimeType
    doc.version += 1
    if (!doc.fileKey) {
      doc.fileKey = this.fileKey(doc.workspaceId, doc.id, doc.type)
    }
    await this.storage.upload(doc.fileKey, buffer, doc.mimeType)
    await this.docRepo.save(doc)
  }
}