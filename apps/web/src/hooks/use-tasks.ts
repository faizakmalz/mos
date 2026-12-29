'use client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { tasksApi, type CreateTaskInput, type Task, type TaskListParams } from '@/lib/api/tasks'

export const taskKeys = {
  all: ['tasks'] as const,
  byProjectPrefix: (projectId: string) => ['tasks', 'project', projectId] as const,
  byProject: (projectId: string, filters?: Record<string, string>) =>
    ['tasks', 'project', projectId, filters ?? {}] as const,
  list: (params?: TaskListParams) => ['tasks', 'list', params] as const,
  detail: (id: string) => ['tasks', id] as const,
  subtasks: (parentId: string) => ['tasks', parentId, 'subtasks'] as const,
}

export function useTasks(projectId: string, filters?: { status?: string; assigneeId?: string; search?: string }) {
  return useQuery({
    queryKey: taskKeys.byProject(projectId, filters),
    queryFn: () => tasksApi.list({ projectId, ...filters }).then((r) => r.data.data),
    enabled: !!projectId,
    refetchInterval: 20_000,
  })
}

export function useAllTasks(params?: TaskListParams) {
  return useQuery({
    queryKey: taskKeys.list(params),
    queryFn: () => tasksApi.list(params).then((r) => r.data.data),
    refetchInterval: 20_000,
  })
}

export function useTask(id: string) {
  return useQuery({
    queryKey: taskKeys.detail(id),
    queryFn: () => tasksApi.get(id).then((r) => r.data.data),
    enabled: !!id,
  })
}

export function useSubtasks(parentId: string) {
  return useQuery({
    queryKey: taskKeys.subtasks(parentId),
    queryFn: () => tasksApi.getSubtasks(parentId).then((r) => r.data.data),
    enabled: !!parentId,
  })
}

export function useCreateTask(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: Omit<CreateTaskInput, 'projectId'>) =>
      tasksApi.create({ projectId, ...data }).then((r) => r.data.data),
    onSuccess: (created) => {
      queryClient.setQueriesData<Task[]>(
        { queryKey: taskKeys.byProjectPrefix(projectId) },
        (old) => (old ? [...old, created] : [created]),
      )
      queryClient.invalidateQueries({ queryKey: taskKeys.byProjectPrefix(projectId) })
      queryClient.invalidateQueries({ queryKey: ['tasks', 'list'] })
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

export function useUpdateTask(id: string, projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: Partial<Task>) => tasksApi.update(id, data).then((r) => r.data.data),
    onMutate: async (data) => {
      const projectFilter = { queryKey: taskKeys.byProjectPrefix(projectId) }
      await queryClient.cancelQueries(projectFilter)
      const snapshots = queryClient.getQueriesData<Task[]>(projectFilter)
      queryClient.setQueriesData<Task[]>(projectFilter, (old) =>
        (old ?? []).map((t) => (t.id === id ? { ...t, ...data } : t)),
      )
      queryClient.setQueryData<Task>(taskKeys.detail(id), (old) => (old ? { ...old, ...data } : old))
      return snapshots
    },
    onError: (_err, _vars, snapshots) => {
      if (snapshots) for (const [key, data] of snapshots) queryClient.setQueryData(key, data)
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: taskKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: taskKeys.byProjectPrefix(projectId) })
      queryClient.invalidateQueries({ queryKey: ['tasks', 'list'] })
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
    },
  })
}

export function useUpdateTaskStatus(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      tasksApi.updateStatus(id, status).then((r) => r.data.data),
    onMutate: async ({ id, status }) => {
      const projectFilter = { queryKey: taskKeys.byProjectPrefix(projectId) }
      await queryClient.cancelQueries(projectFilter)
      const snapshots = queryClient.getQueriesData<Task[]>(projectFilter)
      queryClient.setQueriesData<Task[]>(projectFilter, (old) =>
        (old ?? []).map((t) => (t.id === id ? { ...t, status: status as Task['status'] } : t)),
      )
      return snapshots
    },
    onError: (_err, _vars, snapshots) => {
      if (snapshots) for (const [key, data] of snapshots) queryClient.setQueryData(key, data)
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: taskKeys.byProjectPrefix(projectId) })
      queryClient.invalidateQueries({ queryKey: ['tasks', 'list'] })
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
    },
  })
}

export function useMoveTask(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status, workflowStateId, position }: {
      id: string
      status: string
      workflowStateId?: string
      position?: number
    }) => tasksApi.move(id, { status, workflowStateId, position }).then((r) => r.data.data),
    onMutate: async ({ id, status, workflowStateId, position }) => {
      const projectFilter = { queryKey: taskKeys.byProjectPrefix(projectId) }
      await queryClient.cancelQueries(projectFilter)
      const snapshots = queryClient.getQueriesData<Task[]>(projectFilter)
      queryClient.setQueriesData<Task[]>(projectFilter, (old) => {
        const tasks = old ?? []
        const target = tasks.find((t) => t.id === id)
        if (!target) return tasks
        const without = tasks.filter((t) => t.id !== id)
        const updated = {
          ...target,
          status: status as Task['status'],
          workflowStateId: workflowStateId ?? target.workflowStateId,
          position: position ?? target.position,
        }
        const destTasks = without
          .filter((t) =>
            workflowStateId ? t.workflowStateId === workflowStateId : t.status === status,
          )
          .sort((a, b) => a.position - b.position)
        const insertAt = Math.min(position ?? destTasks.length, destTasks.length)
        destTasks.splice(insertAt, 0, updated)
        const renumbered = destTasks.map((t, idx) => ({ ...t, position: idx }))
        const before = without.filter((t) => !destTasks.includes(t))
        return [...before, ...renumbered]
      })
      return snapshots
    },
    onError: (_err, _vars, snapshots) => {
      if (snapshots) for (const [key, data] of snapshots) queryClient.setQueryData(key, data)
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: taskKeys.byProjectPrefix(projectId) })
      queryClient.invalidateQueries({ queryKey: ['tasks', 'list'] })
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
    },
  })
}

export function useDeleteTask(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => tasksApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: taskKeys.byProjectPrefix(projectId) })
      queryClient.invalidateQueries({ queryKey: ['tasks', 'list'] })
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}
