import { apiClient } from './client'
import type { ApiSuccessResponse } from './types'

export type WorkflowNotifyTarget =
  | 'none'
  | 'project_owner'
  | 'team_lead'
  | 'reviewer'
  | 'assignee'
  | 'member'
  | 'role'

export type WorkflowAutoReviewer = 'none' | 'team_lead' | 'project_owner'

export interface WorkflowState {
  id: string
  workspaceId: string
  workflowId: string
  name: string
  color: string | null
  statusCategory?: string | null
  notifyTargetType?: WorkflowNotifyTarget | null
  notifyMemberId?: string | null
  notifyRoleId?: string | null
  autoAssignReviewer?: WorkflowAutoReviewer | null
  position: number
  isInitial: boolean
  isFinal: boolean
}

export interface WorkflowTransition {
  id: string
  workflowId: string
  fromStateId: string
  toStateId: string
  name: string | null
  requiredRole: string | null
}

/**
 * Mirrors `WorkflowEntity`. The previous interface declared `description`,
 * `status` and `workspaceId`-bearing nested states, none of which exist on the
 * entity — sending them was rejected by `forbidNonWhitelisted`.
 */
export interface Workflow {
  id: string
  workspaceId: string
  entityType: 'project' | 'task' | 'goal'
  name: string
  isDefault: boolean
  states: WorkflowState[]
  createdAt: string
  updatedAt: string
}

export interface WorkflowStateInput {
  name: string
  color?: string
  statusCategory?: string
  notifyTargetType?: WorkflowNotifyTarget
  notifyMemberId?: string | null
  notifyRoleId?: string | null
  autoAssignReviewer?: WorkflowAutoReviewer
  position: number
  isInitial?: boolean
  isFinal?: boolean
}

/** Transitions reference their endpoints by state *name* on create. */
export interface WorkflowTransitionInput {
  fromState: string
  toState: string
  name?: string
  requiredRole?: string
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
    entityType: Workflow['entityType']
    states?: WorkflowStateInput[]
    transitions?: WorkflowTransitionInput[]
  }) => apiClient.post<ApiSuccessResponse<Workflow>>('/workflows', data),

  addState: (
    id: string,
    data: Partial<WorkflowStateInput> & { name: string },
  ) =>
    apiClient.post<ApiSuccessResponse<WorkflowState>>(`/workflows/${id}/states`, data),

  updateState: (
    id: string,
    stateId: string,
    data: Partial<WorkflowStateInput>,
  ) =>
    apiClient.patch<ApiSuccessResponse<WorkflowState>>(
      `/workflows/${id}/states/${stateId}`,
      data,
    ),

  addTransition: (
    id: string,
    data: { fromStateId: string; toStateId: string; name?: string; requiredRole?: string },
  ) =>
    apiClient.post<ApiSuccessResponse<WorkflowTransition>>(
      `/workflows/${id}/transitions`,
      data,
    ),

  removeState: (id: string, stateId: string) =>
    apiClient.delete(`/workflows/${id}/states/${stateId}`),

  remove: (id: string) => apiClient.delete(`/workflows/${id}`),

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