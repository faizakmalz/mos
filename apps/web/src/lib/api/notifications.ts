import { apiClient } from './client'
import type { ApiSuccessResponse } from './types'

export interface NotificationItem {
  id: string
  workspaceId: string
  recipientMemberId: string
  actorMemberId: string | null
  type: string
  title: string
  body: string | null
  entityType: string
  entityId: string
  projectId: string | null
  isRead: boolean
  readAt: string | null
  createdAt: string
}

export interface NotificationListResponse {
  items: NotificationItem[]
  unreadCount: number
}

export const notificationsApi = {
  list: (params?: { unreadOnly?: boolean; limit?: number }) =>
    apiClient.get<ApiSuccessResponse<NotificationListResponse>>('/notifications', { params }),

  markRead: (id: string) =>
    apiClient.patch<ApiSuccessResponse<NotificationItem>>(`/notifications/${id}/read`),

  markAllRead: () =>
    apiClient.post<ApiSuccessResponse<{ updated: number }>>('/notifications/read-all'),
}
