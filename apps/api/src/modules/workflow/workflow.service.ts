import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Inject,
  forwardRef,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { WorkflowEntity } from './entities/workflow.entity'
import { WorkflowStateEntity } from './entities/workflow-state.entity'
import { WorkflowTransitionEntity } from './entities/workflow-transition.entity'
import type { CreateWorkflowDto } from './dto/create-workflow.dto'
import type { UpdateWorkflowDto } from './dto/update-workflow.dto'
import type { CreateWorkflowStateDto } from './dto/create-workflow-state.dto'
import type { UpdateWorkflowStateDto } from './dto/update-workflow-state.dto'
import type { CreateWorkflowTransitionDto } from './dto/create-workflow-transition.dto'
import { ActivityService } from '../activity/activity.service'

@Injectable()
export class WorkflowService {
  constructor(
    @InjectRepository(WorkflowEntity)
    private readonly workflowRepo: Repository<WorkflowEntity>,
    @InjectRepository(WorkflowStateEntity)
    private readonly stateRepo: Repository<WorkflowStateEntity>,
    @InjectRepository(WorkflowTransitionEntity)
    private readonly transitionRepo: Repository<WorkflowTransitionEntity>,
    @Inject(forwardRef(() => ActivityService))
    private readonly activityService: ActivityService,
  ) {}

