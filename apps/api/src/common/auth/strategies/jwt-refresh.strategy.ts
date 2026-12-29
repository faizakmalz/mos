import { Injectable, UnauthorizedException } from '@nestjs/common'
import { PassportStrategy } from '@nestjs/passport'
import { ExtractJwt, Strategy } from 'passport-jwt'
import { ConfigService } from '@nestjs/config'
import type { Request } from 'express'
import { extractCookie } from '../cookie.util'
import type { JwtPayload } from '../interfaces/jwt-payload.interface'

/**
 * Refresh token strategy.
 * Reads refresh token from Authorization Bearer header or httpOnly cookie.
 * Used only on /auth/refresh endpoint.
 */
@Injectable()
export class JwtRefreshStrategy extends PassportStrategy(Strategy, 'jwt-refresh') {
  constructor(configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        ExtractJwt.fromAuthHeaderAsBearerToken(),
        (req: Request) => extractCookie(req, 'mos_refresh_token'),
      ]),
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
    const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
    const refreshToken = bearer || extractCookie(req, 'mos_refresh_token') || ''
    if (!refreshToken) {
      throw new UnauthorizedException('Missing refresh token')
    }

    return { ...payload, refreshToken }
  }
}
