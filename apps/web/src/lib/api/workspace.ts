import { apiClient } from './client'
import type { ApiSuccessResponse } from './types'

export interface Workspace {
  id: string
  name: string
  slug: string
  logoUrl: string | null
  description: string | null
  industry: string | null
  timezone: string
  locale: string
  plan: string
  status: string
  createdAt: string
}

export interface WorkspaceMember {
  id: string
  workspaceId: string
  userId: string
  status: string
  role: string
  createdAt: string
}

export interface WorkspaceSettings {
  id: string
  timezone: string
  locale: string
  currency: string
  dateFormat: string
  workingDays: number[]
  businessHoursStart: string
  businessHoursEnd: string
  brandColor: string | null
  enabledModules: string[]
}

export interface WorkspaceUsage {
  plan: string
  planLabel: string
  monthlyPriceIdr: number
  usage: {
    activeMembers: number
    activeProjects: number
  }
  limits: {
    maxMembers: number
    maxActiveProjects: number | null
    storageLimitGb: number
  }
}

export const workspaceApi = {
  create: (data: { name: string; slug: string; industry?: string; timezone?: string; locale?: string }) =>
    apiClient.post<ApiSuccessResponse<Workspace>>('/workspaces', data),

  list: () => apiClient.get<ApiSuccessResponse<Workspace[]>>('/workspaces'),

  get: (id: string) => apiClient.get<ApiSuccessResponse<Workspace>>(`/workspaces/${id}`),

  update: (id: string, data: Partial<Workspace>) =>
    apiClient.patch<ApiSuccessResponse<Workspace>>(`/workspaces/${id}`, data),

  getSettings: (id: string) =>
    apiClient.get<ApiSuccessResponse<WorkspaceSettings>>(`/workspaces/${id}/settings`),

  updateSettings: (id: string, data: Partial<WorkspaceSettings>) =>
    apiClient.patch<ApiSuccessResponse<WorkspaceSettings>>(`/workspaces/${id}/settings`, data),

  getMembers: (id: string) =>
    apiClient.get<ApiSuccessResponse<WorkspaceMember[]>>(`/workspaces/${id}/members`),
  getUsage: (id: string) =>
    apiClient.get<ApiSuccessResponse<WorkspaceUsage>>(`/workspaces/${id}/usage`),
}
