import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { ConfigService } from '@nestjs/config'
import { Repository } from 'typeorm'
import * as bcrypt from 'bcryptjs'
import { createHash, timingSafeEqual } from 'node:crypto'
import { v4 as uuidv4 } from 'uuid'
import { UserEntity } from './entities/user.entity'
import { ProfileEntity } from './entities/profile.entity'
import { SessionEntity } from './entities/session.entity'
import { TokenService } from '../../common/auth/token.service'
import { MailService } from '../mail/mail.service'
import type { RegisterDto } from './dto/register.dto'
import type { LoginDto } from './dto/login.dto'
import type { UpdateProfileDto } from './dto/update-profile.dto'

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepo: Repository<UserEntity>,
    @InjectRepository(ProfileEntity)
    private readonly profileRepo: Repository<ProfileEntity>,
    @InjectRepository(SessionEntity)
    private readonly sessionRepo: Repository<SessionEntity>,
    private readonly tokenService: TokenService,
    private readonly mailService: MailService,
    private readonly configService: ConfigService,
  ) {}

  // ─── Register ──────────────────────────────────────────────────────────────

  async register(dto: RegisterDto, deviceInfo?: string, ipAddress?: string) {
    const existing = await this.userRepo.findOne({ where: { email: dto.email } })
    if (existing) throw new ConflictException('Email already registered')

    const passwordHash = await bcrypt.hash(dto.password, 12)
    const user = this.userRepo.create({ email: dto.email, passwordHash, status: 'active' })
    await this.userRepo.save(user)

    const profile = this.profileRepo.create({ userId: user.id, name: dto.name })
    await this.profileRepo.save(profile)

    const tokens = this.tokenService.generateTokenPair({ sub: user.id, email: user.email })
    await this.createSession(user.id, tokens.refreshToken, deviceInfo, ipAddress)

    return { user: this.formatUser(user, profile), tokens }
  }

  // ─── Login ─────────────────────────────────────────────────────────────────

  async login(dto: LoginDto, deviceInfo?: string, ipAddress?: string) {
    const user = await this.userRepo.findOne({
      where: { email: dto.email },
      relations: ['profile'],
    })

    if (!user) throw new UnauthorizedException('Invalid credentials')
    if (user.status !== 'active') throw new UnauthorizedException('Account is suspended')

    const valid = await bcrypt.compare(dto.password, user.passwordHash)
    if (!valid) throw new UnauthorizedException('Invalid credentials')

    const tokens = this.tokenService.generateTokenPair({ sub: user.id, email: user.email })
    await this.createSession(user.id, tokens.refreshToken, deviceInfo, ipAddress)

    return { user: this.formatUser(user, user.profile), tokens }
  }

  // ─── Refresh ───────────────────────────────────────────────────────────────

  async refresh(userId: string, refreshToken: string) {
    const sessions = await this.sessionRepo
      .createQueryBuilder('s')
      .where('s.user_id = :userId', { userId })
      .andWhere('s.revoked_at IS NULL')
      .andWhere('s.expires_at > NOW()')
      .getMany()

    const validSession = sessions.find((s) => this.tokenMatches(refreshToken, s.refreshTokenHash)) ?? null
    if (!validSession) throw new UnauthorizedException('Invalid or expired refresh token')

    const user = await this.userRepo.findOne({ where: { id: userId }, relations: ['profile'] })
    if (!user) throw new UnauthorizedException('User not found')

    // Rotate tokens: revoke old session, issue new
    validSession.revokedAt = new Date()
    await this.sessionRepo.save(validSession)

    const tokens = this.tokenService.generateTokenPair({ sub: user.id, email: user.email })
    await this.createSession(user.id, tokens.refreshToken)

    return { user: this.formatUser(user, user.profile), tokens }
  }

  // ─── Logout ────────────────────────────────────────────────────────────────

  async logout(userId: string, refreshToken?: string) {
    if (refreshToken) {
      const sessions = await this.sessionRepo
        .createQueryBuilder('s')
        .where('s.user_id = :userId', { userId })
        .andWhere('s.revoked_at IS NULL')
        .getMany()

      const match = sessions.find((s) => this.tokenMatches(refreshToken, s.refreshTokenHash))
      if (match) {
        match.revokedAt = new Date()
        await this.sessionRepo.save(match)
      }
    } else {
      // Revoke all active sessions
      await this.sessionRepo
        .createQueryBuilder()
        .update()
        .set({ revokedAt: new Date() })
        .where('user_id = :userId AND revoked_at IS NULL', { userId })
        .execute()
    }
  }

  // ─── Profile ───────────────────────────────────────────────────────────────

  async getProfile(userId: string) {
    const user = await this.userRepo.findOne({ where: { id: userId }, relations: ['profile'] })
    if (!user) throw new NotFoundException('User not found')
    return this.formatUser(user, user.profile)
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const profile = await this.profileRepo.findOne({ where: { userId } })
    if (!profile) throw new NotFoundException('Profile not found')
    Object.assign(profile, dto)
    await this.profileRepo.save(profile)

    const user = await this.userRepo.findOne({ where: { id: userId } })
    return this.formatUser(user!, profile)
  }

  // ─── Forgot / Reset Password ───────────────────────────────────────────────

  async forgotPassword(email: string) {
    const user = await this.userRepo.findOne({ where: { email } })
    if (!user) return { message: 'If this email exists, a reset link has been sent.' }

    const token = uuidv4().replace(/-/g, '')
    user.passwordResetToken = token
    user.passwordResetExpiresAt = new Date(Date.now() + 60 * 60 * 1000) // 1 hour
    await this.userRepo.save(user)

    const appUrl = this.configService.get<string>('APP_URL', 'http://localhost:3000').replace(/\/+$/, '')
    const resetLink = `${appUrl}/reset-password?token=${encodeURIComponent(token)}&email=${encodeURIComponent(user.email)}`
    await this.mailService.sendPasswordResetEmail({ to: user.email, resetLink })

    return { message: 'If this email exists, a reset link has been sent.' }
  }

  async resetPassword(email: string, token: string, newPassword: string) {
    const user = await this.userRepo.findOne({ where: { email } })
    if (
      !user ||
      user.passwordResetToken !== token ||
      !user.passwordResetExpiresAt ||
      new Date() > user.passwordResetExpiresAt
    ) {
      throw new BadRequestException('Invalid or expired reset token')
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12)
    user.passwordResetToken = null
    user.passwordResetExpiresAt = null
    await this.userRepo.save(user)
    await this.logout(user.id)

    return { message: 'Password reset successfully' }
  }

  // ─── Private helpers ───────────────────────────────────────────────────────

  /**
   * Hash high-entropy JWT refresh tokens with SHA-256 rather than bcrypt.
   * Bcrypt truncates inputs at 72 bytes, and two JWTs for the same user share
   * identical header/prefix bytes beyond 72 bytes, breaking per-token revocation.
   */
  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex')
  }

  private tokenMatches(token: string, storedHash: string): boolean {
    const candidate = Buffer.from(this.hashToken(token), 'utf8')
    const stored = Buffer.from(storedHash, 'utf8')
    if (candidate.length !== stored.length) return false
    return timingSafeEqual(candidate, stored)
  }

  private async createSession(
    userId: string,
    refreshToken: string,
    deviceInfo?: string,
    ipAddress?: string,
  ) {
    const refreshTokenHash = this.hashToken(refreshToken)
    const session = this.sessionRepo.create({
      userId,
      refreshTokenHash,
      deviceInfo: deviceInfo ?? null,
      ipAddress: ipAddress ?? null,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    })
    await this.sessionRepo.save(session)
  }

  private formatUser(user: UserEntity, profile: ProfileEntity | null) {
    return {
      id: user.id,
      email: user.email,
      status: user.status,
      emailVerifiedAt: user.emailVerifiedAt,
      profile: profile
        ? {
            name: profile.name,
            avatarUrl: profile.avatarUrl,
            bio: profile.bio,
            timezone: profile.timezone,
            locale: profile.locale,
          }
        : null,
      createdAt: user.createdAt,
    }
  }
}
