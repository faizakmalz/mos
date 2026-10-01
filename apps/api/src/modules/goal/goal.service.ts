import { Injectable, NotFoundException, Inject, forwardRef } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { GoalEntity } from './entities/goal.entity'
import type { CreateGoalDto } from './dto/create-goal.dto'
import type { UpdateGoalDto } from './dto/update-goal.dto'
import type { UpdateGoalProgressDto } from './dto/update-goal-progress.dto'
import { ActivityService } from '../activity/activity.service'

export interface GoalFilters {
  status?: string
  ownerType?: string
  ownerId?: string
}

@Injectable()
export class GoalService {
  constructor(
    @InjectRepository(GoalEntity)
    private readonly goalRepo: Repository<GoalEntity>,
    @Inject(forwardRef(() => ActivityService))
    private readonly activityService: ActivityService,
  ) {}

  async create(workspaceId: string, userId: string, dto: CreateGoalDto): Promise<GoalEntity> {
    const goal = this.goalRepo.create({
      workspaceId,
      createdBy: userId,
      title: dto.title,
      description: dto.description ?? null,
      ownerType: dto.ownerType,
      ownerId: dto.ownerId,
      target: dto.target ?? null,
      dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
      parentGoalId: dto.parentGoalId ?? null,
    })
    await this.goalRepo.save(goal)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'goal',
      entityId: goal.id,
      event: 'goal.created',
      payload: { title: goal.title },
    })

    return goal
  }

  async findAll(workspaceId: string, filters: GoalFilters = {}): Promise<GoalEntity[]> {
    const qb = this.goalRepo
      .createQueryBuilder('g')
      .where('g.workspace_id = :workspaceId', { workspaceId })
      .andWhere('g.deleted_at IS NULL')

    if (filters.status) qb.andWhere('g.status = :status', { status: filters.status })
    if (filters.ownerType) qb.andWhere('g.owner_type = :ownerType', { ownerType: filters.ownerType })
    if (filters.ownerId) qb.andWhere('g.owner_id = :ownerId', { ownerId: filters.ownerId })

    return qb.orderBy('g.created_at', 'DESC').getMany()
  }

  async findOne(id: string, workspaceId: string): Promise<GoalEntity> {
    const goal = await this.goalRepo.findOne({ where: { id, workspaceId } })
    if (!goal) throw new NotFoundException('Goal not found')
    return goal
  }

  async update(id: string, workspaceId: string, userId: string, dto: UpdateGoalDto): Promise<GoalEntity> {
    const goal = await this.findOne(id, workspaceId)
    const update = { ...(dto as object), updatedBy: userId } as Partial<GoalEntity>
    if (dto.dueDate) update.dueDate = new Date(dto.dueDate)
    Object.assign(goal, update)
    await this.goalRepo.save(goal)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'goal',
      entityId: goal.id,
      event: 'goal.updated',
      payload: dto,
    })

    return goal
  }

  async updateProgress(id: string, workspaceId: string, userId: string, dto: UpdateGoalProgressDto): Promise<GoalEntity> {
    const goal = await this.findOne(id, workspaceId)
    goal.current = dto.current
    goal.updatedBy = userId

    // Auto-complete when target reached
    if (goal.target !== null && goal.current >= goal.target) {
      goal.status = 'completed'
    }

    await this.goalRepo.save(goal)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'goal',
      entityId: goal.id,
      event: 'goal.progress_updated',
      payload: { current: dto.current, target: goal.target },
    })

    return goal
  }

  async complete(id: string, workspaceId: string, userId: string): Promise<GoalEntity> {
    const goal = await this.findOne(id, workspaceId)
    goal.status = 'completed'
    goal.updatedBy = userId
    await this.goalRepo.save(goal)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'goal',
      entityId: goal.id,
      event: 'goal.completed',
    })

    return goal
  }

  async cancel(id: string, workspaceId: string, userId: string): Promise<GoalEntity> {
    const goal = await this.findOne(id, workspaceId)
    goal.status = 'cancelled'
    goal.updatedBy = userId
    await this.goalRepo.save(goal)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'goal',
      entityId: goal.id,
      event: 'goal.cancelled',
    })

    return goal
  }
}
