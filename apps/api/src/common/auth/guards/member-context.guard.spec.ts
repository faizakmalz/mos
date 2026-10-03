import { ForbiddenException, InternalServerErrorException, UnauthorizedException } from '@nestjs/common'
import type { ExecutionContext } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { MemberContextGuard } from './member-context.guard'

/**
 * Covers the Phase 1 change that made this guard fail closed.
 *
 * It previously assigned an empty permission set and returned true whenever the
 * member lookup returned null OR threw, so any authenticated non-member passed
 * through the whole guard chain.
 */

type MockRequest = {
  user?: { sub: string }
  workspaceId?: string
  memberContext?: unknown
  userPermissions?: string[]
}

function makeContext(request: MockRequest): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => function handler() {},
    getClass: () => class Controller {},
  } as unknown as ExecutionContext
}

const USER = 'user-1'
const WS = 'ws-1'
const MEMBER = { id: 'member-1' }

describe('MemberContextGuard', () => {
  let guard: MemberContextGuard
  let memberService: {
    findMemberByProfile: jest.Mock
    getMemberPermissions: jest.Mock
  }
  let reflector: { getAllAndOverride: jest.Mock }

  beforeEach(() => {
    memberService = {
      findMemberByProfile: jest.fn(),
      getMemberPermissions: jest.fn(),
    }
    reflector = { getAllAndOverride: jest.fn().mockReturnValue(undefined) }
    guard = new MemberContextGuard(reflector as unknown as Reflector, memberService as never)
  })

  /** First reflector call is @Public, second is @NoWorkspaceRequired. */
  function setMetadata({ isPublic, noWorkspace }: { isPublic?: boolean; noWorkspace?: boolean }) {
    reflector.getAllAndOverride
      .mockReturnValueOnce(isPublic ?? false)
      .mockReturnValueOnce(noWorkspace ?? false)
  }

  describe('fail-open paths', () => {
    it('allows a public route without touching the member lookup', async () => {
      const request: MockRequest = { user: { sub: USER }, workspaceId: WS }
      setMetadata({ isPublic: true })

      await expect(guard.canActivate(makeContext(request))).resolves.toBe(true)
      expect(memberService.findMemberByProfile).not.toHaveBeenCalled()
    })

    it('allows @NoWorkspaceRequired with empty permissions', async () => {
      const request: MockRequest = { user: { sub: USER } }
      setMetadata({ noWorkspace: true })

      await expect(guard.canActivate(makeContext(request))).resolves.toBe(true)
      expect(request.userPermissions).toEqual([])
      expect(memberService.findMemberByProfile).not.toHaveBeenCalled()
    })

    it('defers to WorkspaceGuard when no workspace is resolved', async () => {
      const request: MockRequest = { user: { sub: USER } }
      setMetadata({})

      await expect(guard.canActivate(makeContext(request))).resolves.toBe(true)
      expect(request.userPermissions).toEqual([])
    })
  })

  describe('fail-closed paths', () => {
    it('resolves the member and permissions when a member exists', async () => {
      const request: MockRequest = { user: { sub: USER }, workspaceId: WS }
      setMetadata({})
      memberService.findMemberByProfile.mockResolvedValue(MEMBER)
      memberService.getMemberPermissions.mockResolvedValue(['docs.read'])

      await expect(guard.canActivate(makeContext(request))).resolves.toBe(true)
      expect(request.memberContext).toMatchObject({ memberId: MEMBER.id })
      expect(request.userPermissions).toEqual(['docs.read'])
    })

    it('REJECTS with 403 when the user is not a member of the workspace', async () => {
      const request: MockRequest = { user: { sub: USER }, workspaceId: WS }
      setMetadata({})
      memberService.findMemberByProfile.mockResolvedValue(null)

      await expect(guard.canActivate(makeContext(request))).rejects.toBeInstanceOf(
        ForbiddenException,
      )
      // Crucially: no permissions are granted on the way out.
      expect(request.userPermissions).toBeUndefined()
    })

    it('REJECTS with 500 when the lookup throws, without granting permissions', async () => {
      const request: MockRequest = { user: { sub: USER }, workspaceId: WS }
      setMetadata({})
      memberService.findMemberByProfile.mockRejectedValue(new Error('db down'))

      // 500 rather than 403 so an outage is not reported as "no permission".
      await expect(guard.canActivate(makeContext(request))).rejects.toBeInstanceOf(
        InternalServerErrorException,
      )
      expect(request.userPermissions).toBeUndefined()
    })

    it('REJECTS with 401 when a workspace is scoped but the caller is anonymous', async () => {
      const request: MockRequest = { workspaceId: WS }
      setMetadata({})

      await expect(guard.canActivate(makeContext(request))).rejects.toBeInstanceOf(
        UnauthorizedException,
      )
    })
  })
})