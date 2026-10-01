import type { WorkspaceScopedEntity } from './common'

/** Phase 3 — Organization & Team domain types */

export interface Organization extends WorkspaceScopedEntity {
  name: string
  code?: string | null
  description?: string | null
  type: string
  parentId?: string | null
  status: 'active' | 'archived'
}

export interface Team extends WorkspaceScopedEntity {
  name: string
  code?: string | null
  organizationId?: string | null
  leadMemberId?: string | null
  description?: string | null
  status: 'active' | 'archived'
}

export interface Member extends WorkspaceScopedEntity {
  profileId: string
  organizationId?: string | null
  teamIds: string[]
  roleIds: string[]
  status: 'invited' | 'active' | 'suspended' | 'archived'
}

export interface Role extends WorkspaceScopedEntity {
  name: string
  description?: string | null
  isDefault: boolean
  permissions: string[]
}

export interface Invitation extends WorkspaceScopedEntity {
  email: string
  roleId?: string | null
  token: string
  expiresAt: string
  acceptedAt?: string | null
}
