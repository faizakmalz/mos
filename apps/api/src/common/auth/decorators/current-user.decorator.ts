import { createParamDecorator, ExecutionContext } from '@nestjs/common'
import type { JwtPayload } from '../interfaces/jwt-payload.interface'

/**
 * Extracts the authenticated user from the request.
 * Usage: @CurrentUser() user: JwtPayload
 * Usage: @CurrentUser('sub') userId: string
 */
export const CurrentUser = createParamDecorator(
  (data: keyof JwtPayload | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<{ user: JwtPayload }>()
    const user = request.user

    return data ? user?.[data] : user
  },
)
