import { NotFoundException } from '@nestjs/common'
import { NotificationService } from './notification.service'

describe('NotificationService', () => {
  let service: NotificationService
  let repo: {
    find: jest.Mock
    findOne: jest.Mock
    count: jest.Mock
    update: jest.Mock
    create: jest.Mock
    save: jest.Mock
  }

  beforeEach(() => {
    repo = {
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn(),
      count: jest.fn().mockResolvedValue(2),
      update: jest.fn().mockResolvedValue({ affected: 3 }),
      create: jest.fn((d: unknown) => d),
      save: jest.fn(async (d: unknown) => d),
    }
    service = new NotificationService(repo as never)
  })

  it('deduplicates recipient member ids when dispatching notifications', async () => {
    const created = await service.notifyMembers('ws-1', {
      recipientMemberIds: ['m-1', 'm-2', 'm-1', null, undefined, ''],
      actorMemberId: 'm-actor',
      type: 'task.review_requested',
      title: 'Tugas perlu review',
      body: 'Cek hasil kerja',
      entityType: 'task',
      entityId: 't-1',
      projectId: 'p-1',
    })

    expect(repo.save).toHaveBeenCalledTimes(1)
    expect(created).toHaveLength(2)
    expect(created.map((c) => c.recipientMemberId)).toEqual(['m-1', 'm-2'])
  })

  it('throws NotFoundException when marking a missing notification as read', async () => {
    repo.findOne.mockResolvedValue(null)
    await expect(service.markRead('n-1', 'ws-1', 'm-1')).rejects.toThrow(NotFoundException)
  })

  it('marks unread notification as read', async () => {
    const notif = { id: 'n-1', workspaceId: 'ws-1', recipientMemberId: 'm-1', isRead: false, readAt: null }
    repo.findOne.mockResolvedValue(notif)

    const updated = await service.markRead('n-1', 'ws-1', 'm-1')
    expect(updated.isRead).toBe(true)
    expect(updated.readAt).toBeInstanceOf(Date)
    expect(repo.save).toHaveBeenCalledWith(notif)
  })

  it('marks all notifications read for member', async () => {
    const res = await service.markAllRead('ws-1', 'm-1')
    expect(res).toEqual({ updated: 3 })
    expect(repo.update).toHaveBeenCalled()
  })
})
