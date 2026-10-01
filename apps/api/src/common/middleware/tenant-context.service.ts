import { Injectable, Scope } from '@nestjs/common'

/**
 * Request-scoped tenant context.
 * Holds the resolved workspaceId for the current request.
 *
 * Used by services that need workspaceId without receiving it
 * via every method parameter.
 *
 * Scope.REQUEST ensures each HTTP request gets its own instance.
 * Service is populated by TenantInterceptor early in the request lifecycle.
 */
@Injectable({ scope: Scope.REQUEST })
export class TenantContext {
  private _workspaceId: string | null = null

  set workspaceId(id: string) {
    this._workspaceId = id
  }

  get workspaceId(): string {
    if (!this._workspaceId) {
      throw new Error(
        'TenantContext.workspaceId accessed before being set. ' +
          'Ensure TenantMiddleware has resolved the workspace for this request.',
      )
    }
    return this._workspaceId
  }

  get workspaceIdOrNull(): string | null {
    return this._workspaceId
  }

  isSet(): boolean {
    return this._workspaceId !== null
  }
}
