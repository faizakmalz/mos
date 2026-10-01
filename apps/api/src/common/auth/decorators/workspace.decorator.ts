import { createParamDecorator, ExecutionContext } from '@nestjs/common'

/**
 * Extracts the workspace ID from the request context.
 * The workspace ID is resolved by the TenantMiddleware from:
 *   1. X-Workspace-ID header
 *   2. Route param :workspaceId
 *
 * Usage: @WorkspaceId() workspaceId: string
 */
export const WorkspaceId = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string => {
    const request = ctx.switchToHttp().getRequest<{ workspaceId: string }>()
    return request.workspaceId
  },
)
