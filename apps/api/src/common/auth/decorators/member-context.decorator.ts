import { createParamDecorator, ExecutionContext } from '@nestjs/common'
import type { MemberContext as MemberContextInfo } from '../guards/member-context.guard'

/**
 * Extracts the member context (resolved by MemberContextGuard) from the request.
 * Usage: @MemberContext() ctx: MemberContextInfo
 * Usage: @MemberContext('memberId') memberId: string | null
 */
export const MemberContext = createParamDecorator(
  (data: keyof MemberContextInfo | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<{ memberContext?: MemberContextInfo }>()
    const memberCtx = request.memberContext ?? { memberId: null, member: null, permissions: [] }

    return data ? memberCtx?.[data] : memberCtx
  },
)