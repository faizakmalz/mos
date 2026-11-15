import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Inject,
  forwardRef,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { TaskEntity } from './entities/task.entity'
import type { CreateTaskDto } from './dto/create-task.dto'
import type { UpdateTaskDto } from './dto/update-task.dto'
import type { UpdateTaskStatusDto } from './dto/update-task-status.dto'
import { ActivityService } from '../activity/activity.service'
import { ProjectService } from '../project/project.service'
import { MemberService } from '../member/member.service'
import { WorkflowService } from '../workflow/workflow.service'
import {
  applyPagination,
  DEFAULT_LIMIT,
  type Pagination,
} from '../../common/pagination/list-pagination'

export interface TaskFilters {
  status?: string
  assigneeId?: string
  reviewerId?: string
  search?: string
}

export interface TaskWithRefs extends TaskEntity {
  assignee?: { id: string; profileId: string; name: string | null; avatarUrl: string | null } | null
  reviewer?: { id: string; profileId: string; name: string | null; avatarUrl: string | null } | null
}

@Injectable()
export class TaskService {
  constructor(
    @InjectRepository(TaskEntity)
    private readonly taskRepo: Repository<TaskEntity>,
    @Inject(forwardRef(() => ActivityService))
    private readonly activityService: ActivityService,
    @Inject(forwardRef(() => ProjectService))
    private readonly projectService: ProjectService,
    @Inject(forwardRef(() => MemberService))
    private readonly memberService: MemberService,
    @Inject(forwardRef(() => WorkflowService))
    private readonly workflowService: WorkflowService,
  ) {}

  private async validateReferences(
    workspaceId: string,
    refs: {
      projectId?: string
      assigneeId?: string
      reviewerId?: string
      workflowId?: string
      workflowStateId?: string
    },
  ): Promise<void> {
    if (refs.projectId) {
      await this.projectService.findOne(refs.projectId, workspaceId).catch(() => {
        throw new BadRequestException(`Project ${refs.projectId} does not exist in this workspace`)
      })
    }
    if (refs.assigneeId) {
      await this.memberService.validateMemberExists(refs.assigneeId, workspaceId).catch(() => {
        throw new BadRequestException(`Assignee ${refs.assigneeId} does not exist in this workspace`)
      })
    }
    if (refs.reviewerId) {
      await this.memberService.validateMemberExists(refs.reviewerId, workspaceId).catch(() => {
        throw new BadRequestException(`Reviewer ${refs.reviewerId} does not exist in this workspace`)
      })
    }
    await this.validateWorkflowRefs(workspaceId, refs.workflowId, refs.workflowStateId)
    // NOTE: parentTaskId validation is handled SEPARATELY in create() and update() methods
    // with proper task id + project id context (to check same-project, no self-reference, no cycles)
  }

  private async validateWorkflowRefs(
    workspaceId: string,
    workflowId?: string,
    workflowStateId?: string,
  ): Promise<void> {
    if (workflowId) {
      const workflow = await this.workflowService.findOne(workflowId, workspaceId).catch(() => null)
      if (!workflow) {
        throw new BadRequestException(`Workflow ${workflowId} does not exist in this workspace`)
      }
      if (workflowStateId) {
        const state = workflow.states.find((s) => s.id === workflowStateId)
        if (!state) {
          throw new BadRequestException(
            `Workflow state ${workflowStateId} does not exist in workflow ${workflowId}`,
          )
        }
      }
    }
  }

  /** Resolve a workflow state id to its display status string (falls back to state name). */
  private stateToStatus(state?: { id: string; name: string } | null): string {
    return state ? state.name.toLowerCase().replace(/\s+/g, '_') : 'backlog'
  }

  /** Attach assignee/reviewer member details to a task or list of tasks. */
  private async enrich(tasks: TaskEntity[]): Promise<TaskWithRefs[]> {
    const ids = tasks.flatMap((t) => [t.assigneeId, t.reviewerId])
    const detailMap = await this.memberService.getMembersDetail(ids, tasks[0]?.workspaceId ?? '')
    return tasks.map((t) => {
      const enriched: TaskWithRefs = {
        ...t,
        assignee: t.assigneeId ? (detailMap.get(t.assigneeId) ?? null) : null,
        reviewer: t.reviewerId ? (detailMap.get(t.reviewerId) ?? null) : null,
      }
      return enriched
    })
  }

