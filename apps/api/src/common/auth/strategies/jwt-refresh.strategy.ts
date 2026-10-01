import { Injectable, UnauthorizedException } from '@nestjs/common'
import { PassportStrategy } from '@nestjs/passport'
import { ExtractJwt, Strategy } from 'passport-jwt'
import { ConfigService } from '@nestjs/config'
import { Request } from 'express'
import type { JwtPayload } from '../interfaces/jwt-payload.interface'

/**
 * Refresh token strategy.
 * Reads refresh token from Authorization header (Bearer).
 * Used only on /auth/refresh endpoint.
 */
@Injectable()
export class JwtRefreshStrategy extends PassportStrategy(Strategy, 'jwt-refresh') {
  constructor(configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('jwt.refreshSecret'),
      passReqToCallback: true,
    })
  }

  validate(req: Request, payload: JwtPayload): JwtPayload & { refreshToken: string } {
    if (!payload.sub) {
      throw new UnauthorizedException('Invalid refresh token')
    }

    const authHeader = req.headers.authorization
    const refreshToken = authHeader?.replace('Bearer ', '') ?? ''

    return { ...payload, refreshToken }
  }
}
