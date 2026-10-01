'use client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { timelineApi, type TimelineInput, type TimelineListParams } from '@/lib/api/timeline'

export const timelineKeys = {
  all: ['timeline'] as const,
  list: (params?: TimelineListParams) => ['timeline', 'list', params] as const,
  upcoming: (days?: number) => ['timeline', 'upcoming', days] as const,
  detail: (id: string) => ['timeline', id] as const,
}

export function useTimelineEvents(params?: TimelineListParams) {
  return useQuery({
    queryKey: timelineKeys.list(params),
    queryFn: () => timelineApi.list(params).then((r) => r.data.data),
  })
}

export function useUpcomingTimeline(days?: number) {
  return useQuery({
    queryKey: timelineKeys.upcoming(days),
    queryFn: () => timelineApi.getUpcoming(days).then((r) => r.data.data),
  })
}

export function useTimelineEvent(id: string) {
  return useQuery({
    queryKey: timelineKeys.detail(id),
    queryFn: () => timelineApi.get(id).then((r) => r.data.data),
    enabled: !!id,
  })
}

export function useCreateTimelineEvent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: timelineApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: timelineKeys.all })
    },
  })
}

export function useUpdateTimelineEvent(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: Partial<TimelineInput>) => timelineApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: timelineKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: timelineKeys.all })
    },
  })
}

export function useUpdateTimelineStatus(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (status: string) => timelineApi.updateStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: timelineKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: timelineKeys.all })
    },
  })
}

export function useDeleteTimelineEvent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => timelineApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: timelineKeys.all })
    },
  })
}