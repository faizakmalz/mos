/**
 * Common shared types used by both api and web.
 * Per docs (terminology.md): One concept = one term.
 */

export type UUID = string

export interface Timestamps {
  createdAt: string
  updatedAt: string
  deletedAt?: string | null
}

export interface BaseEntity extends Timestamps {
  id: UUID
}

export interface WorkspaceScopedEntity extends BaseEntity {
  workspaceId: UUID
  createdBy?: UUID | null
  updatedBy?: UUID | null
}

/** Standard paginated list response */
export interface PaginatedList<T> {
  data: T[]
  meta: PaginationMeta
}

export interface PaginationMeta {
  total: number
  page: number
  limit: number
  totalPages: number
}

export interface PaginationParams {
  page?: number
  limit?: number
}

/** Generic status enum pattern used across all domain entities */
export type EntityStatus = 'active' | 'archived' | 'deleted'
