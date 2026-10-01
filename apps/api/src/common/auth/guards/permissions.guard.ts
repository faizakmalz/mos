import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { PERMISSIONS_KEY } from '../decorators/permissions.decorator'
import type { JwtPayload } from '../interfaces/jwt-payload.interface'

/**
 * Permission guard — checks if the authenticated user has the required permissions.
 * Works alongside JwtAuthGuard. Applied per route via @RequirePermissions().
 *
 * Per docs: Permission Engine evaluates User → Role → Permission → Policy → Allow/Deny
 * Full implementation happens in Phase 3 (Member & Team).
 * This guard provides the interface contract now.
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ])

    // No permissions required — allow through
    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true
    }

    const request = context.switchToHttp().getRequest<{
      user: JwtPayload
      userPermissions?: string[]
    }>()

    const userPermissions = request.userPermissions ?? []

    const hasPermission = requiredPermissions.every((p) => userPermissions.includes(p))

    if (!hasPermission) {
      throw new ForbiddenException('Insufficient permissions')
    }

    return true
  }
}
