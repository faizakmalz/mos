import type { JwtPayload } from '../common/auth/interfaces/jwt-payload.interface'

/**
 * Augment Express Request with ManagementOS-specific properties
 * populated by middleware / guards.
 */
declare global {
  namespace Express {
    interface Request {
      /** Resolved by TenantMiddleware from X-Workspace-ID header or URL */
      workspaceId?: string
      /** Resolved by JwtAuthGuard / Passport after token verification */
      user?: JwtPayload
      /** Resolved by PermissionsGuard after loading member permissions */
      userPermissions?: string[]
    }
  }
}
