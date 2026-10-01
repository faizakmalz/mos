import type { BaseEntity, WorkspaceScopedEntity } from './common'

/** Phase 2 — Workspace domain types */

export interface Workspace extends BaseEntity {
  name: string
  slug: string
  logoUrl?: string | null
  description?: string | null
  industry?: string | null
  timezone: string
  locale: string
  currency: string
  status: WorkspaceStatus
  plan: WorkspacePlan
}

export type WorkspaceStatus = 'active' | 'suspended' | 'archived' | 'deleted'
export type WorkspacePlan = 'free' | 'starter' | 'growth' | 'business' | 'enterprise'

export interface WorkspaceMember extends WorkspaceScopedEntity {
  userId: string
  status: MemberStatus
  roleIds: string[]
}

export type MemberStatus = 'invited' | 'active' | 'suspended' | 'archived'

export interface WorkspaceSettings extends WorkspaceScopedEntity {
  timezone: string
  locale: string
  currency: string
  dateFormat: string
  workingDays: number[]
  businessHoursStart: string
  businessHoursEnd: string
}

export interface CreateWorkspaceDto {
  name: string
  slug: string
  industry?: string
  timezone?: string
  locale?: string
}
