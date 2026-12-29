'use client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { goalsApi, type Goal, type GoalListParams } from '@/lib/api/goals'

export const goalKeys = {
  all: ['goals'] as const,
  list: (params?: GoalListParams) => ['goals', 'list', params] as const,
  detail: (id: string) => ['goals', id] as const,
}

export function useGoals(params?: GoalListParams) {
  return useQuery({
    queryKey: goalKeys.list(params),
    queryFn: () => goalsApi.list(params).then((r) => r.data.data),
  })
}

export function useGoal(id: string) {
  return useQuery({
    queryKey: goalKeys.detail(id),
    queryFn: () => goalsApi.get(id).then((r) => r.data.data),
    enabled: !!id,
  })
}

export function useCreateGoal() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: {
      title: string
      description?: string
      ownerType: 'organization' | 'team' | 'project' | 'member'
      ownerId: string
      target?: number
      dueDate?: string
      parentGoalId?: string
      metricSource?: import('@/lib/api/goals').GoalMetricSource
    }) => goalsApi.create(data).then((r) => r.data.data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: goalKeys.all }),
  })
}

export function useUpdateGoal(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: Partial<Goal>) => goalsApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: goalKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: goalKeys.all })
    },
  })
}

export function useUpdateGoalProgress(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: { current: number }) =>
      goalsApi.updateProgress(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: goalKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: goalKeys.all })
    },
  })
}

export function useCompleteGoal(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => goalsApi.complete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: goalKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: goalKeys.all })
    },
  })
}

export function useCancelGoal(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => goalsApi.cancel(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: goalKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: goalKeys.all })
    },
  })
}