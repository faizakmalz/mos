import { apiClient } from './client'
import type { ApiSuccessResponse } from './types'
import type { DocLinkSummary } from './docs'

export interface Project {
  id: string
  workspaceId: string
  name: string
  code: string | null
  description: string | null
  teamId: string | null
  workflowId: string | null
  ownerMemberId: string | null
  clientName: string | null
  clientContact: string | null
  budgetAmount: string | null
  billedAmount: string | null
  status: 'draft' | 'planned' | 'active' | 'on_hold' | 'completed' | 'archived' | 'cancelled'
  priority: 'low' | 'medium' | 'high' | 'critical'
  startDate: string | null
  dueDate: string | null
  progress: number
  relatedDocIds?: string[]
  relatedDocs?: DocLinkSummary[]
  createdAt: string
  updatedAt: string
}

export type UpdateProjectPayload = Partial<
  Omit<Project, 'budgetAmount' | 'billedAmount'>
> & {
  budgetAmount?: number | string | null
  billedAmount?: number | string | null
}

export interface ProjectMember {
  id: string
  projectId: string
  memberId: string
  role: string
}

export const projectsApi = {
  list: (params?: { status?: string; teamId?: string; search?: string }) =>
    apiClient.get<ApiSuccessResponse<Project[]>>('/projects', { params }),

  get: (id: string) => apiClient.get<ApiSuccessResponse<Project>>(`/projects/${id}`),

  create: (data: {
    name: string
    code?: string
    description?: string
    clientName?: string
    clientContact?: string
    budgetAmount?: number
    billedAmount?: number
    teamId?: string
    workflowId?: string
    ownerMemberId?: string
    status?: 'draft' | 'planned' | 'active'
    priority?: string
    startDate?: string
    dueDate?: string
    relatedDocIds?: string[]
  }) => apiClient.post<ApiSuccessResponse<Project>>('/projects', data),

  update: (id: string, data: UpdateProjectPayload) =>
    apiClient.patch<ApiSuccessResponse<Project>>(`/projects/${id}`, data),

  updateStatus: (id: string, status: string) =>
    apiClient.patch<ApiSuccessResponse<Project>>(`/projects/${id}/status`, { status }),

  archive: (id: string) =>
    apiClient.patch<ApiSuccessResponse<Project>>(`/projects/${id}/archive`),

  delete: (id: string) => apiClient.delete(`/projects/${id}`),

  getMembers: (id: string) =>
    apiClient.get<ApiSuccessResponse<ProjectMember[]>>(`/projects/${id}/members`),

  addMember: (id: string, data: { memberId: string; role?: string }) =>
    apiClient.post<ApiSuccessResponse<ProjectMember>>(`/projects/${id}/members`, data),

  removeMember: (id: string, memberId: string) =>
    apiClient.delete(`/projects/${id}/members/${memberId}`),
}