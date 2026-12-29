import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  Inject,
  Optional,
  forwardRef,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { In, IsNull, Repository } from 'typeorm'
import { ProjectEntity } from './entities/project.entity'
import { ProjectMemberEntity } from './entities/project-member.entity'
import type { CreateProjectDto } from './dto/create-project.dto'
import type { UpdateProjectDto } from './dto/update-project.dto'
import type { UpdateProjectStatusDto } from './dto/update-project-status.dto'
import type { AddProjectMemberDto } from './dto/add-project-member.dto'
import { ActivityService } from '../activity/activity.service'
import { MemberService } from '../member/member.service'
import { TeamService } from '../team/team.service'
import { WorkflowService } from '../workflow/workflow.service'
import { DocService, type DocLinkSummary } from '../docs/doc.service'
import { GoalService } from '../goal/goal.service'

export interface ProjectWithDocs extends ProjectEntity {
  relatedDocs?: DocLinkSummary[]
}

export interface ProjectLinkSummary {
  id: string
  name: string
  code: string | null
  teamId: string | null
}

export interface ProjectFilters {
  status?: string
  teamId?: string
  search?: string
}

@Injectable()
export class ProjectService {
  constructor(
    @InjectRepository(ProjectEntity)
    private readonly projectRepo: Repository<ProjectEntity>,
    @InjectRepository(ProjectMemberEntity)
    private readonly projectMemberRepo: Repository<ProjectMemberEntity>,
    @Inject(forwardRef(() => ActivityService))
    private readonly activityService: ActivityService,
    @Inject(forwardRef(() => MemberService))
    private readonly memberService: MemberService,
    @Inject(forwardRef(() => TeamService))
    private readonly teamService: TeamService,
    @Inject(forwardRef(() => WorkflowService))
    private readonly workflowService: WorkflowService,
    @Optional()
    @Inject(forwardRef(() => DocService))
    private readonly docService?: DocService,
    @Optional()
    @Inject(forwardRef(() => GoalService))
    private readonly goalService?: GoalService,
  ) {}

  private async enrichProjects(projects: ProjectEntity[]): Promise<ProjectWithDocs[]> {
    if (!projects.length) return []
    const allIds = projects.flatMap((p) => p.relatedDocIds ?? [])
    const docMap = allIds.length && this.docService
      ? await this.docService.resolveDocLinksMap(projects[0].workspaceId, allIds)
      : new Map<string, DocLinkSummary>()
    return projects.map((p) => ({
      ...p,
      relatedDocs: (p.relatedDocIds ?? [])
        .map((docId) => docMap.get(docId))
        .filter((d): d is DocLinkSummary => !!d),
    }))
  }

