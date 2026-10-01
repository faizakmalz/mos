'use client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { aiApi } from '@/lib/api/ai'

export const aiKeys = {
  conversations: ['ai', 'conversations'] as const,
  summary: ['ai', 'workspace', 'summary'] as const,
  projectInsight: (id: string) => ['ai', 'project', id, 'insight'] as const,
}

export function useAiConversations() {
  return useQuery({
    queryKey: aiKeys.conversations,
    queryFn: () => aiApi.listConversations().then((r) => r.data.data),
  })
}

export function useConversationMessages(conversationId: string | undefined) {
  return useQuery({
    queryKey: [...aiKeys.conversations, conversationId, 'messages'],
    queryFn: () => aiApi.getConversationMessages(conversationId!).then((r) => r.data.data),
    enabled: !!conversationId,
  })
}

export function useWorkspaceSummary() {
  return useQuery({
    queryKey: aiKeys.summary,
    queryFn: () => aiApi.getWorkspaceSummary().then((r) => r.data.data),
    staleTime: 10 * 60 * 1000, // 10 minutes
  })
}

export function useProjectInsight(projectId: string) {
  return useQuery({
    queryKey: aiKeys.projectInsight(projectId),
    queryFn: () => aiApi.getProjectInsight(projectId).then((r) => r.data.data),
    enabled: !!projectId,
    staleTime: 5 * 60 * 1000,
  })
}

export function useSendMessage() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: { content: string; conversationId?: string }) =>
      aiApi.chat(data).then((r) => r.data.data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: aiKeys.conversations }),
  })
}
