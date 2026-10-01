import {
  Injectable,
  CanActivate,
  ExecutionContext,
  BadRequestException,
} from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { IS_PUBLIC_KEY } from '../auth/decorators/public.decorator'
import { NO_WORKSPACE_REQUIRED_KEY } from '../auth/decorators/no-workspace-required.decorator'

@Injectable()
export class WorkspaceGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ])
    if (isPublic) return true

    const noWorkspace = this.reflector.getAllAndOverride<boolean>(NO_WORKSPACE_REQUIRED_KEY, [
      context.getHandler(),
      context.getClass(),
    ])
    if (noWorkspace) return true

    const request = context.switchToHttp().getRequest<{ workspaceId?: string }>()

    if (!request.workspaceId) {
      throw new BadRequestException(
        'Workspace context is required. Provide X-Workspace-ID header or workspaceId in the URL.',
      )
    }

    return true
  }
}
