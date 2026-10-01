import { apiClient } from './client'
import type { ApiSuccessResponse } from './types'

export interface AiConversation {
  id: string
  memberId: string
  title: string | null
  createdAt: string
}

export interface AiMessage {
  id: string
  conversationId: string
  role: 'user' | 'assistant' | 'system'
  content: string
  createdAt: string
}

export interface ChatResult {
  conversation: AiConversation
  userMessage: AiMessage
  assistantMessage: AiMessage
}

export const aiApi = {
  chat: (data: { content: string; conversationId?: string }) =>
    apiClient.post<ApiSuccessResponse<ChatResult>>('/ai/chat', data),

  listConversations: () =>
    apiClient.get<ApiSuccessResponse<AiConversation[]>>('/ai/conversations'),

  getConversationMessages: (conversationId: string) =>
    apiClient.get<ApiSuccessResponse<AiMessage[]>>(`/ai/conversations/${conversationId}/messages`),

  getWorkspaceSummary: () =>
    apiClient.get<ApiSuccessResponse<{ summary: string }>>('/ai/workspace/summary'),

  getProjectInsight: (projectId: string) =>
    apiClient.get<ApiSuccessResponse<{ insight: string }>>(`/ai/project/${projectId}/insight`),
}
