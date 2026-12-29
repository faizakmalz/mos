import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Inject,
  Optional,
  forwardRef,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { TaskEntity } from './entities/task.entity'
import type { CreateTaskDto } from './dto/create-task.dto'
import type { UpdateTaskDto } from './dto/update-task.dto'
import type { UpdateTaskStatusDto } from './dto/update-task-status.dto'
import { ActivityService } from '../activity/activity.service'
import { ProjectService, type ProjectLinkSummary } from '../project/project.service'
import { MemberService } from '../member/member.service'
import { WorkflowService } from '../workflow/workflow.service'
import { DocService, type DocLinkSummary } from '../docs/doc.service'
import { NotificationService } from '../notification/notification.service'
import {
  applyPagination,
  DEFAULT_LIMIT,
  type Pagination,
} from '../../common/pagination/list-pagination'

export interface TaskFilters {
  status?: string
  assigneeId?: string
  reviewerId?: string
  teamId?: string
  search?: string
}

export interface TaskWithRefs extends TaskEntity {
  assignee?: { id: string; profileId: string; name: string | null; avatarUrl: string | null } | null
  reviewer?: { id: string; profileId: string; name: string | null; avatarUrl: string | null } | null
  relatedDocs?: DocLinkSummary[]
  project?: ProjectLinkSummary | null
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
    @Optional()
    @Inject(forwardRef(() => DocService))
    private readonly docService?: DocService,
    @Optional()
    @Inject(forwardRef(() => NotificationService))
    private readonly notificationService?: NotificationService,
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

  /** Resolve a workflow state to a valid canonical TASK_STATUSES value. */
  private stateToStatus(
    state?: {
      id: string
      name: string
      statusCategory?: string | null
      isFinal?: boolean
      isInitial?: boolean
    } | null,
  ): string {
    if (!state) return 'backlog'
    if (state.statusCategory) return state.statusCategory
    if (state.isFinal) return 'done'
    if (state.isInitial) return 'todo'
    const normalized = state.name.toLowerCase().replace(/\s+/g, '_')
    if (['backlog', 'todo', 'in_progress', 'review', 'done', 'cancelled'].includes(normalized)) {
      return normalized
    }
    return 'in_progress'
  }

  /** Attach assignee/reviewer member details, project summary, and linked doc summaries to tasks. */
  private async enrich(tasks: TaskEntity[]): Promise<TaskWithRefs[]> {
    if (!tasks.length) return []
    const workspaceId = tasks[0]?.workspaceId ?? ''
    const memberIds = tasks.flatMap((t) => [t.assigneeId, t.reviewerId])
    const docIds = tasks.flatMap((t) => t.relatedDocIds ?? [])
    const projectIds = tasks.map((t) => t.projectId).filter(Boolean)
    const [detailMap, docMap, projectMap] = await Promise.all([
      this.memberService.getMembersDetail(memberIds, workspaceId),
      docIds.length && this.docService
        ? this.docService.resolveDocLinksMap(workspaceId, docIds)
        : Promise.resolve(new Map<string, DocLinkSummary>()),
      projectIds.length && typeof this.projectService?.resolveProjectSummariesMap === 'function'
        ? this.projectService.resolveProjectSummariesMap(workspaceId, projectIds)
        : Promise.resolve(new Map<string, ProjectLinkSummary>()),
    ])
    return tasks.map((t) => {
      const enriched: TaskWithRefs = {
        ...t,
        assignee: t.assigneeId ? (detailMap.get(t.assigneeId) ?? null) : null,
        reviewer: t.reviewerId ? (detailMap.get(t.reviewerId) ?? null) : null,
        project: projectMap.get(t.projectId) ?? null,
        relatedDocs: (t.relatedDocIds ?? [])
          .map((docId) => docMap.get(docId))
          .filter((d): d is DocLinkSummary => !!d),
      }
      return enriched
    })
  }

