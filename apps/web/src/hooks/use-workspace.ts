'use client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { workspaceApi, type Workspace } from '@/lib/api/workspace'
import { useWorkspaceStore } from '@/stores/workspace.store'

export const workspaceKeys = {
  all: ['workspaces'] as const,
  detail: (id: string) => ['workspaces', id] as const,
  settings: (id: string) => ['workspaces', id, 'settings'] as const,
  members: (id: string) => ['workspaces', id, 'members'] as const,
  usage: (id: string) => ['workspaces', id, 'usage'] as const,
}

export function useWorkspaces() {
  return useQuery({
    queryKey: workspaceKeys.all,
    queryFn: () => workspaceApi.list().then((r) => r.data.data),
  })
}

export function useWorkspace(id: string) {
  return useQuery({
    queryKey: workspaceKeys.detail(id),
    queryFn: () => workspaceApi.get(id).then((r) => r.data.data),
    enabled: !!id,
  })
}

export function useWorkspaceSettings(id: string) {
  return useQuery({
    queryKey: workspaceKeys.settings(id),
    queryFn: () => workspaceApi.getSettings(id).then((r) => r.data.data),
    enabled: !!id,
  })
}

export function useWorkspaceMembers(id: string) {
  return useQuery({
    queryKey: workspaceKeys.members(id),
    queryFn: () => workspaceApi.getMembers(id).then((r) => r.data.data),
    enabled: !!id,
  })
}

export function useWorkspaceUsage(id: string) {
  return useQuery({
    queryKey: workspaceKeys.usage(id),
    queryFn: () => workspaceApi.getUsage(id).then((r) => r.data.data),
    enabled: !!id,
  })
}

export function useCreateWorkspace() {
  const queryClient = useQueryClient()
  const { setCurrentWorkspace } = useWorkspaceStore()
  const router = useRouter()

  return useMutation({
    mutationFn: (data: { name: string; slug: string; industry?: string }) =>
      workspaceApi.create(data).then((r) => r.data.data),
    onSuccess: (workspace) => {
      queryClient.invalidateQueries({ queryKey: workspaceKeys.all })
      setCurrentWorkspace({
        id: workspace.id,
        name: workspace.name,
        slug: workspace.slug,
        logoUrl: workspace.logoUrl,
        plan: workspace.plan,
        industry: workspace.industry,
      })
      router.push('/home')
    },
  })
}

export function useUpdateWorkspace(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: Partial<Workspace>) =>
      workspaceApi.update(id, data).then((r) => r.data.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workspaceKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: workspaceKeys.all })
    },
  })
}

export function useUpdateWorkspaceSettings(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: Record<string, unknown>) =>
      workspaceApi.updateSettings(id, data).then((r) => r.data.data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: workspaceKeys.settings(id) }),
  })
}
