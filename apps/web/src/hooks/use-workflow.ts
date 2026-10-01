'use client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { workflowsApi, type Workflow } from '@/lib/api/workflows'

export const workflowKeys = {
  all: ['workflows'] as const,
  list: (entityType?: string) => ['workflows', 'list', entityType] as const,
  detail: (id: string) => ['workflows', id] as const,
  default: (entityType: string) => ['workflows', 'default', entityType] as const,
  transitions: (id: string, stateId: string) =>
    ['workflows', id, 'transitions', stateId] as const,
}

export function useWorkflows(entityType?: string) {
  return useQuery({
    queryKey: workflowKeys.list(entityType),
    queryFn: () => workflowsApi.list(entityType).then((r) => r.data.data),
  })
}

export function useWorkflow(id: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: workflowKeys.detail(id),
    queryFn: () => workflowsApi.get(id).then((r) => r.data.data),
    enabled: (options?.enabled ?? true) && !!id,
  })
}

export function useDefaultWorkflow(id: string, entityType: string) {
  return useQuery({
    queryKey: workflowKeys.default(entityType),
    queryFn: () => workflowsApi.getDefault(id, entityType).then((r) => r.data.data),
    enabled: !!id && !!entityType,
  })
}

export function useAvailableTransitions(workflowId: string, currentStateId: string) {
  return useQuery({
    queryKey: workflowKeys.transitions(workflowId, currentStateId),
    queryFn: () =>
      workflowsApi.getAvailableTransitions(workflowId, currentStateId).then((r) => r.data.data),
    enabled: !!workflowId && !!currentStateId,
  })
}

export function useCreateWorkflow() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: workflowsApi.create,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: workflowKeys.all }),
  })
}

export function useUpdateWorkflow(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: Partial<Workflow>) => workflowsApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workflowKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: workflowKeys.all })
    },
  })
}