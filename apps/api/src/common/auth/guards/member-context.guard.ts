import {
  Injectable,
  CanActivate,
  ExecutionContext,
  Inject,
  forwardRef,
  Logger,
} from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { IS_PUBLIC_KEY } from '../decorators/public.decorator'
import { NO_WORKSPACE_REQUIRED_KEY } from '../decorators/no-workspace-required.decorator'
import type { JwtPayload } from '../interfaces/jwt-payload.interface'
import { MemberService } from '../../../modules/member/member.service'
import type { MemberEntity } from '../../../modules/member/entities/member.entity'

export interface MemberContext {
  memberId: string | null
  member: MemberEntity | null
  permissions: string[]
}

declare global {
  namespace Express {
    interface Request {
      memberContext?: MemberContext
      userPermissions?: string[]
    }
  }
}

@Injectable()
export class MemberContextGuard implements CanActivate {
  private readonly logger = new Logger(MemberContextGuard.name)

  constructor(
    private readonly reflector: Reflector,
    @Inject(forwardRef(() => MemberService))
    private readonly memberService: MemberService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ])
    if (isPublic) return true

    const noWorkspace = this.reflector.getAllAndOverride<boolean>(NO_WORKSPACE_REQUIRED_KEY, [
      context.getHandler(),
      context.getClass(),
    ])

    const request = context.switchToHttp().getRequest<{
      user?: JwtPayload
      workspaceId?: string
      memberContext?: MemberContext
      userPermissions?: string[]
    }>()

    const workspaceId = request.workspaceId
    const userId = request.user?.sub

    const emptyCtx: MemberContext = { memberId: null, member: null, permissions: [] }

    if (noWorkspace || !workspaceId || !userId) {
      request.memberContext = emptyCtx
      request.userPermissions = []
      return true
    }

    try {
      const member = await this.memberService.findMemberByProfile(userId, workspaceId)
      if (!member) {
        this.logger.debug(
          `No active member record for user=${userId} in ws=${workspaceId} — empty permissions assigned`,
        )
        request.memberContext = emptyCtx
        request.userPermissions = []
        return true
      }

      const permissions = await this.memberService.getMemberPermissions(member.id, workspaceId)
      this.logger.debug(
        `Resolved memberId=${member.id} with ${permissions.length} permission(s) for user=${userId} ws=${workspaceId}`,
      )
      request.memberContext = { memberId: member.id, member, permissions }
      request.userPermissions = permissions
    } catch (err) {
      this.logger.error(
        `Failed to resolve member context user=${userId} ws=${workspaceId}: ${
          err instanceof Error ? err.stack ?? err.message : String(err)
        }`,
      )
      request.memberContext = emptyCtx
      request.userPermissions = []
    }

    return true
  }
}
