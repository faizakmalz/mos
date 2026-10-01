import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Inject,
  forwardRef,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository, Between } from 'typeorm'
import { TimelineEventEntity } from './entities/timeline-event.entity'
import type { CreateTimelineEventDto } from './dto/create-timeline-event.dto'
import type { UpdateTimelineEventDto } from './dto/update-timeline-event.dto'
import { ActivityService } from '../activity/activity.service'
import { MemberService } from '../member/member.service'

export interface TimelineFilters {
  entityType?: string
  entityId?: string
  eventType?: string
  status?: string
  fromDate?: string
  toDate?: string
  ownerMemberId?: string
}

@Injectable()
export class TimelineService {
  constructor(
    @InjectRepository(TimelineEventEntity)
    private readonly timelineRepo: Repository<TimelineEventEntity>,
    @Inject(forwardRef(() => ActivityService))
    private readonly activityService: ActivityService,
    @Inject(forwardRef(() => MemberService))
    private readonly memberService: MemberService,
  ) {}

  async create(
    workspaceId: string,
    userId: string,
    dto: CreateTimelineEventDto,
  ): Promise<TimelineEventEntity> {
    if (dto.ownerMemberId) {
      await this.memberService.validateMemberExists(dto.ownerMemberId, workspaceId).catch(() => {
        throw new BadRequestException(
          `Owner member ${dto.ownerMemberId} does not exist in this workspace`,
        )
      })
    }

    if (dto.endDate && new Date(dto.startDate) > new Date(dto.endDate)) {
      throw new BadRequestException('startDate must be before endDate')
    }

    const event = this.timelineRepo.create({
      workspaceId,
      createdBy: userId,
      title: dto.title,
      description: dto.description ?? null,
      eventType: dto.eventType,
      entityType: dto.entityType ?? null,
      entityId: dto.entityId ?? null,
      startDate: new Date(dto.startDate),
      endDate: dto.endDate ? new Date(dto.endDate) : null,
      status: dto.status ?? 'scheduled',
      color: dto.color ?? null,
      ownerMemberId: dto.ownerMemberId ?? null,
      metadata: dto.metadata ?? null,
    })
    await this.timelineRepo.save(event)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'timeline',
      entityId: event.id,
      event: 'timeline.created',
      payload: { title: event.title, eventType: event.eventType },
    })

    return event
  }

  async findAll(workspaceId: string, filters: TimelineFilters = {}): Promise<TimelineEventEntity[]> {
    const qb = this.timelineRepo
      .createQueryBuilder('t')
      .where('t.workspace_id = :workspaceId', { workspaceId })
      .andWhere('t.deleted_at IS NULL')

    if (filters.entityType) {
      qb.andWhere('t.entity_type = :entityType', { entityType: filters.entityType })
    }
    if (filters.entityId) {
      qb.andWhere('t.entity_id = :entityId', { entityId: filters.entityId })
    }
    if (filters.eventType) {
      qb.andWhere('t.event_type = :eventType', { eventType: filters.eventType })
    }
    if (filters.status) {
      qb.andWhere('t.status = :status', { status: filters.status })
    }
    if (filters.ownerMemberId) {
      qb.andWhere('t.owner_member_id = :ownerMemberId', { ownerMemberId: filters.ownerMemberId })
    }
    if (filters.fromDate) {
      qb.andWhere('t.start_date >= :fromDate', { fromDate: new Date(filters.fromDate) })
    }
    if (filters.toDate) {
      qb.andWhere('t.start_date <= :toDate', { toDate: new Date(filters.toDate) })
    }

    return qb.orderBy('t.start_date', 'ASC').getMany()
  }

  async findOne(id: string, workspaceId: string): Promise<TimelineEventEntity> {
    const event = await this.timelineRepo.findOne({ where: { id, workspaceId } })
    if (!event) throw new NotFoundException('Timeline event not found')
    return event
  }

  async update(
    id: string,
    workspaceId: string,
    userId: string,
    dto: UpdateTimelineEventDto,
  ): Promise<TimelineEventEntity> {
    const event = await this.findOne(id, workspaceId)

    if (dto.ownerMemberId) {
      await this.memberService.validateMemberExists(dto.ownerMemberId, workspaceId).catch(() => {
        throw new BadRequestException(
          `Owner member ${dto.ownerMemberId} does not exist in this workspace`,
        )
      })
    }

    const update = { ...(dto as object), updatedBy: userId } as Partial<TimelineEventEntity>
    if (dto.startDate) update.startDate = new Date(dto.startDate)
    if (dto.endDate) update.endDate = new Date(dto.endDate)

    if (update.startDate && update.endDate && update.startDate > update.endDate) {
      throw new BadRequestException('startDate must be before endDate')
    }

    Object.assign(event, update)
    await this.timelineRepo.save(event)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'timeline',
      entityId: event.id,
      event: 'timeline.updated',
      payload: dto,
    })

    return event
  }

  async updateStatus(
    id: string,
    workspaceId: string,
    userId: string,
    status: string,
  ): Promise<TimelineEventEntity> {
    const event = await this.findOne(id, workspaceId)
    const oldStatus = event.status
    event.status = status
    event.updatedBy = userId
    await this.timelineRepo.save(event)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'timeline',
      entityId: event.id,
      event: 'timeline.status_changed',
      payload: { from: oldStatus, to: status },
    })

    return event
  }

  async delete(id: string, workspaceId: string, userId: string): Promise<void> {
    const event = await this.findOne(id, workspaceId)
    await this.timelineRepo.softRemove(event)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'timeline',
      entityId: event.id,
      event: 'timeline.deleted',
    })
  }

  async getUpcoming(workspaceId: string, days = 30): Promise<TimelineEventEntity[]> {
    const from = new Date()
    const to = new Date(Date.now() + days * 24 * 60 * 60 * 1000)

    return this.timelineRepo.find({
      where: {
        workspaceId,
        startDate: Between(from, to),
      },
      order: { startDate: 'ASC' },
    })
  }
}