  async create(workspaceId: string, userId: string, dto: CreateWorkflowDto): Promise<WorkflowEntity> {
    const workflow = this.workflowRepo.create({
      workspaceId,
      createdBy: userId,
      name: dto.name,
      entityType: dto.entityType,
    })
    await this.workflowRepo.save(workflow)

    let savedStates: WorkflowStateEntity[] = []
    if (dto.states?.length) {
      this.assertSingleInitial(dto.states)
      this.assertUniqueStateNames(dto.states)
      savedStates = await this.stateRepo.save(
        dto.states.map((s) =>
          this.stateRepo.create({
            workspaceId,
            createdBy: userId,
            workflowId: workflow.id,
            name: s.name,
            color: s.color ?? null,
            statusCategory: s.statusCategory ?? (s.isFinal ? 'done' : s.isInitial ? 'todo' : 'in_progress'),
            notifyTargetType: s.notifyTargetType ?? 'none',
            notifyMemberId: s.notifyMemberId ?? null,
            notifyRoleId: s.notifyRoleId ?? null,
            autoAssignReviewer: s.autoAssignReviewer ?? 'none',
            position: s.position,
            isInitial: s.isInitial ?? false,
            isFinal: s.isFinal ?? false,
          }),
        ),
      )
    }

    if (dto.transitions?.length) {
      if (!savedStates.length) {
        throw new BadRequestException(
          'Transitions require states: declare the states in the same request so transitions can reference them',
        )
      }
      const byName = new Map(savedStates.map((s) => [s.name, s]))
      const transitions = dto.transitions.map((t) => {
        const from = byName.get(t.fromState)
        const to = byName.get(t.toState)
        if (!from || !to) {
          const missing = !from ? t.fromState : t.toState
          throw new BadRequestException(
            `Transition references unknown state "${missing}" in this request`,
          )
        }
        return this.transitionRepo.create({
          workspaceId,
          createdBy: userId,
          workflowId: workflow.id,
          fromStateId: from.id,
          toStateId: to.id,
          name: t.name ?? null,
          requiredRole: t.requiredRole ?? null,
        })
      })
      await this.transitionRepo.save(transitions)
    }

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'workflow',
      entityId: workflow.id,
      event: 'workflow.created',
      payload: { name: workflow.name },
    })

    return workflow
  }

  private assertSingleInitial(states: { name: string; isInitial?: boolean }[]): void {
    const initials = states.filter((s) => s.isInitial)
    if (initials.length > 1) {
      throw new BadRequestException(
        `Only one state can be initial, got: ${initials.map((s) => s.name).join(', ')}`,
      )
    }
  }

  private assertUniqueStateNames(states: { name: string }[]): void {
    const seen = new Set<string>()
    for (const s of states) {
      const key = s.name.trim().toLowerCase()
      if (seen.has(key)) {
        throw new BadRequestException(`Duplicate state name "${s.name}"`)
      }
      seen.add(key)
    }
  }

  async findAll(workspaceId: string, entityType?: string): Promise<WorkflowEntity[]> {
    const where: Record<string, string> = { workspaceId }
    if (entityType) where.entityType = entityType
    return this.workflowRepo.find({ where })
  }

  async findOne(id: string, workspaceId: string): Promise<WorkflowEntity & { states: WorkflowStateEntity[] }> {
    const workflow = await this.workflowRepo.findOne({ where: { id, workspaceId } })
    if (!workflow) throw new NotFoundException('Workflow not found')
    const states = await this.stateRepo.find({
      where: { workflowId: id, workspaceId },
      order: { position: 'ASC' },
    })
    return { ...workflow, states }
  }

  async update(id: string, workspaceId: string, userId: string, dto: UpdateWorkflowDto): Promise<WorkflowEntity> {
    const workflow = await this.workflowRepo.findOne({ where: { id, workspaceId } })
    if (!workflow) throw new NotFoundException('Workflow not found')

    // isDefault is exclusive per entity type: two defaults would make
    // getDefaultWorkflow non-deterministic for callers.
    if (dto.isDefault) {
      await this.workflowRepo.update(
        { workspaceId, entityType: workflow.entityType },
        { isDefault: false },
      )
    }

    Object.assign(workflow, { ...dto, updatedBy: userId })
    await this.workflowRepo.save(workflow)
    return workflow
  }

  async addState(
    workflowId: string,
    workspaceId: string,
    userId: string,
    dto: CreateWorkflowStateDto,
  ): Promise<WorkflowStateEntity> {
    await this.assertWorkflow(workflowId, workspaceId)

    const sibling = await this.stateRepo.find({ where: { workflowId, workspaceId } })

    const duplicate = sibling.find(
      (s) => s.name.trim().toLowerCase() === dto.name.trim().toLowerCase(),
    )
    if (duplicate) {
      throw new BadRequestException(`A state named "${dto.name}" already exists in this workflow`)
    }

    if (dto.isInitial) {
      await this.stateRepo.update({ workflowId, workspaceId }, { isInitial: false })
    }

    const position =
      dto.position ?? (sibling.length ? Math.max(...sibling.map((s) => s.position)) + 1 : 0)

    const state = await this.stateRepo.save(
      this.stateRepo.create({
        workspaceId,
        createdBy: userId,
        workflowId,
        name: dto.name,
        color: dto.color ?? null,
        statusCategory: dto.statusCategory ?? (dto.isFinal ? 'done' : dto.isInitial ? 'todo' : 'in_progress'),
        notifyTargetType: dto.notifyTargetType ?? 'none',
        notifyMemberId: dto.notifyMemberId ?? null,
        notifyRoleId: dto.notifyRoleId ?? null,
        autoAssignReviewer: dto.autoAssignReviewer ?? 'none',
        position,
        isInitial: dto.isInitial ?? false,
        isFinal: dto.isFinal ?? false,
      }),
    )

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'workflow',
      entityId: workflowId,
      event: 'workflow.state_added',
      payload: { stateId: state.id, name: state.name },
    })

    return state
  }

  async updateState(
    workflowId: string,
    stateId: string,
    workspaceId: string,
    userId: string,
    dto: UpdateWorkflowStateDto,
  ): Promise<WorkflowStateEntity> {
    await this.assertWorkflow(workflowId, workspaceId)
    const state = await this.stateRepo.findOne({ where: { id: stateId, workflowId, workspaceId } })
    if (!state) throw new NotFoundException('Workflow state not found')

    if (dto.name && dto.name.trim().toLowerCase() !== state.name.trim().toLowerCase()) {
      const siblings = await this.stateRepo.find({ where: { workflowId, workspaceId } })
      const dup = siblings.find(
        (s) => s.id !== stateId && s.name.trim().toLowerCase() === dto.name!.trim().toLowerCase(),
      )
      if (dup) {
        throw new BadRequestException(`A state named "${dto.name}" already exists in this workflow`)
      }
    }

    if (dto.isInitial) {
      await this.stateRepo.update({ workflowId, workspaceId }, { isInitial: false })
    }

    Object.assign(state, { ...dto, updatedBy: userId })
    await this.stateRepo.save(state)
    return state
  }

  async addTransition(
    workflowId: string,
    workspaceId: string,
    userId: string,
    dto: CreateWorkflowTransitionDto,
  ): Promise<WorkflowTransitionEntity> {
    await this.assertWorkflow(workflowId, workspaceId)

    if (dto.fromStateId === dto.toStateId) {
      throw new BadRequestException('A transition cannot start and end at the same state')
    }

    // Resolve both endpoints inside this workflow AND workspace. Without this a
    // caller could point a transition at a state belonging to another tenant.
    const states = await this.stateRepo
      .createQueryBuilder('s')
      .where('s.id IN (:...ids)', { ids: [dto.fromStateId, dto.toStateId] })
      .andWhere('s.workflowId = :workflowId', { workflowId })
      .andWhere('s.workspaceId = :workspaceId', { workspaceId })
      .getMany()

    if (states.length !== 2) {
      throw new BadRequestException(
        'Both fromStateId and toStateId must be states of this workflow',
      )
    }

    const existing = await this.transitionRepo.findOne({
      where: {
        workflowId,
        workspaceId,
        fromStateId: dto.fromStateId,
        toStateId: dto.toStateId,
      },
    })
    if (existing) {
      throw new BadRequestException('That transition already exists in this workflow')
    }

    const transition = await this.transitionRepo.save(
      this.transitionRepo.create({
        workspaceId,
        createdBy: userId,
        workflowId,
        fromStateId: dto.fromStateId,
        toStateId: dto.toStateId,
        name: dto.name ?? null,
        requiredRole: dto.requiredRole ?? null,
      }),
    )

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'workflow',
      entityId: workflowId,
      event: 'workflow.transition_added',
      payload: { transitionId: transition.id },
    })

    return transition
  }

  async removeState(
    workflowId: string,
    stateId: string,
    workspaceId: string,
    userId: string,
  ): Promise<void> {
    await this.assertWorkflow(workflowId, workspaceId)
    const state = await this.stateRepo.findOne({ where: { id: stateId, workflowId, workspaceId } })
    if (!state) throw new NotFoundException('Workflow state not found')

    // Transitions referencing this state would otherwise dangle and silently
    // make the state unreachable rather than failing the move.
    await this.transitionRepo.softDelete({ workflowId, workspaceId, fromStateId: stateId })
    await this.transitionRepo.softDelete({ workflowId, workspaceId, toStateId: stateId })
    await this.stateRepo.softDelete({ id: stateId })

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'workflow',
      entityId: workflowId,
      event: 'workflow.state_removed',
      payload: { stateId, name: state.name },
    })
  }

  async remove(id: string, workspaceId: string, userId: string): Promise<void> {
    const workflow = await this.workflowRepo.findOne({ where: { id, workspaceId } })
    if (!workflow) throw new NotFoundException('Workflow not found')

    await this.transitionRepo.softDelete({ workflowId: id, workspaceId })
    await this.stateRepo.softDelete({ workflowId: id, workspaceId })
    await this.workflowRepo.softDelete({ id })

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'workflow',
      entityId: id,
      event: 'workflow.deleted',
      payload: { name: workflow.name },
    })
  }

  private async assertWorkflow(workflowId: string, workspaceId: string): Promise<WorkflowEntity> {
    const workflow = await this.workflowRepo.findOne({ where: { id: workflowId, workspaceId } })
    if (!workflow) throw new NotFoundException('Workflow not found')
    return workflow
  }

  async getDefaultWorkflow(workspaceId: string, entityType: string): Promise<WorkflowEntity | null> {
    return this.workflowRepo.findOne({ where: { workspaceId, entityType, isDefault: true } })
  }

  async validateTransition(
    workflowId: string,
    fromStateId: string,
    toStateId: string,
    workspaceId: string,
  ): Promise<boolean> {
    const anyTransition = await this.transitionRepo.findOne({
      where: { workflowId, workspaceId },
    })
    if (!anyTransition) {
      const dest = await this.stateRepo.findOne({
        where: { id: toStateId, workflowId, workspaceId },
      })
      return dest !== null
    }
    const transition = await this.transitionRepo.findOne({
      where: { workflowId, fromStateId, toStateId, workspaceId },
    })
    return transition !== null
  }

  async getAvailableTransitions(
    workflowId: string,
    currentStateId: string,
    workspaceId: string,
  ): Promise<WorkflowStateEntity[]> {
    const transitions = await this.transitionRepo.find({
      where: { workflowId, fromStateId: currentStateId, workspaceId },
    })
    const toStateIds = transitions.map((t) => t.toStateId)
    if (!toStateIds.length) return []

    return this.stateRepo
      .createQueryBuilder('s')
      .where('s.id IN (:...ids)', { ids: toStateIds })
      .andWhere('s.workspaceId = :workspaceId', { workspaceId })
      .andWhere('s.workflowId = :workflowId', { workflowId })
      .orderBy('s.position', 'ASC')
      .getMany()
  }
}
