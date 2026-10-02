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
import { NoteEntity } from './entities/note.entity'
import type { CreateNoteDto } from './dto/create-note.dto'
import type { UpdateNoteDto } from './dto/update-note.dto'
import { ActivityService } from '../activity/activity.service'
import {
  applyPagination,
  DEFAULT_LIMIT,
  type Pagination,
} from '../../common/pagination/list-pagination'

export interface NoteFilters {
  scope?: 'workspace' | 'project' | 'personal'
  projectId?: string
  archived?: boolean
  pinned?: boolean
}

@Injectable()
export class NoteService {
  constructor(
    @InjectRepository(NoteEntity)
    private readonly noteRepo: Repository<NoteEntity>,
    @Inject(forwardRef(() => ActivityService))
    private readonly activityService: ActivityService,
  ) {}

  async create(workspaceId: string, userId: string, dto: CreateNoteDto): Promise<NoteEntity> {
    const note = this.noteRepo.create({
      workspaceId,
      createdBy: userId,
      updatedBy: userId,
      title: dto.title,
      projectId: dto.projectId ?? null,
      profileId: null, // personal notes are created via a dedicated flow
      content: dto.content ?? null,
      icon: dto.icon ?? null,
      color: dto.color ?? null,
      isPinned: dto.isPinned ?? false,
      position: dto.position ?? 0,
    })
    await this.noteRepo.save(note)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'note',
      entityId: note.id,
      event: 'note.created',
      payload: { title: note.title },
    })

    return note
  }

  async createPersonal(workspaceId: string, userId: string, dto: CreateNoteDto): Promise<NoteEntity> {
    const note = this.noteRepo.create({
      workspaceId,
      createdBy: userId,
      updatedBy: userId,
      title: dto.title,
      projectId: null,
      profileId: userId, // keyed to the current user (JWT sub == profileId)
      content: dto.content ?? null,
      icon: dto.icon ?? null,
      color: dto.color ?? null,
      isPinned: dto.isPinned ?? false,
      position: dto.position ?? 0,
    })
    await this.noteRepo.save(note)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'note',
      entityId: note.id,
      event: 'note.created',
      payload: { title: note.title, scope: 'personal' },
    })

    return note
  }

  async findAll(
    workspaceId: string,
    userId: string,
    filters: NoteFilters = {},
    pagination: Pagination = { limit: DEFAULT_LIMIT, offset: 0 },
  ): Promise<{ items: NoteEntity[]; total: number }> {
    const qb = this.noteRepo
      .createQueryBuilder('n')
      .where('n.workspace_id = :workspaceId', { workspaceId })
      .andWhere('n.deleted_at IS NULL')

    // Personal notes are only ever visible to their owner.
    if (filters.scope === 'personal') {
      qb.andWhere('n.profile_id = :userId', { userId })
      qb.andWhere('n.project_id IS NULL')
    } else {
      // Shared notes (workspace/project) exclude personal ones.
      qb.andWhere('n.profile_id IS NULL')
      if (filters.scope === 'project' && filters.projectId) {
        qb.andWhere('n.project_id = :projectId', { projectId: filters.projectId })
      } else if (filters.scope === 'project') {
        qb.andWhere('n.project_id IS NOT NULL')
      } else {
        qb.andWhere('n.project_id IS NULL')
      }
    }

    if (typeof filters.archived === 'boolean') {
      qb.andWhere('n.is_archived = :archived', { archived: filters.archived })
    }
    if (typeof filters.pinned === 'boolean') {
      qb.andWhere('n.is_pinned = :pinned', { pinned: filters.pinned })
    }

    return applyPagination(
      qb
        .orderBy('n.is_pinned', 'DESC')
        .addOrderBy('n.position', 'ASC')
        .addOrderBy('n.updated_at', 'DESC'),
      pagination,
    )
  }

  async findOne(id: string, workspaceId: string, userId?: string): Promise<NoteEntity> {
    const note = await this.noteRepo.findOne({ where: { id, workspaceId } })
    if (!note) throw new NotFoundException('Note not found')
    if (note.profileId && note.profileId !== userId) {
      throw new ForbiddenException('You do not have access to this note')
    }
    return note
  }

  async update(
    id: string,
    workspaceId: string,
    userId: string,
    dto: UpdateNoteDto,
  ): Promise<NoteEntity> {
    const note = await this.findOne(id, workspaceId, userId)
    const update: Partial<NoteEntity> = { updatedBy: userId }

    if (dto.title !== undefined) update.title = dto.title
    if (dto.content !== undefined) update.content = dto.content
    if (dto.icon !== undefined) update.icon = dto.icon
    if (dto.color !== undefined) update.color = dto.color
    if (dto.isPinned !== undefined) update.isPinned = dto.isPinned
    if (dto.isArchived !== undefined) update.isArchived = dto.isArchived
    if (dto.position !== undefined) update.position = dto.position

    Object.assign(note, update)
    await this.noteRepo.save(note)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'note',
      entityId: note.id,
      event: 'note.updated',
      payload: { title: note.title },
    })

    return note
  }

  async togglePin(id: string, workspaceId: string, userId: string, pinned: boolean): Promise<NoteEntity> {
    const note = await this.findOne(id, workspaceId, userId)
    note.isPinned = pinned
    note.updatedBy = userId
    await this.noteRepo.save(note)
    return note
  }

  async archive(id: string, workspaceId: string, userId: string, archived: boolean): Promise<NoteEntity> {
    const note = await this.findOne(id, workspaceId, userId)
    note.isArchived = archived
    note.updatedBy = userId
    await this.noteRepo.save(note)
    return note
  }

  async delete(id: string, workspaceId: string, userId: string): Promise<void> {
    const note = await this.findOne(id, workspaceId, userId)
    await this.noteRepo.softRemove(note)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'note',
      entityId: note.id,
      event: 'note.deleted',
      payload: { title: note.title },
    })
  }

  async assertProjectAccess(note: NoteEntity, projectId: string | null): Promise<void> {
    if (note.profileId) return // personal notes skip project checks
    if (projectId && note.projectId !== projectId) {
      throw new BadRequestException('Note does not belong to this project')
    }
  }
}