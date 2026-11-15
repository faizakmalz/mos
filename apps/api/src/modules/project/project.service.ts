import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  Inject,
  forwardRef,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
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
  ) {}

  async create(workspaceId: string, userId: string, dto: CreateProjectDto): Promise<ProjectEntity> {
    await this.validateFkReferences(workspaceId, dto.teamId, dto.ownerMemberId, dto.workflowId)

    const project = this.projectRepo.create({
      workspaceId,
      createdBy: userId,
      name: dto.name,
      code: dto.code ?? null,
      description: dto.description ?? null,
      teamId: dto.teamId ?? null,
      workflowId: dto.workflowId ?? null,
      ownerMemberId: dto.ownerMemberId ?? null,
      priority: dto.priority ?? 'medium',
      startDate: dto.startDate ? new Date(dto.startDate) : null,
      dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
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

    return project
  }

  async findAll(workspaceId: string, filters: ProjectFilters = {}): Promise<ProjectEntity[]> {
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
      qb.andWhere('(p.name ILIKE :search OR p.code ILIKE :search)', {
        search: `%${filters.search}%`,
      })
    }

    return qb.orderBy('p.created_at', 'DESC').getMany()
  }

  async findOne(id: string, workspaceId: string): Promise<ProjectEntity> {
    const project = await this.projectRepo.findOne({ where: { id, workspaceId } })
    if (!project) throw new NotFoundException('Project not found')
    return project
  }

  async update(id: string, workspaceId: string, userId: string, dto: UpdateProjectDto): Promise<ProjectEntity> {
    const project = await this.findOne(id, workspaceId)
    await this.validateFkReferences(
      workspaceId,
      dto.teamId ?? undefined,
      dto.ownerMemberId ?? undefined,
      dto.workflowId ?? undefined,
    )
    const update = { ...(dto as object), updatedBy: userId } as Partial<ProjectEntity>
    if (dto.startDate) update.startDate = new Date(dto.startDate)
    if (dto.dueDate) update.dueDate = new Date(dto.dueDate)
    Object.assign(project, update)
    await this.projectRepo.save(project)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'project',
      entityId: project.id,
      event: 'project.updated',
      payload: dto,
    })

    return project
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
         COUNT(*) FILTER (WHERE status = 'done') AS done
       FROM tasks
       WHERE project_id = $1 AND deleted_at IS NULL`,
      [projectId],
    )
    const { total, done } = result[0]
    const progress = total > 0 ? Math.round((Number(done) / Number(total)) * 100) : 0

    await this.projectRepo.update(projectId, { progress })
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
