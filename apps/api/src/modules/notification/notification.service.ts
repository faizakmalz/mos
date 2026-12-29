import { Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { NotificationEntity } from './entities/notification.entity'

export interface NotifyMembersInput {
  recipientMemberIds: Array<string | null | undefined>
  actorMemberId?: string | null
  type: string
  title: string
  body?: string | null
  entityType: string
  entityId: string
  projectId?: string | null
  createdBy?: string
}

@Injectable()
export class NotificationService {
  constructor(
    @InjectRepository(NotificationEntity)
    private readonly notificationRepo: Repository<NotificationEntity>,
  ) {}

  async findForMember(
    workspaceId: string,
    memberId: string,
    opts?: { unreadOnly?: boolean; limit?: number },
  ): Promise<{ items: NotificationEntity[]; unreadCount: number }> {
    const limit = Math.min(Math.max(Number(opts?.limit ?? 30) || 30, 1), 100)
    const where: Record<string, unknown> = {
      workspaceId,
      recipientMemberId: memberId,
    }
    if (opts?.unreadOnly) {
      where.isRead = false
    }

    const [items, unreadCount] = await Promise.all([
      this.notificationRepo.find({
        where,
        order: { createdAt: 'DESC' },
        take: limit,
      }),
      this.notificationRepo.count({
        where: { workspaceId, recipientMemberId: memberId, isRead: false },
      }),
    ])

    return { items, unreadCount }
  }

  async markRead(
    id: string,
    workspaceId: string,
    memberId: string,
  ): Promise<NotificationEntity> {
    const notification = await this.notificationRepo.findOne({
      where: { id, workspaceId, recipientMemberId: memberId },
    })
    if (!notification) {
      throw new NotFoundException('Notification not found')
    }
    if (!notification.isRead) {
      notification.isRead = true
      notification.readAt = new Date()
      await this.notificationRepo.save(notification)
    }
    return notification
  }

  async markAllRead(workspaceId: string, memberId: string): Promise<{ updated: number }> {
    const res = await this.notificationRepo.update(
      { workspaceId, recipientMemberId: memberId, isRead: false },
      { isRead: true, readAt: new Date() },
    )
    return { updated: res.affected ?? 0 }
  }

  async notifyMembers(
    workspaceId: string,
    input: NotifyMembersInput,
  ): Promise<NotificationEntity[]> {
    const uniqueRecipients = Array.from(
      new Set(
        input.recipientMemberIds.filter(
          (id): id is string => typeof id === 'string' && id.trim().length > 0,
        ),
      ),
    )

    if (!uniqueRecipients.length) {
      return []
    }

    const entities = uniqueRecipients.map((recipientMemberId) =>
      this.notificationRepo.create({
        workspaceId,
        createdBy: input.createdBy ?? input.actorMemberId ?? recipientMemberId,
        recipientMemberId,
        actorMemberId: input.actorMemberId ?? null,
        type: input.type,
        title: input.title,
        body: input.body ?? null,
        entityType: input.entityType,
        entityId: input.entityId,
        projectId: input.projectId ?? null,
        isRead: false,
        readAt: null,
      }),
    )

    return this.notificationRepo.save(entities)
  }
}
