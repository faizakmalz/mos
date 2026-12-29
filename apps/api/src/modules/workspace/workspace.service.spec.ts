import { WorkspaceService } from './workspace.service'

/**
 * `isMember` backs the Phase 1 fix that stopped any authenticated user reading
 * any workspace by id. `canManage` gates writes.
 */

const WS = 'ws-1'
const USER = 'user-1'

describe('WorkspaceService membership', () => {
  let service: WorkspaceService
  let memberRepo: { findOne: jest.Mock }
  let memberService: Record<string, unknown>

  beforeEach(() => {
    memberRepo = { findOne: jest.fn() }
    memberService = {}
    service = new WorkspaceService(
      {} as never, // workspaceRepo
      memberRepo as never,
      {} as never, // settingsRepo
      memberService as never,
    )
  })

  describe('isMember', () => {
    it('is true for an active membership', async () => {
      memberRepo.findOne.mockResolvedValue({ id: 'm-1', status: 'active' })
      await expect(service.isMember(WS, USER)).resolves.toBe(true)
    })

    it('is false when there is no membership row', async () => {
      memberRepo.findOne.mockResolvedValue(null)
      await expect(service.isMember(WS, USER)).resolves.toBe(false)
    })

    it('scopes the lookup to the workspace and active status', async () => {
      memberRepo.findOne.mockResolvedValue(null)
      await service.isMember(WS, USER)
      expect(memberRepo.findOne).toHaveBeenCalledWith({
        where: { workspaceId: WS, userId: USER, status: 'active' },
      })
    })
  })

  describe('canManage', () => {
    it.each(['owner', 'admin'])('allows an %s', async (role) => {
      memberRepo.findOne.mockResolvedValue({ role })
      await expect(service.canManage(WS, USER)).resolves.toBe(true)
    })

    it.each(['member', 'viewer'])('refuses a %s', async (role) => {
      memberRepo.findOne.mockResolvedValue({ role })
      await expect(service.canManage(WS, USER)).resolves.toBe(false)
    })

    it('refuses a non-member', async () => {
      memberRepo.findOne.mockResolvedValue(null)
      await expect(service.canManage(WS, USER)).resolves.toBe(false)
    })
  })

  describe('getUsage', () => {
    it('returns plan limits and active member/project usage', async () => {
      const workspaceRepo = {
        findOne: jest.fn().mockResolvedValue({ id: WS, plan: 'studio' }),
        query: jest.fn().mockResolvedValue([{ cnt: 4 }]),
      }
      const memberRepoWithCount = {
        ...memberRepo,
        count: jest.fn().mockResolvedValue(6),
      }
      const svc = new WorkspaceService(
        workspaceRepo as never,
        memberRepoWithCount as never,
        {} as never,
        memberService as never,
      )
      const res = await svc.getUsage(WS)
      expect(res.plan).toBe('studio')
      expect(res.usage).toEqual({ activeMembers: 6, activeProjects: 4 })
      expect(res.limits.maxMembers).toBe(20)
      expect(res.limits.maxActiveProjects).toBeNull()
    })
  })
})