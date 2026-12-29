import { Injectable } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { ConfigService } from '@nestjs/config'
import { v4 as uuidv4 } from 'uuid'
import type { JwtPayload } from './interfaces/jwt-payload.interface'

export interface TokenPair {
  accessToken: string
  refreshToken: string
  expiresIn: number
}

/**
 * Centralized token generation service.
 * Used by auth module to issue access + refresh token pairs.
 * Per docs: Token Service is a distinct responsibility from Auth Service.
 */
@Injectable()
export class TokenService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  generateTokenPair(payload: JwtPayload): TokenPair {
    const accessExpiry = this.configService.get<string>('jwt.accessExpiry', '15m')
    const refreshExpiry = this.configService.get<string>('jwt.refreshExpiry', '7d')
    const refreshSecret = this.configService.get<string>('jwt.refreshSecret')

    const basePayload: JwtPayload = { sub: payload.sub, email: payload.email }

    const accessToken = this.jwtService.sign(basePayload, {
      expiresIn: accessExpiry,
    })

    // Include a random jti so every refresh token is unique even when minted
    // within the same second for the same user.
    const refreshToken = this.jwtService.sign(
      { ...basePayload, jti: uuidv4() },
      {
        secret: refreshSecret,
        expiresIn: refreshExpiry,
      },
    )

    // Parse expiry to seconds for response
    const expiresIn = this.parseExpiryToSeconds(accessExpiry)

    return { accessToken, refreshToken, expiresIn }
  }

  verifyAccessToken(token: string): JwtPayload {
    return this.jwtService.verify<JwtPayload>(token)
  }

  verifyRefreshToken(token: string): JwtPayload {
    const refreshSecret = this.configService.get<string>('jwt.refreshSecret')
    return this.jwtService.verify<JwtPayload>(token, { secret: refreshSecret })
  }

  private parseExpiryToSeconds(expiry: string): number {
    const unit = expiry.slice(-1)
    const value = parseInt(expiry.slice(0, -1), 10)
    const multipliers: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 }
    return value * (multipliers[unit] ?? 60)
  }
}
