import { apiClient } from './client'
import type { ApiSuccessResponse } from './types'

export interface TimelineEvent {
  id: string
  workspaceId: string
  createdById: string | null
  ownerMemberId: string | null
  entityType: string | null
  entityId: string | null
  eventType: string
  title: string
  description: string | null
  status: 'scheduled' | 'in_progress' | 'completed' | 'cancelled' | 'delayed'
  startDate: string
  endDate: string | null
  color: string | null
  metadata: Record<string, unknown> | null
  createdAt: string
  updatedAt: string
}

export interface TimelineListParams {
  entityType?: string
  entityId?: string
  eventType?: string
  status?: string
  fromDate?: string
  toDate?: string
  ownerMemberId?: string
}

export interface TimelineInput {
  title: string
  eventType: string
  description?: string
  status?: string
  entityType?: string
  entityId?: string
  ownerMemberId?: string
  startDate: string
  endDate?: string
  color?: string
  metadata?: Record<string, unknown>
}

export const timelineApi = {
  list: (params?: TimelineListParams) =>
    apiClient.get<ApiSuccessResponse<TimelineEvent[]>>('/timeline', { params }),

  getUpcoming: (days?: number) =>
    apiClient.get<ApiSuccessResponse<TimelineEvent[]>>('/timeline/upcoming', {
      params: days ? { days } : undefined,
    }),

  get: (id: string) => apiClient.get<ApiSuccessResponse<TimelineEvent>>(`/timeline/${id}`),

  create: (data: TimelineInput) =>
    apiClient.post<ApiSuccessResponse<TimelineEvent>>('/timeline', data),

  update: (id: string, data: Partial<TimelineInput>) =>
    apiClient.patch<ApiSuccessResponse<TimelineEvent>>(`/timeline/${id}`, data),

  updateStatus: (id: string, status: string) =>
    apiClient.patch<ApiSuccessResponse<TimelineEvent>>(`/timeline/${id}/status`, { status }),

  remove: (id: string) => apiClient.delete(`/timeline/${id}`),
}