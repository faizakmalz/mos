import { apiClient } from './client'
import type { ApiSuccessResponse } from './types'

export interface MemberRef {
  id: string
  profileId: string
  name: string | null
  avatarUrl: string | null
}

export interface Task {
  id: string
  workspaceId: string
  projectId: string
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
}

export interface MoveTaskInput {
  status: string
  workflowStateId?: string
  position?: number
}

export interface TaskListParams {
  projectId?: string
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