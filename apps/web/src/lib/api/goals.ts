import { apiClient } from './client'
import type { ApiSuccessResponse } from './types'

export type GoalStatus = 'draft' | 'active' | 'completed' | 'cancelled'
export type GoalOwnerType = 'organization' | 'team' | 'project' | 'member'

export interface Goal {
  id: string
  workspaceId: string
  title: string
  description: string | null
  ownerType: GoalOwnerType
  ownerId: string
  target: number | null
  current: number
  status: GoalStatus
  dueDate: string | null
  parentGoalId: string | null
  createdAt: string
  updatedAt: string
}

export interface GoalListParams {
  status?: GoalStatus
  ownerType?: GoalOwnerType
  ownerId?: string
}

export const goalsApi = {
  list: (params?: GoalListParams) =>
    apiClient.get<ApiSuccessResponse<Goal[]>>('/goals', { params }),

  get: (id: string) => apiClient.get<ApiSuccessResponse<Goal>>(`/goals/${id}`),

  create: (data: {
    title: string
    description?: string
    ownerType: GoalOwnerType
    ownerId: string
    target?: number
    dueDate?: string
    parentGoalId?: string
  }) => apiClient.post<ApiSuccessResponse<Goal>>('/goals', data),

  update: (id: string, data: Partial<Goal>) =>
    apiClient.patch<ApiSuccessResponse<Goal>>(`/goals/${id}`, data),

  updateProgress: (id: string, data: { current: number }) =>
    apiClient.patch<ApiSuccessResponse<Goal>>(`/goals/${id}/progress`, data),

  complete: (id: string) =>
    apiClient.patch<ApiSuccessResponse<Goal>>(`/goals/${id}/complete`),

  cancel: (id: string) =>
    apiClient.patch<ApiSuccessResponse<Goal>>(`/goals/${id}/cancel`),
}