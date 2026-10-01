import { SetMetadata } from '@nestjs/common'

export const PERMISSIONS_KEY = 'permissions'

/**
 * Declare which permissions are required to access a route.
 * Works with PermissionsGuard.
 *
 * Usage:
 *   @RequirePermissions('project.create', 'project.edit')
 *
 * Permission naming convention: <resource>.<action>
 */
export const RequirePermissions = (...permissions: string[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions)
