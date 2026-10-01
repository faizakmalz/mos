import type { BaseEntity } from './common'

/** Phase 1 — Identity domain types */

export interface User extends BaseEntity {
  email: string
  emailVerifiedAt?: string | null
  status: UserStatus
}

export type UserStatus = 'active' | 'suspended' | 'deleted'

export interface Profile extends BaseEntity {
  userId: string
  name: string
  avatarUrl?: string | null
  bio?: string | null
  timezone?: string | null
  locale?: string | null
}

export interface Session extends BaseEntity {
  userId: string
  deviceInfo?: string | null
  ipAddress?: string | null
  expiresAt: string
  revokedAt?: string | null
}

export interface AuthTokens {
  accessToken: string
  refreshToken: string
  expiresIn: number
}

export interface LoginDto {
  email: string
  password: string
}

export interface RegisterDto {
  email: string
  password: string
  name: string
}
