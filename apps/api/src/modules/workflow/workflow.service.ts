import { Injectable, NotFoundException, Inject, forwardRef } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { WorkflowEntity } from './entities/workflow.entity'
import { WorkflowStateEntity } from './entities/workflow-state.entity'
import { WorkflowTransitionEntity } from './entities/workflow-transition.entity'
import type { CreateWorkflowDto } from './dto/create-workflow.dto'
import type { UpdateWorkflowDto } from './dto/update-workflow.dto'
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

    if (dto.states?.length) {
      const states = dto.states.map((s) =>
        this.stateRepo.create({
          workspaceId,
          createdBy: userId,
          workflowId: workflow.id,
          name: s.name,
          color: s.color ?? null,
          position: s.position,
          isInitial: s.isInitial ?? false,
          isFinal: s.isFinal ?? false,
        }),
      )
      await this.stateRepo.save(states)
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
    Object.assign(workflow, { ...dto, updatedBy: userId })
    await this.workflowRepo.save(workflow)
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
      .orderBy('s.position', 'ASC')
      .getMany()
  }
}
