import {
  Injectable,
  NestMiddleware,
  BadRequestException,
  Logger,
} from '@nestjs/common'
import { Request, Response, NextFunction } from 'express'

/**
 * Tenant Middleware — resolves workspace_id for every request.
 *
 * Per docs (multi-tenancy.md):
 *   - All entities MUST have workspace_id
 *   - No cross-workspace queries allowed
 *   - Permission always evaluated inside workspace scope
 *
 * Resolution order:
 *   1. X-Workspace-ID request header  (API clients / integrations)
 *   2. Route param :workspaceId        (REST nested routes)
 *   3. Query param ?workspaceId        (fallback for GET requests)
 *
 * Sets req.workspaceId so downstream guards, services, and the
 * @WorkspaceId() decorator can consume it safely.
 */
@Injectable()
export class TenantMiddleware implements NestMiddleware {
  private readonly logger = new Logger(TenantMiddleware.name)

  use(req: Request & { workspaceId?: string }, _res: Response, next: NextFunction): void {
    // Routes that don't need a workspace context
    if (this.isPublicRoute(req.path)) {
      next()
      return
    }

    const workspaceId = this.resolveWorkspaceId(req)

    if (workspaceId) {
      if (!this.isValidUuid(workspaceId)) {
        throw new BadRequestException('Invalid workspace ID format')
      }

      req.workspaceId = workspaceId
      this.logger.debug(`Workspace resolved: ${workspaceId} [${req.method} ${req.path}]`)
    }

    next()
  }

  private resolveWorkspaceId(req: Request): string | undefined {
    // 1. Explicit workspace URL (/workspaces/:id/...) always takes precedence over any
    //    ambient X-Workspace-ID header (which could hold a stale workspace during creation/switch).
    const pathMatch = req.path.match(
      /\/workspaces\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i,
    )
    if (pathMatch?.[1]) {
      return pathMatch[1]
    }

    // 2. Header (preferred for scoped resource requests)
    const headerValue = req.headers['x-workspace-id']
    if (typeof headerValue === 'string' && headerValue.trim()) {
      return headerValue.trim()
    }

    // 3. Query param fallback
    const queryValue = req.query['workspaceId']
    if (typeof queryValue === 'string' && queryValue.trim()) {
      return queryValue.trim()
    }

    return undefined
  }

  private isPublicRoute(path: string): boolean {
    const publicPrefixes = [
      '/api/health',
      '/api/v1/auth',
      '/api/docs',
    ]
    return publicPrefixes.some((prefix) => path.startsWith(prefix))
  }

  private isValidUuid(value: string): boolean {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  }
}
