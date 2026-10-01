import type { WorkspaceScopedEntity } from './common'

/** Phase 4 — Work domain types (Project, Task, Goal) */

// ─── Project ────────────────────────────────────────────────────────────────

export interface Project extends WorkspaceScopedEntity {
  name: string
  code?: string | null
  description?: string | null
  teamId?: string | null
  ownerMemberId?: string | null
  status: ProjectStatus
  priority: Priority
  startDate?: string | null
  dueDate?: string | null
  progress: number
}

export type ProjectStatus =
  | 'draft'
  | 'planned'
  | 'active'
  | 'on_hold'
  | 'completed'
  | 'archived'
  | 'cancelled'

// ─── Task ────────────────────────────────────────────────────────────────────

export interface Task extends WorkspaceScopedEntity {
  projectId: string
  parentTaskId?: string | null
  title: string
  description?: string | null
  status: TaskStatus
  priority: Priority
  assigneeId?: string | null
  reviewerId?: string | null
  startDate?: string | null
  dueDate?: string | null
}

export type TaskStatus =
  | 'backlog'
  | 'todo'
  | 'in_progress'
  | 'review'
  | 'done'
  | 'cancelled'

// ─── Goal ────────────────────────────────────────────────────────────────────

export interface Goal extends WorkspaceScopedEntity {
  title: string
  description?: string | null
  ownerType: 'organization' | 'team' | 'project' | 'member'
  ownerId: string
  target?: number | null
  current?: number | null
  status: GoalStatus
  dueDate?: string | null
}

export type GoalStatus = 'draft' | 'active' | 'completed' | 'cancelled'

// ─── Shared ──────────────────────────────────────────────────────────────────

export type Priority = 'low' | 'medium' | 'high' | 'critical'
