import { apiClient } from './client'
import type { ApiSuccessResponse } from './types'

export interface WorkflowState {
  id: string
  workspaceId: string
  workflowId: string
  name: string
  color: string | null
  position: number
  isInitial: boolean
  isFinal: boolean
}

export interface WorkflowTransition {
  id: string
  workflowId: string
  fromStateId: string
  toStateId: string
  name: string
  description: string | null
}

export interface Workflow {
  id: string
  workspaceId: string
  entityType: string
  name: string
  description: string | null
  isDefault: boolean
  status: 'active' | 'inactive'
  states: WorkflowState[]
  transitions: WorkflowTransition[]
  createdAt: string
  updatedAt: string
}

export const workflowsApi = {
  list: (entityType?: string) =>
    apiClient.get<ApiSuccessResponse<Workflow[]>>('/workflows', {
      params: entityType ? { entityType } : undefined,
    }),

  get: (id: string) =>
    apiClient.get<ApiSuccessResponse<Workflow>>(`/workflows/${id}`),

  create: (data: {
    name: string
    entityType: string
    description?: string
    states?: Array<Omit<WorkflowState, 'id' | 'workflowId'>>
    transitions?: Array<Omit<WorkflowTransition, 'id' | 'workflowId'>>
  }) => apiClient.post<ApiSuccessResponse<Workflow>>('/workflows', data),

  update: (id: string, data: Partial<Workflow>) =>
    apiClient.patch<ApiSuccessResponse<Workflow>>(`/workflows/${id}`, data),

  getDefault: (id: string, entityType: string) =>
    apiClient.get<ApiSuccessResponse<Workflow>>(`/workflows/${id}/default`, {
      params: { entityType },
    }),

  getAvailableTransitions: (id: string, currentStateId: string) =>
    apiClient.get<ApiSuccessResponse<WorkflowState[]>>(
      `/workflows/${id}/transitions`,
      { params: { currentStateId } },
    ),

  validateTransition: (id: string, fromStateId: string, toStateId: string) =>
    apiClient.get<ApiSuccessResponse<{ valid: boolean; reason?: string }>>(
      `/workflows/${id}/validate-transition`,
      { params: { fromStateId, toStateId } },
    ),
}