  async create(workspaceId: string, userId: string, dto: CreateTaskDto): Promise<TaskWithRefs> {
    await this.validateReferences(workspaceId, {
      projectId: dto.projectId,
      assigneeId: dto.assigneeId,
      reviewerId: dto.reviewerId,
      workflowId: dto.workflowId,
      workflowStateId: dto.workflowStateId,
    })

    // ── Parent task validation (needs the NEW task's projectId context) ──
    if (dto.parentTaskId) {
      const parent = await this.taskRepo.findOne({
        where: { id: dto.parentTaskId, workspaceId },
      })
      if (!parent) {
        throw new BadRequestException(`Parent task ${dto.parentTaskId} does not exist in this workspace`)
      }
      if (parent.projectId !== dto.projectId) {
        throw new BadRequestException(
          `Parent task ${dto.parentTaskId} (project=${parent.projectId}) must belong to the same project as new task (project=${dto.projectId})`,
        )
      }
    }

    // If a workflow state is provided, derive the status string from it.
    let status = dto.status ?? 'backlog'
    if (dto.workflowStateId) {
      const workflow = await this.workflowService.findOne(dto.workflowId!, workspaceId).catch(() => null)
      const state = workflow?.states.find((s) => s.id === dto.workflowStateId)
      if (state) status = this.stateToStatus(state)
    }

    const task = this.taskRepo.create({
      workspaceId,
      createdBy: userId,
      projectId: dto.projectId,
      parentTaskId: dto.parentTaskId ?? null,
      title: dto.title,
      description: dto.description ?? null,
      status,
      workflowId: dto.workflowId ?? null,
      workflowStateId: dto.workflowStateId ?? null,
      priority: dto.priority ?? 'medium',
      assigneeId: dto.assigneeId ?? null,
      reviewerId: dto.reviewerId ?? null,
      startDate: dto.startDate ? new Date(dto.startDate) : null,
      dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
      position: dto.position ?? 0,
    })
    await this.taskRepo.save(task)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'task',
      entityId: task.id,
      event: 'task.created',
      payload: { title: task.title, projectId: task.projectId },
    })

    await this.projectService.recalculateProgress(task.projectId)

    return (await this.enrich([task]))[0]
  }

  async findAll(
    workspaceId: string,
    projectId?: string,
    filters: TaskFilters = {},
    pagination: Pagination = { limit: DEFAULT_LIMIT, offset: 0 },
  ): Promise<{ items: TaskWithRefs[]; total: number }> {
    const qb = this.taskRepo
      .createQueryBuilder('t')
      .where('t.workspace_id = :workspaceId', { workspaceId })
      .andWhere('t.deleted_at IS NULL')

    if (projectId) {
      qb.andWhere('t.project_id = :projectId', { projectId })
    }
    if (filters.status) {
      qb.andWhere('t.status = :status', { status: filters.status })
    }
    if (filters.assigneeId) {
      qb.andWhere('t.assignee_id = :assigneeId', { assigneeId: filters.assigneeId })
    }
    if (filters.reviewerId) {
      qb.andWhere('t.reviewer_id = :reviewerId', { reviewerId: filters.reviewerId })
    }
    if (filters.search) {
      qb.andWhere('t.title ILIKE :search', { search: `%${filters.search}%` })
    }

    const { items, total } = await applyPagination(
      qb.orderBy('t.position', 'ASC').addOrderBy('t.created_at', 'DESC'),
      pagination,
    )
    return { items: await this.enrich(items), total }
  }

  async findOne(id: string, workspaceId: string): Promise<TaskWithRefs> {
    const task = await this.taskRepo.findOne({ where: { id, workspaceId } })
    if (!task) throw new NotFoundException('Task not found')
    return (await this.enrich([task]))[0]
  }

  async update(id: string, workspaceId: string, userId: string, dto: UpdateTaskDto): Promise<TaskWithRefs> {
    const task = await this.findOne(id, workspaceId)
    const oldStatus = task.status
    const oldProjectId = task.projectId

    await this.validateReferences(workspaceId, {
      assigneeId: dto.assigneeId,
      reviewerId: dto.reviewerId,
      workflowId: dto.workflowId,
      workflowStateId: dto.workflowStateId,
    })

    // ── Parent task validation (needs context of CURRENT task id / project) ──
    if (dto.parentTaskId !== undefined) {
      if (dto.parentTaskId === id) {
        throw new BadRequestException('A task cannot be its own parent (circular reference)')
      }
      if (dto.parentTaskId !== null && dto.parentTaskId !== '') {
        const parent = await this.taskRepo.findOne({
          where: { id: dto.parentTaskId, workspaceId },
        })
        if (!parent) {
          throw new BadRequestException(`Parent task ${dto.parentTaskId} does not exist in this workspace`)
        }
        if (parent.projectId !== task.projectId) {
          throw new BadRequestException(
            `Parent task ${dto.parentTaskId} (project=${parent.projectId}) must belong to the same project as this task (project=${task.projectId})`,
          )
        }
        await this._assertNoCircularParent(dto.parentTaskId, id, workspaceId)
      }
    }

    // Derive status from a provided workflow state change.
    let status = dto.status
    if (dto.workflowStateId && dto.workflowStateId !== task.workflowStateId) {
      const workflow = await this.workflowService.findOne(dto.workflowId ?? task.workflowId ?? '', workspaceId).catch(() => null)
      const state = workflow?.states.find((s) => s.id === dto.workflowStateId)
      if (state) status = this.stateToStatus(state)
    }

    // `status` is writable here as well as on /move, so the transition has to be
    // checked on this path too.
    if (task.workflowId && (dto.status !== undefined || dto.workflowStateId !== undefined)) {
      await this.assertTransitionAllowed(
        workspaceId,
        task.workflowId,
        task.workflowStateId,
        dto.workflowStateId ?? task.workflowStateId,
      )
    }

    const update = {
      ...(dto as object),
      ...(status !== undefined ? { status } : {}),
      updatedBy: userId,
    } as Partial<TaskEntity>
    if (dto.startDate) update.startDate = new Date(dto.startDate)
    if (dto.dueDate) update.dueDate = new Date(dto.dueDate)
    Object.assign(task, update)
    await this.taskRepo.save(task)

    const statusChanged = status !== undefined && status !== oldStatus
    if (statusChanged) {
      if (oldProjectId !== task.projectId) {
        await this.projectService.recalculateProgress(oldProjectId)
      }
      await this.projectService.recalculateProgress(task.projectId)
    }

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'task',
      entityId: task.id,
      event: 'task.updated',
      payload: dto,
    })

    return (await this.enrich([task]))[0]
  }

  /**
   * Move a task: change status (and optionally workflow state) and reorder
   * within the destination column via `position`.
   */
  /**
   * Central guard for workflow-bound status changes.
   *
   * Previously only `move()` called `validateTransition`, so `PATCH /tasks/:id/status`
   * and `PATCH /tasks/:id` could set any status on a workflow-bound task without the
   * transition being declared. Every write path now goes through here.
   */
  private async assertTransitionAllowed(
    workspaceId: string,
    workflowId: string | null | undefined,
    fromStateId: string | null | undefined,
    toStateId: string | null | undefined,
  ): Promise<void> {
    if (!workflowId) return
    if (!toStateId || !fromStateId || toStateId === fromStateId) return

    const valid = await this.workflowService.validateTransition(
      workflowId,
      fromStateId,
      toStateId,
      workspaceId,
    )
    if (!valid) {
      throw new BadRequestException('Invalid workflow transition')
    }
  }

  async move(
    id: string,
    workspaceId: string,
    userId: string,
    data: { status: string; workflowStateId?: string; position?: number },
  ): Promise<TaskWithRefs> {
    const task = await this.findOne(id, workspaceId)
    const oldStatus = task.status
    const projectId = task.projectId

    // Validate workflow transition when the task is bound to a workflow.
    const workflowId = task.workflowId
    await this.assertTransitionAllowed(
      workspaceId,
      workflowId,
      task.workflowStateId,
      data.workflowStateId,
    )

    task.status = data.status
    task.updatedBy = userId
    if (data.workflowStateId) task.workflowStateId = data.workflowStateId

    await this.taskRepo.save(task)
    await this.reorderWithinColumn(projectId, workspaceId, task, data.status, data.position)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'task',
      entityId: task.id,
      event: 'task.status_changed',
      payload: { from: oldStatus, to: data.status },
    })

    await this.projectService.recalculateProgress(projectId)

    return (await this.enrich([task]))[0]
  }

  async updateStatus(
    id: string,
    workspaceId: string,
    userId: string,
    dto: UpdateTaskStatusDto,
  ): Promise<TaskWithRefs> {
    const task = await this.findOne(id, workspaceId)
    const oldStatus = task.status

    // A workflow-bound task must move through a declared transition, otherwise this
    // route is a way to reach any status without declaring the edge.
    if (task.workflowId) {
      if (!dto.workflowStateId) {
        throw new BadRequestException(
          'This task is bound to a workflow: workflowStateId is required to change its status',
        )
      }
      if (task.workflowStateId) {
        await this.assertTransitionAllowed(
          workspaceId,
          task.workflowId,
          task.workflowStateId,
          dto.workflowStateId,
        )
      }
      task.workflowStateId = dto.workflowStateId
    }

    task.status = dto.status
    task.updatedBy = userId
    await this.taskRepo.save(task)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'task',
      entityId: task.id,
      event: 'task.status_changed',
      payload: { from: oldStatus, to: dto.status },
    })

    await this.projectService.recalculateProgress(task.projectId)

    return (await this.enrich([task]))[0]
  }

  async delete(id: string, workspaceId: string, userId: string): Promise<void> {
    const task = await this.findOne(id, workspaceId)
    const projectId = task.projectId
    await this.taskRepo.softRemove(task)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'task',
      entityId: task.id,
      event: 'task.deleted',
    })

    await this.projectService.recalculateProgress(projectId)
  }

  async getSubtasks(parentId: string, workspaceId: string): Promise<TaskWithRefs[]> {
    const tasks = await this.taskRepo.find({
      where: { parentTaskId: parentId, workspaceId },
      order: { position: 'ASC' },
    })
    return this.enrich(tasks)
  }

  /**
   * Reorder the moved task within its (new) status column. When a target
   * position is given, shift siblings; otherwise append to the end.
   */
  private async reorderWithinColumn(
    projectId: string,
    workspaceId: string,
    task: TaskEntity,
    status: string,
    position?: number,
  ): Promise<void> {
    const siblings = await this.taskRepo.find({
      where: { projectId, workspaceId, status },
      order: { position: 'ASC' },
    })
    const others = siblings.filter((s) => s.id !== task.id).sort((a, b) => a.position - b.position)

    let insertAt = position ?? others.length
    insertAt = Math.max(0, Math.min(insertAt, others.length))

    const next = [...others]
    next.splice(insertAt, 0, task)

    await this.taskRepo.manager.transaction(async (em) => {
      for (let i = 0; i < next.length; i++) {
        if (next[i].position !== i) {
          await em.update(TaskEntity, next[i].id, { position: i })
        }
      }
    })

    task.position = insertAt
  }

  /**
   * Walk UP the parent chain starting from `parentCandidateId` to make sure
   * we never encounter `forbiddenId` (the task being updated).
   * Prevents circular graphs like A → B → C → A.
   */
  private async _assertNoCircularParent(
    parentCandidateId: string,
    forbiddenId: string,
    workspaceId: string,
  ): Promise<void> {
    let currentId: string | null | undefined = parentCandidateId
    const visited = new Set<string>()

    while (currentId && !visited.has(currentId)) {
      visited.add(currentId)
      if (currentId === forbiddenId) {
        throw new BadRequestException(
          `Circular parent reference detected — setting task ${forbiddenId} as a descendant of itself is not allowed`,
        )
      }
      const parent = await this.taskRepo.findOne({
        where: { id: currentId, workspaceId },
        select: ['id', 'parentTaskId'],
      })
      currentId = parent?.parentTaskId ?? null
    }
  }
}
