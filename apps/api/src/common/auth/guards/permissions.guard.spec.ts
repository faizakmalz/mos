import { ForbiddenException } from '@nestjs/common'
import type { ExecutionContext } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { PermissionsGuard } from './permissions.guard'

function makeContext(request: Record<string, unknown>): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => function handler() {},
    getClass: () => class Controller {},
  } as unknown as ExecutionContext
}

describe('PermissionsGuard', () => {
  let guard: PermissionsGuard
  let reflector: { getAllAndOverride: jest.Mock }

  beforeEach(() => {
    reflector = { getAllAndOverride: jest.fn().mockReturnValue(undefined) }
    guard = new PermissionsGuard(reflector as unknown as Reflector)
  })

  it('allows a route with no @RequirePermissions', () => {
    const request = { userPermissions: [] }
    expect(guard.canActivate(makeContext(request))).toBe(true)
  })

  it('allows when the user holds the required permission', () => {
    reflector.getAllAndOverride.mockReturnValue(['docs.read'])
    const request = { userPermissions: ['docs.read', 'docs.create'] }
    expect(guard.canActivate(makeContext(request))).toBe(true)
  })

  it('throws 403 when the permission is missing', () => {
    reflector.getAllAndOverride.mockReturnValue(['docs.delete'])
    const request = { userPermissions: ['docs.read'] }
    expect(() => guard.canActivate(makeContext(request))).toThrow(ForbiddenException)
  })

  it('requires ALL listed permissions, not just one', () => {
    reflector.getAllAndOverride.mockReturnValue(['docs.read', 'docs.delete'])
    const request = { userPermissions: ['docs.read'] }
    expect(() => guard.canActivate(makeContext(request))).toThrow(ForbiddenException)
  })

  /**
   * A non-member gets here from MemberContextGuard only if that guard failed
   * open; an undefined permission set must not be treated as permissive.
   */
  it('denies when userPermissions is absent', () => {
    reflector.getAllAndOverride.mockReturnValue(['docs.read'])
    const request = {}
    expect(() => guard.canActivate(makeContext(request))).toThrow(ForbiddenException)
  })
})