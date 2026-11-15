import {
  Injectable,
  CanActivate,
  ExecutionContext,
  Inject,
  forwardRef,
  Logger,
  ForbiddenException,
  InternalServerErrorException,
  UnauthorizedException,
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
  // Declaration merging with Express.Request is the framework's documented
  // augmentation idiom, not a value namespace.
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      memberContext?: MemberContext
      userPermissions?: string[]
    }
  }
}

/**
 * Resolves the caller's MemberContext (member row + effective permissions) for the
 * current workspace.
 *
 * FAILS CLOSED. Once a workspace context is present the caller MUST resolve to an
 * active member; otherwise the request is rejected. The previous behaviour
 * assigned an empty permission set and returned true, which meant any
 * authenticated non-member sailed through every guard in the chain and reached
 * handlers that had no membership check of their own.
 *
 * The only fail-open path is an explicit @NoWorkspaceRequired() opt-out, where
 * having no workspace is legitimate (e.g. creating or listing workspaces).
 */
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

    // Explicit opt-out: no workspace context is expected for these routes.
    if (noWorkspace) {
      request.memberContext = emptyCtx
      request.userPermissions = []
      return true
    }

    // No workspace resolved — WorkspaceGuard rejects with 400 if the route needs
    // one, so there is nothing to authorise here yet.
    if (!workspaceId) {
      request.memberContext = emptyCtx
      request.userPermissions = []
      return true
    }

    // Workspace is scoped, so the caller must be identified.
    if (!userId) {
      throw new UnauthorizedException('Authentication required')
    }

    let member: MemberEntity
    try {
      const found = await this.memberService.findMemberByProfile(userId, workspaceId)
      if (!found) {
        throw new ForbiddenException('You are not a member of this workspace')
      }
      member = found
    } catch (err) {
      if (err instanceof ForbiddenException) throw err
      this.logger.error(
        `Failed to resolve member context user=${userId} ws=${workspaceId}: ${
          err instanceof Error ? err.stack ?? err.message : String(err)
        }`,
      )
      // Deny, but as a server error rather than a 403 so a database outage is not
      // misreported to the caller as "you lack permission".
      throw new InternalServerErrorException('Unable to verify workspace membership')
    }

    const permissions = await this.memberService.getMemberPermissions(member.id, workspaceId)
    this.logger.debug(
      `Resolved memberId=${member.id} with ${permissions.length} permission(s) for user=${userId} ws=${workspaceId}`,
    )
    request.memberContext = { memberId: member.id, member, permissions }
    request.userPermissions = permissions

    return true
  }
}
