'use client'
import { useQuery } from '@tanstack/react-query'
import { dashboardApi } from '@/lib/api/dashboard'

export const dashboardKeys = {
  workspaceMetrics: ['dashboard', 'workspace', 'metrics'] as const,
  projectMetrics: (id: string) => ['dashboard', 'project', id, 'metrics'] as const,
  teamMetrics: (id: string) => ['dashboard', 'team', id, 'metrics'] as const,
  myMetrics: ['dashboard', 'me', 'metrics'] as const,
  activity: ['dashboard', 'activity'] as const,
}

export function useWorkspaceMetrics() {
  return useQuery({
    queryKey: dashboardKeys.workspaceMetrics,
    queryFn: () => dashboardApi.getWorkspaceMetrics().then((r) => r.data.data),
    refetchInterval: 60 * 1000, // refresh every minute
  })
}

export function useProjectMetrics(projectId: string) {
  return useQuery({
    queryKey: dashboardKeys.projectMetrics(projectId),
    queryFn: () => dashboardApi.getProjectMetrics(projectId).then((r) => r.data.data),
    enabled: !!projectId,
  })
}

export function useTeamMetrics(teamId: string) {
  return useQuery({
    queryKey: dashboardKeys.teamMetrics(teamId),
    queryFn: () => dashboardApi.getTeamMetrics(teamId).then((r) => r.data.data),
    enabled: !!teamId,
  })
}

export function useMyMetrics() {
  return useQuery({
    queryKey: dashboardKeys.myMetrics,
    queryFn: () => dashboardApi.getMyMetrics().then((r) => r.data.data),
  })
}

export function useMyTasks() {
  return useQuery({
    queryKey: ['dashboard', 'me', 'tasks'],
    queryFn: () => dashboardApi.getMyTasks().then((r) => r.data.data),
  })
}

export function useWorkspaceActivity(params?: { page?: number; limit?: number }) {
  return useQuery({
    queryKey: [...dashboardKeys.activity, params],
    queryFn: () => dashboardApi.getWorkspaceActivity(params).then((r) => r.data.data),
    refetchInterval: 30 * 1000,
  })
}

export function useEntityActivity(type: string, id: string, params?: { page?: number; limit?: number }) {
  return useQuery({
    queryKey: ['dashboard', 'entity-activity', type, id, params],
    queryFn: () => dashboardApi.getEntityActivity(type, id, params).then((r) => r.data.data),
    enabled: !!id,
  })
}

export function useSchedule(filters?: import('@/lib/api/dashboard').ScheduleFilters) {
  return useQuery({
    queryKey: ['dashboard', 'schedule', filters],
    queryFn: () => dashboardApi.getSchedule(filters).then((r) => r.data.data),
  })
}

export function usePeopleOverview() {
  return useQuery({
    queryKey: ['dashboard', 'people', 'overview'],
    queryFn: () => dashboardApi.getPeopleOverview().then((r) => r.data.data),
  })
}
