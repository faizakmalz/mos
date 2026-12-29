'use client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { membersApi, teamsApi, organizationsApi, rolesApi } from '@/lib/api/members'

export const memberKeys = {
  all: ['members'] as const,
  me: ['members', 'me'] as const,
  detail: (id: string) => ['members', id] as const,
  memberRoles: (id: string) => ['members', id, 'roles'] as const,
  teams: ['teams'] as const,
  teamDetail: (id: string) => ['teams', id] as const,
  teamMembers: (id: string) => ['teams', id, 'members'] as const,
  orgs: ['organizations'] as const,
  orgTree: ['organizations', 'tree'] as const,
  roles: ['roles'] as const,
}

export function useMyContext() {
  return useQuery({
    queryKey: memberKeys.me,
    queryFn: () => membersApi.me().then((r) => r.data.data),
    staleTime: 30_000,
  })
}

export function useMyPermissions() {
  const { data, isLoading } = useMyContext()
  const perms = data?.permissions ?? []
  const roles = data?.roles ?? []
  const hasPermission = (p: string) => perms.includes(p)
  const hasAnyPermission = (required?: string[]) =>
    !required || required.length === 0 || required.some((p) => perms.includes(p))
  return {
    memberId: data?.memberId ?? null,
    permissions: perms,
    roles,
    hasPermission,
    hasAnyPermission,
    isLoading,
  }
}

export function useMembers() {
  return useQuery({ queryKey: memberKeys.all, queryFn: () => membersApi.list().then((r) => r.data.data) })
}

export function useMember(id: string) {
  return useQuery({
    queryKey: memberKeys.detail(id),
    queryFn: () => membersApi.get(id).then((r) => r.data.data),
    enabled: !!id,
  })
}

export function useMemberDetail(id: string) {
  return useQuery({
    queryKey: [...memberKeys.detail(id), 'detail'],
    queryFn: () => membersApi.get(id).then((r) => r.data.data as any),
    enabled: !!id,
  })
}

export function useMemberRoles(id: string) {
  return useQuery({
    queryKey: memberKeys.memberRoles(id),
    queryFn: () => membersApi.getRoles(id).then((r) => r.data.data),
    enabled: !!id,
  })
}

export function useMyInvitations() {
  return useQuery({
    queryKey: ['members', 'my-invitations'] as const,
    queryFn: () => membersApi.myInvitations().then((r) => r.data.data),
  })
}

export function useWorkspaceInvitations(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['members', 'invitations'] as const,
    queryFn: () => membersApi.listInvitations().then((r) => r.data.data),
    enabled: options?.enabled ?? true,
  })
}

export function useInviteMember() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: { email: string; roleId?: string }) =>
      membersApi.invite(data).then((r) => r.data.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: memberKeys.all })
      queryClient.invalidateQueries({ queryKey: ['members', 'invitations'] })
    },
  })
}

export function useAssignRole() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ memberId, roleId }: { memberId: string; roleId: string }) =>
      membersApi.assignRole(memberId, roleId),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: memberKeys.memberRoles(vars.memberId) })
      queryClient.invalidateQueries({ queryKey: memberKeys.all })
      queryClient.invalidateQueries({ queryKey: memberKeys.me })
    },
  })
}

export function useUnassignRole() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ memberId, roleId }: { memberId: string; roleId: string }) =>
      membersApi.unassignRole(memberId, roleId),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: memberKeys.memberRoles(vars.memberId) })
      queryClient.invalidateQueries({ queryKey: memberKeys.all })
      queryClient.invalidateQueries({ queryKey: memberKeys.me })
    },
  })
}

export function useTeams() {
  return useQuery({ queryKey: memberKeys.teams, queryFn: () => teamsApi.list().then((r) => r.data.data) })
}

export function useTeam(id: string) {
  return useQuery({
    queryKey: memberKeys.teamDetail(id),
    queryFn: () => teamsApi.get(id).then((r) => r.data.data),
    enabled: !!id,
  })
}

export function useTeamMembers(id: string) {
  return useQuery({
    queryKey: memberKeys.teamMembers(id),
    queryFn: () => teamsApi.getMembers(id).then((r) => r.data.data),
    enabled: !!id,
  })
}

export function useCreateTeam() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: {
      name: string
      organizationId?: string
      parentId?: string | null
      leadMemberId?: string
      description?: string
    }) => teamsApi.create(data).then((r) => r.data.data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: memberKeys.teams }),
  })
}

export function useArchiveTeam() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => teamsApi.archive(id).then((r) => r.data.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: memberKeys.teams })
    },
  })
}

export function useUpdateTeam(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: {
      name?: string
      description?: string
      organizationId?: string
      parentId?: string | null
      leadMemberId?: string
    }) => teamsApi.update(id, data).then((r) => r.data.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: memberKeys.teamDetail(id) })
      queryClient.invalidateQueries({ queryKey: memberKeys.teams })
    },
  })
}

export function useAddTeamMember() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ teamId, memberId }: { teamId: string; memberId: string }) =>
      teamsApi.addMember(teamId, memberId).then((r) => r.data.data),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: memberKeys.teamMembers(vars.teamId) })
      queryClient.invalidateQueries({ queryKey: memberKeys.teams })
    },
  })
}

export function useRemoveTeamMember() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ teamId, memberId }: { teamId: string; memberId: string }) =>
      teamsApi.removeMember(teamId, memberId).then((r) => r.data.data),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: memberKeys.teamMembers(vars.teamId) })
      queryClient.invalidateQueries({ queryKey: memberKeys.teams })
    },
  })
}

export function useUpdateMember() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: { status?: string; organizationId?: string } }) =>
      membersApi.update(id, data).then((r) => r.data.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: memberKeys.all })
    },
  })
}

export function useSuspendMember() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => membersApi.suspend(id).then((r) => r.data.data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: memberKeys.all }),
  })
}

export function useRemoveMember() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => membersApi.remove(id).then((r) => r.data.data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: memberKeys.all }),
  })
}

export function useOrganizations() {
  return useQuery({ queryKey: memberKeys.orgs, queryFn: () => organizationsApi.list().then((r) => r.data.data) })
}

export function useOrganizationTree() {
  return useQuery({ queryKey: memberKeys.orgTree, queryFn: () => organizationsApi.tree().then((r) => r.data.data) })
}

export function useCreateOrganization() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: { name: string; type?: string; parentId?: string }) =>
      organizationsApi.create(data).then((r) => r.data.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: memberKeys.orgs })
      queryClient.invalidateQueries({ queryKey: memberKeys.orgTree })
    },
  })
}

export function useRoles() {
  return useQuery({ queryKey: memberKeys.roles, queryFn: () => rolesApi.list().then((r) => r.data.data) })
}

export function useCreateRole() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: { name: string; description?: string; permissions: string[] }) =>
      rolesApi.create(data).then((r) => r.data.data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: memberKeys.roles }),
  })
}

export function useUpdateRole(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: { name: string; description?: string; permissions: string[] }) =>
      rolesApi.update(id, data).then((r) => r.data.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: memberKeys.roles })
    },
  })
}

export function useDeleteRole() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => rolesApi.remove(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: memberKeys.roles }),
  })
}