  async create(workspaceId: string, userId: string, dto: CreateTaskDto): Promise<TaskWithRefs> {
    const project = await this.projectService.findOne(dto.projectId, workspaceId).catch(() => {
      throw new BadRequestException(`Project ${dto.projectId} does not exist in this workspace`)
    })

    const effectiveWorkflowId = dto.workflowId ?? project.workflowId ?? undefined

    await this.validateReferences(workspaceId, {
      assigneeId: dto.assigneeId,
      reviewerId: dto.reviewerId,
      workflowId: effectiveWorkflowId,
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

    // Resolve workflow state + canonical status when bound to a workflow.
    let status = dto.status ?? 'backlog'
    let effectiveStateId = dto.workflowStateId ?? null
    let matchedState: {
      id: string
      name: string
      notifyTargetType?: string | null
      notifyMemberId?: string | null
      notifyRoleId?: string | null
      autoAssignReviewer?: string | null
    } | null = null
    if (effectiveWorkflowId) {
      const workflow = await this.workflowService.findOne(effectiveWorkflowId, workspaceId).catch(() => null)
      if (workflow?.states?.length) {
        const ordered = [...workflow.states].sort((a, b) => a.position - b.position)
        const matched = effectiveStateId
          ? ordered.find((s) => s.id === effectiveStateId)
          : ordered.find((s) => this.stateToStatus(s) === status) ??
            ordered.find((s) => s.isInitial) ??
            ordered[0]
        if (matched) {
          effectiveStateId = matched.id
          status = this.stateToStatus(matched)
          matchedState = matched
        }
      }
    }

    const relatedDocIds = dto.relatedDocIds?.length && this.docService
      ? await this.docService.validateLinkableDocIds(workspaceId, dto.relatedDocIds)
      : (dto.relatedDocIds ? Array.from(new Set(dto.relatedDocIds)) : [])

    const task = this.taskRepo.create({
      workspaceId,
      createdBy: userId,
      projectId: dto.projectId,
      parentTaskId: dto.parentTaskId ?? null,
      title: dto.title,
      description: dto.description ?? null,
      status,
      workflowId: effectiveWorkflowId ?? null,
      workflowStateId: effectiveStateId,
      priority: dto.priority ?? 'medium',
      assigneeId: dto.assigneeId ?? null,
      reviewerId: dto.reviewerId ?? null,
      startDate: dto.startDate ? new Date(dto.startDate) : null,
      dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
      position: dto.position ?? 0,
      recurrenceRule: dto.recurrenceRule ?? null,
      checklist: dto.checklist ?? null,
      relatedDocIds,
    })

    const shouldApplyInitialRule =
      status === 'review' ||
      (matchedState?.autoAssignReviewer && matchedState.autoAssignReviewer !== 'none') ||
      (matchedState?.notifyTargetType && matchedState.notifyTargetType !== 'none')

    let resolvedRuleState = matchedState
    if (shouldApplyInitialRule) {
      resolvedRuleState = await this.applyWorkflowAutoReviewer(workspaceId, task, project, matchedState)
    }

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

    if (shouldApplyInitialRule) {
      await this.dispatchStatusNotifications({
        workspaceId,
        userId,
        task,
        project,
        state: resolvedRuleState,
        oldStatus: null,
      })
    } else if (task.assigneeId || task.reviewerId) {
      await this.dispatchAssignmentNotifications(workspaceId, userId, task, project, {
        assigneeChanged: Boolean(task.assigneeId),
        reviewerChanged: Boolean(task.reviewerId),
      })
    }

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
    if (filters.teamId) {
      qb.andWhere(
        `(t.project_id IN (SELECT p.id FROM projects p WHERE p.team_id = :teamId AND p.workspace_id = :workspaceId AND p.deleted_at IS NULL)
          OR t.assignee_id IN (SELECT tm.member_id FROM team_members tm WHERE tm.team_id = :teamId AND tm.workspace_id = :workspaceId AND tm.deleted_at IS NULL))`,
        { teamId: filters.teamId },
      )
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
    const oldWorkflowStateId = task.workflowStateId
    const oldProjectId = task.projectId
    const oldAssigneeId = task.assigneeId
    const oldReviewerId = task.reviewerId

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
    let destState: {
      id: string
      name: string
      notifyTargetType?: string | null
      notifyMemberId?: string | null
      notifyRoleId?: string | null
      autoAssignReviewer?: string | null
    } | null = null
    if (dto.workflowStateId && dto.workflowStateId !== task.workflowStateId) {
      const workflow = await this.workflowService.findOne(dto.workflowId ?? task.workflowId ?? '', workspaceId).catch(() => null)
      const state = workflow?.states.find((s) => s.id === dto.workflowStateId)
      if (state) {
        status = this.stateToStatus(state)
        destState = state
      }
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

    const relatedDocIds = dto.relatedDocIds !== undefined
      ? (this.docService
          ? await this.docService.validateLinkableDocIds(workspaceId, dto.relatedDocIds)
          : Array.from(new Set(dto.relatedDocIds)))
      : undefined

    const update = {
      ...(dto as object),
      ...(status !== undefined ? { status } : {}),
      ...(relatedDocIds !== undefined ? { relatedDocIds } : {}),
      updatedBy: userId,
    } as Partial<TaskEntity>
    if (dto.startDate) update.startDate = new Date(dto.startDate)
    if (dto.dueDate) update.dueDate = new Date(dto.dueDate)
    Object.assign(task, update)

    const statusChanged = status !== undefined && status !== oldStatus
    const stateChanged =
      dto.workflowStateId !== undefined && dto.workflowStateId !== oldWorkflowStateId

    const project = (statusChanged || stateChanged || dto.assigneeId || dto.reviewerId)
      ? await this.projectService.findOne?.(task.projectId, workspaceId)?.catch(() => null)
      : null

    let appliedState = destState
    if (statusChanged || stateChanged) {
      appliedState = await this.applyWorkflowAutoReviewer(workspaceId, task, project, destState)
    }

    await this.taskRepo.save(task)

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

    if (statusChanged || stateChanged) {
      await this.dispatchStatusNotifications({
        workspaceId,
        userId,
        task,
        project,
        state: appliedState,
        oldStatus,
      })
    } else {
      await this.dispatchAssignmentNotifications(workspaceId, userId, task, project, {
        assigneeChanged: Boolean(task.assigneeId && task.assigneeId !== oldAssigneeId),
        reviewerChanged: Boolean(task.reviewerId && task.reviewerId !== oldReviewerId),
      })
    }

    await this.spawnNextRecurrenceIfNeeded(task, oldStatus, userId)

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
    const oldWorkflowStateId = task.workflowStateId
    const projectId = task.projectId
    const project = await this.projectService.findOne?.(projectId, workspaceId)?.catch(() => null)

    // Validate workflow transition when the task is bound to a workflow.
    let workflowId = task.workflowId
    if (!workflowId && data.workflowStateId) {
      if (project?.workflowId) {
        workflowId = project.workflowId
        task.workflowId = project.workflowId
      }
    }
    await this.assertTransitionAllowed(
      workspaceId,
      workflowId,
      task.workflowStateId,
      data.workflowStateId,
    )

    let nextStatus = data.status
    let destState: {
      id: string
      name: string
      notifyTargetType?: string | null
      notifyMemberId?: string | null
      notifyRoleId?: string | null
      autoAssignReviewer?: string | null
    } | null = null
    if (workflowId && data.workflowStateId) {
      const wf = await this.workflowService.findOne(workflowId, workspaceId).catch(() => null)
      const found = wf?.states?.find((s) => s.id === data.workflowStateId)
      if (found) {
        nextStatus = this.stateToStatus(found)
        destState = found
      }
    }

    task.status = nextStatus
    task.updatedBy = userId
    if (data.workflowStateId) task.workflowStateId = data.workflowStateId

    const statusOrStateChanged =
      nextStatus !== oldStatus || (Boolean(data.workflowStateId) && data.workflowStateId !== oldWorkflowStateId)

    if (statusOrStateChanged) {
      destState = await this.applyWorkflowAutoReviewer(workspaceId, task, project ?? null, destState)
    }

    await this.taskRepo.save(task)
    await this.reorderWithinColumn(projectId, workspaceId, task, nextStatus, data.position)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'task',
      entityId: task.id,
      event: 'task.status_changed',
      payload: { from: oldStatus, to: nextStatus },
    })

    await this.projectService.recalculateProgress(projectId)
    if (statusOrStateChanged) {
      await this.dispatchStatusNotifications({
        workspaceId,
        userId,
        task,
        project: project ?? null,
        state: destState,
        oldStatus,
      })
    }
    await this.spawnNextRecurrenceIfNeeded(task, oldStatus, userId)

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
    const oldWorkflowStateId = task.workflowStateId

    // A workflow-bound task must move through a declared transition, otherwise this
    // route is a way to reach any status without declaring the edge.
    let destState: {
      id: string
      name: string
      notifyTargetType?: string | null
      notifyMemberId?: string | null
      notifyRoleId?: string | null
      autoAssignReviewer?: string | null
    } | null = null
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
      const wf = await this.workflowService.findOne(task.workflowId, workspaceId).catch(() => null)
      destState = wf?.states?.find((s) => s.id === dto.workflowStateId) ?? null
      task.workflowStateId = dto.workflowStateId
    }

    task.status = dto.status
    task.updatedBy = userId

    const statusOrStateChanged =
      dto.status !== oldStatus || (Boolean(dto.workflowStateId) && dto.workflowStateId !== oldWorkflowStateId)
    const project = statusOrStateChanged
      ? await this.projectService.findOne?.(task.projectId, workspaceId)?.catch(() => null)
      : null

    if (statusOrStateChanged) {
      destState = await this.applyWorkflowAutoReviewer(workspaceId, task, project ?? null, destState)
    }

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
    if (statusOrStateChanged) {
      await this.dispatchStatusNotifications({
        workspaceId,
        userId,
        task,
        project: project ?? null,
        state: destState,
        oldStatus,
      })
    }
    await this.spawnNextRecurrenceIfNeeded(task, oldStatus, userId)

    return (await this.enrich([task]))[0]
  }

  private async resolveTeamLeadMemberId(
    workspaceId: string,
    teamId: string | null | undefined,
    assigneeId: string | null | undefined,
  ): Promise<string | null> {
    const queryFn = this.taskRepo.manager?.query
    if (typeof queryFn !== 'function') return null

    try {
      if (teamId) {
        const rows = (await this.taskRepo.manager.query(
          'SELECT lead_member_id FROM teams WHERE id = $1 AND workspace_id = $2 AND deleted_at IS NULL LIMIT 1',
          [teamId, workspaceId],
        )) as Array<{ lead_member_id: string | null }>
        if (rows[0]?.lead_member_id) return rows[0].lead_member_id
      }

      if (assigneeId) {
        const rows = (await this.taskRepo.manager.query(
          'SELECT t.lead_member_id FROM teams t INNER JOIN team_members tm ON tm.team_id = t.id WHERE tm.member_id = $1 AND t.workspace_id = $2 AND t.lead_member_id IS NOT NULL AND t.deleted_at IS NULL AND tm.deleted_at IS NULL LIMIT 1',
          [assigneeId, workspaceId],
        )) as Array<{ lead_member_id: string | null }>
        if (rows[0]?.lead_member_id) return rows[0].lead_member_id
      }
    } catch {
      return null
    }
    return null
  }

  private async resolveWorkflowStateIfNeeded<
    T extends {
      id: string
      name: string
      notifyTargetType?: string | null
      notifyMemberId?: string | null
      notifyRoleId?: string | null
      autoAssignReviewer?: string | null
    },
  >(
    workspaceId: string,
    task: TaskEntity,
    state?: T | null,
  ): Promise<T | null> {
    if (state) return state
    if (!task.workflowId || !task.workflowStateId) return null
    const wf = await this.workflowService.findOne(task.workflowId, workspaceId).catch(() => null)
    return (wf?.states?.find((s) => s.id === task.workflowStateId) as T | undefined) ?? null
  }

  private async applyWorkflowAutoReviewer<
    T extends {
      id: string
      name: string
      notifyTargetType?: string | null
      notifyMemberId?: string | null
      notifyRoleId?: string | null
      autoAssignReviewer?: string | null
    },
  >(
    workspaceId: string,
    task: TaskEntity,
    project: { teamId?: string | null; ownerMemberId?: string | null } | null,
    state?: T | null,
  ): Promise<T | null> {
    const resolvedState = await this.resolveWorkflowStateIfNeeded(workspaceId, task, state)
    const rule = resolvedState
      ? resolvedState.autoAssignReviewer ?? 'none'
      : task.status === 'review'
        ? 'team_lead'
        : 'none'

    if (!task.reviewerId && rule !== 'none') {
      if (rule === 'team_lead') {
        const leadId = await this.resolveTeamLeadMemberId(workspaceId, project?.teamId, task.assigneeId)
        task.reviewerId = leadId ?? project?.ownerMemberId ?? null
      } else if (rule === 'project_owner') {
        task.reviewerId = project?.ownerMemberId ?? null
      }
    }

    return resolvedState
  }

  private async dispatchStatusNotifications(params: {
    workspaceId: string
    userId: string
    task: TaskEntity
    project: { name?: string | null; teamId?: string | null; ownerMemberId?: string | null } | null
    state?: {
      name?: string
      notifyTargetType?: string | null
      notifyMemberId?: string | null
      notifyRoleId?: string | null
    } | null
    oldStatus: string | null
  }): Promise<void> {
    if (!this.notificationService) return

    const { workspaceId, userId, task, project, state } = params
    const targetType = state
      ? state.notifyTargetType ?? 'none'
      : task.status === 'review'
        ? 'team_lead'
        : 'none'

    if (targetType === 'none') return

    const recipients: string[] = []
    if (targetType === 'project_owner' && project?.ownerMemberId) {
      recipients.push(project.ownerMemberId)
    } else if (targetType === 'team_lead') {
      const leadId = await this.resolveTeamLeadMemberId(workspaceId, project?.teamId, task.assigneeId)
      const fallback = leadId ?? task.reviewerId ?? project?.ownerMemberId
      if (fallback) recipients.push(fallback)
    } else if (targetType === 'reviewer') {
      const rev =
        task.reviewerId ??
        (await this.resolveTeamLeadMemberId(workspaceId, project?.teamId, task.assigneeId)) ??
        project?.ownerMemberId
      if (rev) recipients.push(rev)
    } else if (targetType === 'assignee' && task.assigneeId) {
      recipients.push(task.assigneeId)
    } else if (targetType === 'member' && state?.notifyMemberId) {
      recipients.push(state.notifyMemberId)
    } else if (targetType === 'role' && state?.notifyRoleId && this.memberService.getMembersByRoleId) {
      const roleMembers = await this.memberService.getMembersByRoleId(state.notifyRoleId, workspaceId)
      recipients.push(...roleMembers)
    }

    if (!recipients.length) return

    const actorMember = await this.memberService.findMemberByProfile?.(userId, workspaceId).catch(() => null)
    const statusLabel = state?.name ?? (task.status === 'review' ? 'Review' : task.status)
    const projectLabel = project?.name ? ` • ${project.name}` : ''

    await this.notificationService.notifyMembers(workspaceId, {
      recipientMemberIds: recipients,
      actorMemberId: actorMember?.id ?? null,
      createdBy: userId,
      type: task.status === 'review' ? 'task.review_requested' : 'task.status_changed',
      title:
        task.status === 'review'
          ? `Perlu Review: ${task.title}`
          : `Status Tugas "${statusLabel}": ${task.title}`,
      body: `Tugas dipindahkan ke ${statusLabel}${projectLabel}`,
      entityType: 'task',
      entityId: task.id,
      projectId: task.projectId,
    })
  }

  private async dispatchAssignmentNotifications(
    workspaceId: string,
    userId: string,
    task: TaskEntity,
    project: { name?: string | null } | null,
    changes: { assigneeChanged: boolean; reviewerChanged: boolean },
  ): Promise<void> {
    if (!this.notificationService) return
    if (!changes.assigneeChanged && !changes.reviewerChanged) return

    const actorMember = await this.memberService.findMemberByProfile?.(userId, workspaceId).catch(() => null)
    const projectLabel = project?.name ? ` (${project.name})` : ''

    if (changes.reviewerChanged && task.reviewerId) {
      await this.notificationService.notifyMembers(workspaceId, {
        recipientMemberIds: [task.reviewerId],
        actorMemberId: actorMember?.id ?? null,
        createdBy: userId,
        type: 'task.reviewer_assigned',
        title: `Ditunjuk sebagai Reviewer: ${task.title}`,
        body: `Anda diminta mereview tugas${projectLabel}`,
        entityType: 'task',
        entityId: task.id,
        projectId: task.projectId,
      })
    }

    if (changes.assigneeChanged && task.assigneeId && task.assigneeId !== task.reviewerId) {
      await this.notificationService.notifyMembers(workspaceId, {
        recipientMemberIds: [task.assigneeId],
        actorMemberId: actorMember?.id ?? null,
        createdBy: userId,
        type: 'task.assigned',
        title: `Tugas Baru: ${task.title}`,
        body: `Anda ditugaskan pada pekerjaan ini${projectLabel}`,
        entityType: 'task',
        entityId: task.id,
        projectId: task.projectId,
      })
    }
  }

  private addMonths(base: Date | null, months: number): Date | null {
    if (!base) return null
    const d = new Date(base)
    d.setUTCMonth(d.getUTCMonth() + months)
    return d
  }

  /** Spawns the next scheduled instance when a recurring task transitions to done. */
  private async spawnNextRecurrenceIfNeeded(
    task: TaskEntity,
    oldStatus: string,
    userId: string,
  ): Promise<void> {
    if (oldStatus === 'done' || task.status !== 'done') return
    if (!task.recurrenceRule || task.recurrenceRule === 'none') return

    const monthStep: Record<'monthly' | 'quarterly' | 'yearly', number> = {
      monthly: 1,
      quarterly: 3,
      yearly: 12,
    }
    const step = monthStep[task.recurrenceRule]
    if (!step) return

    const nextTask = this.taskRepo.create({
      workspaceId: task.workspaceId,
      createdBy: userId,
      projectId: task.projectId,
      parentTaskId: task.parentTaskId ?? null,
      title: task.title,
      description: task.description ?? null,
      status: 'todo',
      workflowId: task.workflowId ?? null,
      workflowStateId: null,
      priority: task.priority ?? 'medium',
      assigneeId: task.assigneeId ?? null,
      reviewerId: task.reviewerId ?? null,
      startDate: this.addMonths(task.startDate, step),
      dueDate: this.addMonths(task.dueDate ?? new Date(), step),
      position: (task.position ?? 0) + 1,
      recurrenceRule: task.recurrenceRule,
      checklist: Array.isArray(task.checklist)
        ? task.checklist.map((item) => ({ ...item, done: false }))
        : null,
    })
    await this.taskRepo.save(nextTask)

    await this.activityService.log({
      workspaceId: task.workspaceId,
      actorId: userId,
      entityType: 'task',
      entityId: nextTask.id,
      event: 'task.recurrence_spawned',
      payload: { sourceTaskId: task.id, recurrenceRule: task.recurrenceRule },
    })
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
