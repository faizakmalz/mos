import type { WorkspaceScopedEntity } from './common'

/** Observation domain — Activity types */

export interface Activity extends WorkspaceScopedEntity {
  actorId?: string | null
  entityType: string
  entityId: string
  event: string
  payload?: Record<string, unknown> | null
}

export interface DomainEvent {
  eventId: string
  workspaceId: string
  entityId: string
  actorId?: string | null
  occurredAt: string
  data: Record<string, unknown>
}