  async create(workspaceId: string, userId: string, dto: CreateProjectDto): Promise<ProjectWithDocs> {
    await this.validateFkReferences(workspaceId, dto.teamId, dto.ownerMemberId, dto.workflowId)
    const relatedDocIds = dto.relatedDocIds?.length && this.docService
      ? await this.docService.validateLinkableDocIds(workspaceId, dto.relatedDocIds)
      : (dto.relatedDocIds ? Array.from(new Set(dto.relatedDocIds)) : [])

    const project = this.projectRepo.create({
      workspaceId,
      createdBy: userId,
      name: dto.name,
      code: dto.code ?? null,
      description: dto.description ?? null,
      teamId: dto.teamId ?? null,
      workflowId: dto.workflowId ?? null,
      ownerMemberId: dto.ownerMemberId ?? null,
      clientName: dto.clientName?.trim() || null,
      clientContact: dto.clientContact?.trim() || null,
      status: dto.status ?? 'draft',
      priority: dto.priority ?? 'medium',
      startDate: dto.startDate ? new Date(dto.startDate) : null,
      dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
      budgetAmount: dto.budgetAmount !== undefined ? String(Math.round(dto.budgetAmount)) : null,
      billedAmount: dto.billedAmount !== undefined ? String(Math.round(dto.billedAmount)) : null,
      relatedDocIds,
    })
    await this.projectRepo.save(project)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'project',
      entityId: project.id,
      event: 'project.created',
      payload: { name: project.name },
    })

    return (await this.enrichProjects([project]))[0]
  }

  async findAll(workspaceId: string, filters: ProjectFilters = {}): Promise<ProjectWithDocs[]> {
    const qb = this.projectRepo
      .createQueryBuilder('p')
      .where('p.workspace_id = :workspaceId', { workspaceId })
      .andWhere('p.deleted_at IS NULL')

    if (filters.status) {
      qb.andWhere('p.status = :status', { status: filters.status })
    }
    if (filters.teamId) {
      qb.andWhere('p.team_id = :teamId', { teamId: filters.teamId })
    }
    if (filters.search) {
      qb.andWhere('(p.name ILIKE :search OR p.code ILIKE :search OR p.client_name ILIKE :search)', {
        search: `%${filters.search}%`,
      })
    }

    const projects = await qb.orderBy('p.created_at', 'DESC').getMany()
    return this.enrichProjects(projects)
  }

  async findOne(id: string, workspaceId: string): Promise<ProjectWithDocs> {
    const project = await this.projectRepo.findOne({ where: { id, workspaceId } })
    if (!project) throw new NotFoundException('Project not found')
    return (await this.enrichProjects([project]))[0]
  }

  async update(id: string, workspaceId: string, userId: string, dto: UpdateProjectDto): Promise<ProjectWithDocs> {
    const existing = await this.projectRepo.findOne({ where: { id, workspaceId } })
    if (!existing) throw new NotFoundException('Project not found')
    await this.validateFkReferences(
      workspaceId,
      dto.teamId ?? undefined,
      dto.ownerMemberId ?? undefined,
      dto.workflowId ?? undefined,
    )
    const relatedDocIds = dto.relatedDocIds !== undefined
      ? (this.docService
          ? await this.docService.validateLinkableDocIds(workspaceId, dto.relatedDocIds)
          : Array.from(new Set(dto.relatedDocIds)))
      : undefined
    const update = { ...(dto as object), updatedBy: userId } as Partial<ProjectEntity>
    if (dto.startDate) update.startDate = new Date(dto.startDate)
    if (dto.dueDate) update.dueDate = new Date(dto.dueDate)
    if (dto.budgetAmount !== undefined) {
      update.budgetAmount = String(Math.round(dto.budgetAmount))
    }
    if (dto.billedAmount !== undefined) {
      update.billedAmount = String(Math.round(dto.billedAmount))
    }
    if (relatedDocIds !== undefined) {
      update.relatedDocIds = relatedDocIds
    }
    Object.assign(existing, update)
    await this.projectRepo.save(existing)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'project',
      entityId: existing.id,
      event: 'project.updated',
      payload: dto,
    })

    if (
      dto.budgetAmount !== undefined ||
      dto.billedAmount !== undefined ||
      dto.teamId !== undefined ||
      dto.status !== undefined
    ) {
      await this.goalService?.recalculateWorkspaceGoals(workspaceId)
    }

    return (await this.enrichProjects([existing]))[0]
  }

  async updateStatus(id: string, workspaceId: string, userId: string, dto: UpdateProjectStatusDto): Promise<ProjectEntity> {
    const project = await this.findOne(id, workspaceId)
    const oldStatus = project.status

    // NOTE: workflow transition validation is NOT applied here.
    // `ProjectEntity` has `workflow_id` but no `workflow_state_id`, so there is no
    // recorded "from" state to validate a transition against. Closing this needs a
    // migration adding `workflow_state_id`; until then the status enum is the only
    // guard, enforced by `UpdateProjectStatusDto`.
    project.status = dto.status
    project.updatedBy = userId
    await this.projectRepo.save(project)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'project',
      entityId: project.id,
      event: 'project.status_changed',
      payload: { from: oldStatus, to: dto.status },
    })

    return project
  }

  async archive(id: string, workspaceId: string, userId: string): Promise<ProjectEntity> {
    return this.updateStatus(id, workspaceId, userId, { status: 'archived' })
  }

  async delete(id: string, workspaceId: string, userId: string): Promise<void> {
    const project = await this.findOne(id, workspaceId)
    await this.projectRepo.softRemove(project)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'project',
      entityId: project.id,
      event: 'project.deleted',
    })
  }

  async getMembers(projectId: string, workspaceId: string): Promise<ProjectMemberEntity[]> {
    return this.projectMemberRepo.find({ where: { projectId, workspaceId } })
  }

  async addMember(projectId: string, workspaceId: string, userId: string, dto: AddProjectMemberDto): Promise<ProjectMemberEntity> {
    await this.findOne(projectId, workspaceId)
    await this.memberService.validateMemberExists(dto.memberId, workspaceId)

    const existing = await this.projectMemberRepo.findOne({
      where: { projectId, memberId: dto.memberId, workspaceId },
    })
    if (existing) throw new ConflictException('Member already in project')

    const member = this.projectMemberRepo.create({
      workspaceId,
      projectId,
      memberId: dto.memberId,
      role: dto.role ?? 'member',
    })
    await this.projectMemberRepo.save(member)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'project',
      entityId: projectId,
      event: 'project.member_added',
      payload: { memberId: dto.memberId },
    })

    return member
  }

  async removeMember(projectId: string, memberId: string, workspaceId: string, userId: string): Promise<void> {
    const member = await this.projectMemberRepo.findOne({
      where: { projectId, memberId, workspaceId },
    })
    if (!member) throw new NotFoundException('Project member not found')
    await this.projectMemberRepo.remove(member)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'project',
      entityId: projectId,
      event: 'project.member_removed',
      payload: { memberId },
    })
  }

  async recalculateProgress(projectId: string): Promise<void> {
    const result = await this.projectRepo.query(
      `SELECT
         COUNT(*) AS total,
         COUNT(*) FILTER (
           WHERE t.status = 'done'
              OR EXISTS (
                SELECT 1 FROM workflow_states ws
                WHERE ws.id = t.workflow_state_id AND ws.is_final = true AND ws.deleted_at IS NULL
              )
         ) AS done
       FROM tasks t
       WHERE t.project_id = $1 AND t.deleted_at IS NULL`,
      [projectId],
    )
    const { total, done } = result[0]
    const progress = total > 0 ? Math.round((Number(done) / Number(total)) * 100) : 0

    await this.projectRepo.update(projectId, { progress })

    const [proj] = (await this.projectRepo.query(
      `SELECT workspace_id AS "workspaceId" FROM projects WHERE id = $1 LIMIT 1`,
      [projectId],
    )) as Array<{ workspaceId?: string }>
    if (proj?.workspaceId && this.goalService) {
      await this.goalService.recalculateWorkspaceGoals(proj.workspaceId)
    }
  }

  async resolveProjectSummariesMap(
    workspaceId: string,
    rawIds: string[],
  ): Promise<Map<string, ProjectLinkSummary>> {
    const uniqueIds = Array.from(new Set(rawIds.filter(Boolean)))
    const map = new Map<string, ProjectLinkSummary>()
    if (!workspaceId || !uniqueIds.length) return map

    const projects = await this.projectRepo.find({
      where: { id: In(uniqueIds), workspaceId, deletedAt: IsNull() },
      select: ['id', 'name', 'code', 'teamId'],
    })
    for (const p of projects) {
      map.set(p.id, {
        id: p.id,
        name: p.name,
        code: p.code,
        teamId: p.teamId,
      })
    }
    return map
  }

  private async validateFkReferences(
    workspaceId: string,
    teamId?: string,
    ownerMemberId?: string,
    workflowId?: string,
  ): Promise<void> {
    if (teamId) {
      const team = await this.teamService.findOne(teamId, workspaceId).catch(() => null)
      if (!team) throw new BadRequestException(`Team ${teamId} does not exist in this workspace`)
    }
    if (ownerMemberId) {
      await this.memberService.validateMemberExists(ownerMemberId, workspaceId).catch((err) => {
        if (err instanceof BadRequestException) throw err
        throw new BadRequestException(`Member ${ownerMemberId} does not exist in this workspace`)
      })
    }
    if (workflowId) {
      const workflow = await this.workflowService.findOne(workflowId, workspaceId).catch(() => null)
      if (!workflow) throw new BadRequestException(`Workflow ${workflowId} does not exist in this workspace`)
    }
  }
}
