import {
  BadRequestException,
  ForbiddenException,
  GoneException,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
  forwardRef,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { ConfigService } from '@nestjs/config'
import { IsNull, Repository } from 'typeorm'
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { ProjectPortalLinkEntity } from './entities/project-portal-link.entity'
import { PortalDeliverableEntity } from './entities/portal-deliverable.entity'
import { PortalCommentEntity } from './entities/portal-comment.entity'
import { ProjectEntity } from '../project/entities/project.entity'
import { ActivityService } from '../activity/activity.service'
import type {
  CreateDeliverableDto,
  CreatePortalLinkDto,
  RespondDeliverableDto,
  UpdateDeliverableDto,
} from './dto/portal.dto'

@Injectable()
export class PortalService {
  constructor(
    @InjectRepository(ProjectPortalLinkEntity)
    private readonly linkRepo: Repository<ProjectPortalLinkEntity>,
    @InjectRepository(PortalDeliverableEntity)
    private readonly deliverableRepo: Repository<PortalDeliverableEntity>,
    @InjectRepository(PortalCommentEntity)
    private readonly commentRepo: Repository<PortalCommentEntity>,
    @InjectRepository(ProjectEntity)
    private readonly projectRepo: Repository<ProjectEntity>,
    @Inject(forwardRef(() => ActivityService))
    private readonly activityService: ActivityService,
    private readonly configService: ConfigService,
  ) {}

  // ─── Internal Workspace Management ─────────────────────────────────────────

  async getProjectPortal(workspaceId: string, projectId: string) {
    const project = await this.assertProject(workspaceId, projectId)
    const link = await this.linkRepo.findOne({
      where: { workspaceId, projectId, revokedAt: IsNull() },
      order: { createdAt: 'DESC' },
    })

    const deliverables = await this.deliverableRepo.find({
      where: { workspaceId, projectId },
      order: { createdAt: 'DESC' },
    })

    const commentsByDeliverable = await this.loadCommentsMap(
      workspaceId,
      deliverables.map((d) => d.id),
    )

    return {
      project: {
        id: project.id,
        name: project.name,
        clientName: project.clientName,
        clientContact: project.clientContact,
        status: project.status,
      },
      link: link
        ? {
            id: link.id,
            token: link.token,
            hasPin: Boolean(link.pinHash),
            revisionLimit: link.revisionLimit,
            revisionCount: link.revisionCount,
            expiresAt: link.expiresAt,
            createdAt: link.createdAt,
          }
        : null,
      deliverables: deliverables.map((d) => ({
        ...d,
        comments: commentsByDeliverable.get(d.id) ?? [],
      })),
    }
  }

  async createOrRotateLink(
    workspaceId: string,
    projectId: string,
    userId: string,
    dto: CreatePortalLinkDto,
  ) {
    await this.assertProject(workspaceId, projectId)

    const previous = await this.linkRepo.findOne({
      where: { workspaceId, projectId, revokedAt: IsNull() },
      order: { createdAt: 'DESC' },
    })

    if (previous) {
      previous.revokedAt = new Date()
      previous.updatedBy = userId
      await this.linkRepo.save(previous)
    }

    const token = randomBytes(24).toString('base64url')
    const days = dto.expiresInDays ?? 30
    const link = this.linkRepo.create({
      workspaceId,
      projectId,
      createdBy: userId,
      token,
      pinHash: null,
      revisionLimit: dto.revisionLimit ?? previous?.revisionLimit ?? 3,
      revisionCount: previous?.revisionCount ?? 0,
      expiresAt: new Date(Date.now() + days * 24 * 60 * 60 * 1000),
      revokedAt: null,
    })
    await this.linkRepo.save(link)

    if (dto.pin) {
      link.pinHash = this.hashPin(link.id, dto.pin)
      await this.linkRepo.save(link)
    }

    // Re-attach existing deliverables to the active link so history carries over
    if (previous) {
      await this.deliverableRepo.update(
        { workspaceId, projectId, portalLinkId: previous.id },
        { portalLinkId: link.id },
      )
    }

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'project',
      entityId: projectId,
      event: 'portal.link_created',
      payload: { hasPin: Boolean(link.pinHash), revisionLimit: link.revisionLimit },
    })

    return {
      id: link.id,
      token: link.token,
      hasPin: Boolean(link.pinHash),
      revisionLimit: link.revisionLimit,
      revisionCount: link.revisionCount,
      expiresAt: link.expiresAt,
    }
  }

  async revokeLink(workspaceId: string, projectId: string, userId: string): Promise<void> {
    await this.assertProject(workspaceId, projectId)
    const link = await this.linkRepo.findOne({
      where: { workspaceId, projectId, revokedAt: IsNull() },
      order: { createdAt: 'DESC' },
    })
    if (!link) throw new NotFoundException('No active portal link found')
    link.revokedAt = new Date()
    link.updatedBy = userId
    await this.linkRepo.save(link)
  }

  async createDeliverable(
    workspaceId: string,
    projectId: string,
    userId: string,
    dto: CreateDeliverableDto,
  ) {
    await this.assertProject(workspaceId, projectId)
    const link = await this.linkRepo.findOne({
      where: { workspaceId, projectId, revokedAt: IsNull() },
      order: { createdAt: 'DESC' },
    })
    if (!link) {
      throw new BadRequestException('Generate a client portal link before adding deliverables')
    }

    const deliverable = this.deliverableRepo.create({
      workspaceId,
      projectId,
      portalLinkId: link.id,
      createdBy: userId,
      title: dto.title.trim(),
      description: dto.description?.trim() ?? null,
      fileUrl: dto.fileUrl ?? null,
      docId: dto.docId ?? null,
      version: 1,
      status: dto.status ?? 'review',
    })
    await this.deliverableRepo.save(deliverable)
    return { ...deliverable, comments: [] }
  }

  async updateDeliverable(
    workspaceId: string,
    projectId: string,
    deliverableId: string,
    userId: string,
    dto: UpdateDeliverableDto,
  ) {
    const deliverable = await this.deliverableRepo.findOne({
      where: { id: deliverableId, workspaceId, projectId },
    })
    if (!deliverable) throw new NotFoundException('Deliverable not found')

    if (dto.title !== undefined) deliverable.title = dto.title.trim()
    if (dto.description !== undefined) deliverable.description = dto.description.trim() || null
    if (dto.fileUrl !== undefined) deliverable.fileUrl = dto.fileUrl || null
    if (dto.version !== undefined) deliverable.version = dto.version
    if (dto.status !== undefined) deliverable.status = dto.status
    deliverable.updatedBy = userId
    await this.deliverableRepo.save(deliverable)

    if (dto.teamComment?.trim()) {
      await this.commentRepo.save(
        this.commentRepo.create({
          workspaceId,
          deliverableId: deliverable.id,
          version: deliverable.version,
          authorType: 'team',
          authorName: 'Tim Proyek',
          body: dto.teamComment.trim(),
          createdBy: userId,
        }),
      )
    }

    const comments = await this.commentRepo.find({
      where: { workspaceId, deliverableId: deliverable.id },
      order: { createdAt: 'ASC' },
    })
    return { ...deliverable, comments }
  }

  // ─── Public Client View ────────────────────────────────────────────────────

  async getPublicPortal(token: string, sessionToken?: string | null) {
    const { link, project } = await this.resolveActiveLink(token)
    const requiresPin = Boolean(link.pinHash)
    const unlocked = !requiresPin || this.verifySessionToken(link.id, sessionToken)

    if (!unlocked) {
      return {
        projectName: project.name,
        clientName: project.clientName,
        requiresPin: true,
        unlocked: false,
        revisionLimit: link.revisionLimit,
        revisionCount: link.revisionCount,
        expiresAt: link.expiresAt,
        deliverables: [],
      }
    }

    const deliverables = await this.deliverableRepo.find({
      where: { workspaceId: link.workspaceId, projectId: project.id },
      order: { createdAt: 'DESC' },
    })
    const commentsByDeliverable = await this.loadCommentsMap(
      link.workspaceId,
      deliverables.map((d) => d.id),
    )

    return {
      projectName: project.name,
      clientName: project.clientName,
      projectStatus: project.status,
      requiresPin,
      unlocked: true,
      revisionLimit: link.revisionLimit,
      revisionCount: link.revisionCount,
      expiresAt: link.expiresAt,
      deliverables: deliverables.map((d) => ({
        id: d.id,
        title: d.title,
        description: d.description,
        fileUrl: d.fileUrl,
        version: d.version,
        status: d.status,
        clientNote: d.clientNote,
        actedAt: d.actedAt,
        actedByLabel: d.actedByLabel,
        comments: (commentsByDeliverable.get(d.id) ?? []).map((c) => ({
          id: c.id,
          version: c.version,
          authorType: c.authorType,
          authorName: c.authorName,
          body: c.body,
          createdAt: c.createdAt,
        })),
      })),
    }
  }

  async verifyPin(token: string, pin: string) {
    const { link } = await this.resolveActiveLink(token)
    if (!link.pinHash) {
      const portalSession = this.signSessionToken(link.id)
      const view = await this.getPublicPortal(token, portalSession)
      return { portalSession, portal: view }
    }

    if (!this.pinMatches(link.id, pin, link.pinHash)) {
      throw new UnauthorizedException('PIN portal salah')
    }

    const portalSession = this.signSessionToken(link.id)
    const view = await this.getPublicPortal(token, portalSession)
    return { portalSession, portal: view }
  }

  async respondToDeliverable(
    token: string,
    deliverableId: string,
    dto: RespondDeliverableDto,
    sessionToken?: string | null,
  ) {
    const { link, project } = await this.resolveActiveLink(token)
    if (link.pinHash && !this.verifySessionToken(link.id, sessionToken)) {
      throw new ForbiddenException('PIN verification required')
    }

    const deliverable = await this.deliverableRepo.findOne({
      where: { id: deliverableId, workspaceId: link.workspaceId, projectId: project.id },
    })
    if (!deliverable) throw new NotFoundException('Deliverable not found')

    if (dto.action === 'request_revision') {
      if (link.revisionCount >= link.revisionLimit) {
        throw new BadRequestException(
          `Kuota revisi (${link.revisionLimit}) telah tercapai. Hubungi tim proyek untuk penyesuaian ruang lingkup.`,
        )
      }
      link.revisionCount += 1
      await this.linkRepo.save(link)
      deliverable.status = 'revision_requested'
    } else {
      deliverable.status = 'approved'
    }

    const actorLabel = dto.clientName?.trim() || project.clientName || 'Klien'
    deliverable.actedAt = new Date()
    deliverable.actedByLabel = actorLabel
    deliverable.clientNote = dto.note?.trim() || null
    await this.deliverableRepo.save(deliverable)

    const commentText =
      dto.note?.trim() ||
      (dto.action === 'approve'
        ? `Disetujui untuk versi v${deliverable.version}`
        : `Meminta revisi pada versi v${deliverable.version}`)

    await this.commentRepo.save(
      this.commentRepo.create({
        workspaceId: link.workspaceId,
        deliverableId: deliverable.id,
        version: deliverable.version,
        authorType: 'client',
        authorName: actorLabel,
        body: commentText,
      }),
    )

    await this.activityService.log({
      workspaceId: link.workspaceId,
      actorId: undefined,
      entityType: 'project',
      entityId: project.id,
      event: dto.action === 'approve' ? 'portal.approved' : 'portal.revision_requested',
      payload: {
        deliverableId: deliverable.id,
        title: deliverable.title,
        version: deliverable.version,
        client: actorLabel,
      },
    })

    return {
      deliverable,
      revisionCount: link.revisionCount,
      revisionLimit: link.revisionLimit,
    }
  }

  // ─── Helpers ───────────────────────────────────────────────────────────────

  private async assertProject(workspaceId: string, projectId: string): Promise<ProjectEntity> {
    const project = await this.projectRepo.findOne({ where: { id: projectId, workspaceId } })
    if (!project) throw new NotFoundException('Project not found')
    return project
  }

  private async resolveActiveLink(token: string) {
    const link = await this.linkRepo.findOne({ where: { token } })
    if (!link || link.revokedAt) {
      throw new NotFoundException('Portal link is invalid or revoked')
    }
    if (link.expiresAt && new Date() > link.expiresAt) {
      throw new GoneException('Portal link has expired')
    }
    const project = await this.projectRepo.findOne({
      where: { id: link.projectId, workspaceId: link.workspaceId },
    })
    if (!project) {
      throw new NotFoundException('Project no longer exists')
    }
    return { link, project }
  }

  private async loadCommentsMap(workspaceId: string, deliverableIds: string[]) {
    const map = new Map<string, PortalCommentEntity[]>()
    if (!deliverableIds.length) return map

    const rows = await this.commentRepo
      .createQueryBuilder('c')
      .where('c.workspace_id = :workspaceId', { workspaceId })
      .andWhere('c.deliverable_id IN (:...ids)', { ids: deliverableIds })
      .orderBy('c.created_at', 'ASC')
      .getMany()

    for (const row of rows) {
      const list = map.get(row.deliverableId) ?? []
      list.push(row)
      map.set(row.deliverableId, list)
    }
    return map
  }

  private hashPin(linkId: string, pin: string): string {
    return createHash('sha256').update(`${linkId}:${pin}`).digest('hex')
  }

  private pinMatches(linkId: string, pin: string, storedHash: string): boolean {
    const a = Buffer.from(this.hashPin(linkId, pin), 'utf8')
    const b = Buffer.from(storedHash, 'utf8')
    return a.length === b.length && timingSafeEqual(a, b)
  }

  private sessionSecret(): string {
    return this.configService.get<string>('jwt.secret', 'portal-fallback-secret')
  }

  signSessionToken(linkId: string): string {
    const exp = Date.now() + 12 * 60 * 60 * 1000 // 12 hours
    const payload = `${linkId}.${exp}`
    const sig = createHmac('sha256', this.sessionSecret()).update(payload).digest('base64url')
    return `${payload}.${sig}`
  }

  private verifySessionToken(linkId: string, token?: string | null): boolean {
    if (!token) return false
    const parts = token.split('.')
    if (parts.length !== 3) return false
    const [tokenLinkId, expStr, sig] = parts
    if (tokenLinkId !== linkId) return false
    const exp = Number(expStr)
    if (!Number.isFinite(exp) || Date.now() > exp) return false

    const expectedSig = createHmac('sha256', this.sessionSecret())
      .update(`${tokenLinkId}.${expStr}`)
      .digest('base64url')
    const a = Buffer.from(sig, 'utf8')
    const b = Buffer.from(expectedSig, 'utf8')
    return a.length === b.length && timingSafeEqual(a, b)
  }
}
