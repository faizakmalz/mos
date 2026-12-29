import { apiClient } from './client'
import type { ApiSuccessResponse } from './types'
import type { DocLinkSummary } from './docs'

export interface MemberRef {
  id: string
  profileId: string
  name: string | null
  avatarUrl: string | null
}

export interface TaskChecklistItem {
  id: string
  label: string
  done: boolean
}

export type TaskRecurrenceRule = 'none' | 'monthly' | 'quarterly' | 'yearly'

export interface Task {
  id: string
  workspaceId: string
  projectId: string
  createdBy?: string | null
  parentTaskId: string | null
  title: string
  description: string | null
  status: 'backlog' | 'todo' | 'in_progress' | 'review' | 'done' | 'cancelled'
  workflowId: string | null
  workflowStateId: string | null
  priority: 'low' | 'medium' | 'high' | 'critical'
  assigneeId: string | null
  reviewerId: string | null
  assignee?: MemberRef | null
  reviewer?: MemberRef | null
  startDate: string | null
  dueDate: string | null
  position: number
  recurrenceRule?: TaskRecurrenceRule | null
  checklist?: TaskChecklistItem[] | null
  relatedDocIds?: string[]
  relatedDocs?: DocLinkSummary[]
  project?: {
    id: string
    name: string
    code: string | null
    teamId: string | null
  } | null
  createdAt: string
  updatedAt: string
}

export interface CreateTaskInput {
  projectId: string
  title: string
  description?: string
  status?: string
  workflowId?: string
  workflowStateId?: string
  priority?: string
  assigneeId?: string
  reviewerId?: string
  startDate?: string
  dueDate?: string
  parentTaskId?: string
  position?: number
  recurrenceRule?: TaskRecurrenceRule
  checklist?: TaskChecklistItem[]
  relatedDocIds?: string[]
}

export interface MoveTaskInput {
  status: string
  workflowStateId?: string
  position?: number
}

export interface TaskListParams {
  projectId?: string
  teamId?: string
  status?: string
  assigneeId?: string
  reviewerId?: string
  search?: string
}

export const tasksApi = {
  list: (params?: TaskListParams) =>
    apiClient.get<ApiSuccessResponse<Task[]>>('/tasks', { params }),

  get: (id: string) => apiClient.get<ApiSuccessResponse<Task>>(`/tasks/${id}`),

  create: (data: CreateTaskInput) =>
    apiClient.post<ApiSuccessResponse<Task>>('/tasks', data),

  update: (id: string, data: Partial<Task>) =>
    apiClient.patch<ApiSuccessResponse<Task>>(`/tasks/${id}`, data),

  move: (id: string, data: MoveTaskInput) =>
    apiClient.patch<ApiSuccessResponse<Task>>(`/tasks/${id}/move`, data),

  updateStatus: (id: string, status: string) =>
    apiClient.patch<ApiSuccessResponse<Task>>(`/tasks/${id}/status`, { status }),

  delete: (id: string) => apiClient.delete(`/tasks/${id}`),

  getSubtasks: (parentId: string) =>
    apiClient.get<ApiSuccessResponse<Task[]>>(`/tasks/${parentId}/subtasks`),
}