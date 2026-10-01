import { apiClient } from './client'
import type { ApiSuccessResponse } from './types'
import type { MemberRef } from './tasks'

export interface Comment {
  id: string
  workspaceId: string
  taskId: string
  memberId: string | null
  content: string
  author?: MemberRef | null
  createdAt: string
  updatedAt: string
}

export const commentsApi = {
  list: (taskId: string) =>
    apiClient.get<ApiSuccessResponse<Comment[]>>('/comments', { params: { taskId } }),

  create: (data: { taskId: string; content: string }) =>
    apiClient.post<ApiSuccessResponse<Comment>>('/comments', data),

  update: (id: string, data: { content: string }) =>
    apiClient.patch<ApiSuccessResponse<Comment>>(`/comments/${id}`, data),

  remove: (id: string) => apiClient.delete(`/comments/${id}`),
}