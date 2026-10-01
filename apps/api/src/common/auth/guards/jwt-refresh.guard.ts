import { Injectable } from '@nestjs/common'
import { AuthGuard } from '@nestjs/passport'

/**
 * Guard for token refresh endpoint only.
 * Uses the jwt-refresh strategy that validates the refresh token secret.
 */
@Injectable()
export class JwtRefreshGuard extends AuthGuard('jwt-refresh') {}
