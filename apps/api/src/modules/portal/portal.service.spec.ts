import { BadRequestException, ForbiddenException, UnauthorizedException } from '@nestjs/common'
import { PortalService } from './portal.service'

describe('PortalService (Client Portal & Approval Tracker)', () => {
  const wsId = 'ws-1'
  const projectId = 'proj-1'
  const userId = 'user-1'

  let links: Array<Record<string, unknown>>
  let deliverables: Array<Record<string, unknown>>
  let comments: Array<Record<string, unknown>>
  let service: PortalService

  beforeEach(() => {
    links = []
    deliverables = []
    comments = []
    let seq = 0

    const linkRepo = {
      create: jest.fn((d) => ({ id: `link-${++seq}`, createdAt: new Date(), ...d })),
      save: jest.fn(async (e) => {
        const idx = links.findIndex((l) => l.id === e.id)
        if (idx >= 0) links[idx] = e
        else links.push(e)
        return e
      }),
      findOne: jest.fn(async ({ where }: { where: { token?: string; workspaceId?: string; projectId?: string } }) => {
        if (where.token) return links.find((l) => l.token === where.token) ?? null
        return (
          links
            .filter((l) => l.workspaceId === where.workspaceId && l.projectId === where.projectId && !l.revokedAt)
            .at(-1) ?? null
        )
      }),
    }

    const deliverableRepo = {
      create: jest.fn((d) => ({ id: `del-${++seq}`, createdAt: new Date(), ...d })),
      save: jest.fn(async (e) => {
        const idx = deliverables.findIndex((d) => d.id === e.id)
        if (idx >= 0) deliverables[idx] = e
        else deliverables.push(e)
        return e
      }),
      find: jest.fn(async () => deliverables),
      findOne: jest.fn(async ({ where }: { where: { id?: string; projectId?: string } }) =>
        deliverables.find((d) => d.id === where.id && d.projectId === where.projectId) ?? null,
      ),
      update: jest.fn(async () => undefined),
    }

    const commentQb = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      getMany: jest.fn(async () => comments),
    }
    const commentRepo = {
      create: jest.fn((d) => ({ id: `cmt-${++seq}`, createdAt: new Date(), ...d })),
      save: jest.fn(async (e) => {
        comments.push(e)
        return e
      }),
      find: jest.fn(async () => comments),
      createQueryBuilder: jest.fn(() => commentQb),
    }

    const projectRepo = {
      findOne: jest.fn(async ({ where }: { where: { id?: string } }) =>
        where.id === projectId
          ? { id: projectId, workspaceId: wsId, name: 'Brand Redesign', clientName: 'PT Maju', status: 'active' }
          : null,
      ),
    }

    const activityService = { log: jest.fn().mockResolvedValue(undefined) }
    const configService = { get: jest.fn(() => 'test-secret') }

    service = new PortalService(
      linkRepo as never,
      deliverableRepo as never,
      commentRepo as never,
      projectRepo as never,
      activityService as never,
      configService as never,
    )
  })

  it('requires PIN verification before exposing deliverables when PIN is set', async () => {
    const link = await service.createOrRotateLink(wsId, projectId, userId, {
      pin: '4829',
      revisionLimit: 2,
    })
    await service.createDeliverable(wsId, projectId, userId, { title: 'Homepage Mockup' })

    const locked = await service.getPublicPortal(link.token)
    expect(locked.requiresPin).toBe(true)
    expect(locked.unlocked).toBe(false)
    expect(locked.deliverables).toHaveLength(0)

    await expect(service.verifyPin(link.token, '0000')).rejects.toBeInstanceOf(
      UnauthorizedException,
    )

    const unlocked = await service.verifyPin(link.token, '4829')
    expect(unlocked.portal.unlocked).toBe(true)
    expect(unlocked.portal.deliverables).toHaveLength(1)
  })

  it('enforces revision quota and records approval timestamps with comments', async () => {
    const link = await service.createOrRotateLink(wsId, projectId, userId, { revisionLimit: 1 })
    const del = await service.createDeliverable(wsId, projectId, userId, { title: 'Logo Final' })

    // Cannot respond without session if PIN were set — here no PIN is set
    const rev = await service.respondToDeliverable(link.token, del.id, {
      action: 'request_revision',
      note: 'Perbesar logo sedikit',
      clientName: 'Budi',
    })
    expect(rev.revisionCount).toBe(1)
    expect(rev.deliverable.status).toBe('revision_requested')

    // Exceeding revision limit must fail with 400
    await expect(
      service.respondToDeliverable(link.token, del.id, {
        action: 'request_revision',
        note: 'Ubah lagi',
      }),
    ).rejects.toBeInstanceOf(BadRequestException)

    // Approving still succeeds even after revision quota reached
    const approved = await service.respondToDeliverable(link.token, del.id, {
      action: 'approve',
      note: 'Setuju v1',
    })
    expect(approved.deliverable.status).toBe('approved')
    expect(approved.deliverable.actedAt).toBeInstanceOf(Date)
    expect(comments).toHaveLength(2)
  })

  it('blocks respondToDeliverable when PIN is required and session is missing', async () => {
    const link = await service.createOrRotateLink(wsId, projectId, userId, { pin: '1234' })
    const del = await service.createDeliverable(wsId, projectId, userId, { title: 'Deck' })

    await expect(
      service.respondToDeliverable(link.token, del.id, { action: 'approve' }),
    ).rejects.toBeInstanceOf(ForbiddenException)
  })
})
