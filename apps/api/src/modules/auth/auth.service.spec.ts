import { UnauthorizedException } from '@nestjs/common'
import { createHash } from 'node:crypto'
import { AuthService } from './auth.service'

describe('AuthService refresh token hashing & rotation', () => {
  const userId = 'user-1'
  const email = 'user@example.com'

  // Two JWTs longer than 72 bytes whose first 72 bytes are identical (same header + prefix)
  const sharedPrefix = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLTEiLCJlbWFpbCI6InVzZXJAZXhhbXBsZS5jb20i'
  const refreshA = `${sharedPrefix}.signature-token-AAA`
  const refreshB = `${sharedPrefix}.signature-token-BBB`

  let sessions: Array<{
    id: string
    userId: string
    refreshTokenHash: string
    revokedAt: Date | null
    expiresAt: Date
  }>

  let service: AuthService
  let tokenService: { generateTokenPair: jest.Mock }
  let mailService: { sendPasswordResetEmail: jest.Mock }
  let userRepo: { findOne: jest.Mock; save: jest.Mock; create: jest.Mock }

  beforeEach(() => {
    sessions = []
    let seq = 0

    const qb = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getMany: jest.fn(async () => sessions.filter((s) => s.revokedAt === null)),
      update: jest.fn().mockReturnThis(),
      set: jest.fn().mockReturnThis(),
      execute: jest.fn(async () => {
        for (const s of sessions) {
          if (s.revokedAt === null) s.revokedAt = new Date()
        }
      }),
    }

    const sessionRepo = {
      create: jest.fn((data) => ({ id: `sess-${++seq}`, revokedAt: null, ...data })),
      save: jest.fn(async (entity) => {
        const idx = sessions.findIndex((s) => s.id === entity.id)
        if (idx >= 0) sessions[idx] = entity
        else sessions.push(entity)
        return entity
      }),
      createQueryBuilder: jest.fn(() => qb),
    }

    let savedUser: {
      id: string
      email: string
      status: string
      profile: { name: string; avatarUrl: null; bio: null; timezone: string; locale: string }
      createdAt: Date
    } | null = null

    userRepo = {
      findOne: jest.fn(async (opts?: { where?: { id?: string; email?: string } }) => {
        if (opts?.where?.email) return savedUser?.email === opts.where.email ? savedUser : null
        if (opts?.where?.id) return savedUser?.id === opts.where.id ? savedUser : null
        return savedUser
      }),
      save: jest.fn(async (u) => {
        savedUser = {
          id: userId,
          email: u.email,
          status: u.status ?? 'active',
          profile: { name: 'User', avatarUrl: null, bio: null, timezone: 'UTC', locale: 'en' },
          createdAt: new Date(),
        }
        return savedUser
      }),
      create: jest.fn((u) => ({ id: userId, ...u })),
    }

    const profileRepo = {
      findOne: jest.fn(),
      create: jest.fn((p) => p),
      save: jest.fn(async (p) => p),
    }

    tokenService = {
      generateTokenPair: jest
        .fn()
        .mockReturnValueOnce({ accessToken: 'acc-1', refreshToken: refreshA, expiresIn: 900 })
        .mockReturnValueOnce({ accessToken: 'acc-2', refreshToken: refreshB, expiresIn: 900 }),
    }

    mailService = { sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined) }
    const configService = { get: jest.fn((_k: string, d: string) => d) }

    service = new AuthService(
      userRepo as never,
      profileRepo as never,
      sessionRepo as never,
      tokenService as never,
      mailService as never,
      configService as never,
    )
  })

  it('stores SHA-256 hex digest rather than bcrypt and differentiates tokens sharing >72 prefix bytes', async () => {
    const out = await service.register({ email, name: 'User', password: 'Password123!' })
    expect(out.tokens.refreshToken).toBe(refreshA)
    expect(sessions).toHaveLength(1)
    expect(sessions[0].refreshTokenHash).toBe(
      createHash('sha256').update(refreshA).digest('hex'),
    )
    expect(sessions[0].refreshTokenHash).toHaveLength(64)

    // Refreshing with a different token sharing the first 72+ bytes must fail
    await expect(service.refresh(userId, refreshB)).rejects.toBeInstanceOf(UnauthorizedException)
  })

  it('rotates refresh token, revokes old session, and rejects replay', async () => {
    await service.register({ email, name: 'User', password: 'Password123!' })

    const rotated = await service.refresh(userId, refreshA)
    expect(rotated.tokens.refreshToken).toBe(refreshB)
    expect(sessions[0].revokedAt).not.toBeNull()
    expect(sessions[1].revokedAt).toBeNull()

    // Replaying refreshA after rotation must fail
    await expect(service.refresh(userId, refreshA)).rejects.toBeInstanceOf(UnauthorizedException)
  })

  it('revokes only matching session on targeted logout', async () => {
    await service.register({ email, name: 'User', password: 'Password123!' })
    await service.refresh(userId, refreshA)
    expect(sessions[1].revokedAt).toBeNull()

    await service.logout(userId, refreshB)
    expect(sessions[1].revokedAt).not.toBeNull()
  })

  it('sends reset email without leaking resetToken in forgotPassword response', async () => {
    await service.register({ email, name: 'User', password: 'Password123!' })
    const res = await service.forgotPassword(email)
    expect(res).toEqual({ message: 'If this email exists, a reset link has been sent.' })
    expect((res as Record<string, unknown>).resetToken).toBeUndefined()
    expect(mailService.sendPasswordResetEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: email,
        resetLink: expect.stringContaining('http://localhost:3000/reset-password?token='),
      }),
    )
  })
})
