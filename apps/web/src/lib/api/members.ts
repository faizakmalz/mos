import { apiClient } from './client'
import type { ApiSuccessResponse } from './types'

export interface Member {
  id: string
  workspaceId: string
  profileId: string
  organizationId: string | null
  status: string
  teamIds?: string[]
  roleIds?: string[]
  roles?: Array<{ id: string; name: string; isSystem: boolean }>
  teams?: Array<{ id: string; name: string }>
  profile?: {
    name: string
    avatarUrl: string | null
    email: string
  }
}

export interface MyMemberContext {
  memberId: string | null
  status: string
  permissions: string[]
  roles: Array<{ id: string; name: string; isSystem: boolean }>
}

export interface Role {
  id: string
  workspaceId: string
  name: string
  description: string | null
  permissions: string[]
  isSystem: boolean
}

export interface Team {
  id: string
  workspaceId: string
  name: string
  code: string | null
  organizationId: string | null
  parentId: string | null
  leadMemberId: string | null
  description: string | null
  status: string
}

export interface Organization {
  id: string
  workspaceId: string
  name: string
  type: string
  parentId: string | null
  status: string
}

export interface MemberTeamRef {
  id: string
  name: string
  organizationId: string | null
}

export interface MemberDetail extends Member {
  profile?: {
    name: string
    avatarUrl: string | null
    email: string
  }
  teams: MemberTeamRef[]
  organization: Organization | null
  roles: Role[]
  tasks: Array<{
    id: string
    title: string
    status: string
    priority: string
    projectId: string
    projectName: string | null
    dueDate: string | null
    updatedAt: string
  }>
}

export interface PendingInvitation {
  id: string
  token: string
  email: string
  workspaceId: string
  workspaceName: string
  workspaceSlug: string
  roleId: string | null
  roleName: string | null
  expiresAt: string
  createdAt: string
}

export interface WorkspaceInvitation {
  id: string
  token: string
  email: string
  roleId: string | null
  roleName: string | null
  inviteLink: string
  expiresAt: string
  createdAt: string
}

export const membersApi = {
  me: () => apiClient.get<ApiSuccessResponse<MyMemberContext>>('/members/me'),
  list: () => apiClient.get<ApiSuccessResponse<Member[]>>('/members'),
  get: (id: string) => apiClient.get<ApiSuccessResponse<Member>>(`/members/${id}`),
  invite: (data: { email: string; roleId?: string }) =>
    apiClient.post<ApiSuccessResponse<{ inviteLink: string }>>('/members/invite', data),
  myInvitations: () =>
    apiClient.get<ApiSuccessResponse<PendingInvitation[]>>('/members/my-invitations'),
  listInvitations: () =>
    apiClient.get<ApiSuccessResponse<WorkspaceInvitation[]>>('/members/invitations'),
  update: (id: string, data: { status?: string; organizationId?: string }) =>
    apiClient.patch<ApiSuccessResponse<Member>>(`/members/${id}`, data),
  suspend: (id: string) => apiClient.patch(`/members/${id}/suspend`),
  remove: (id: string) => apiClient.delete(`/members/${id}`),
  acceptInvitation: (token: string) =>
    apiClient.post<ApiSuccessResponse<Member>>('/members/accept-invitation', { token }),
  getRoles: (id: string) =>
    apiClient.get<ApiSuccessResponse<Role[]>>(`/members/${id}/roles`),
  assignRole: (memberId: string, roleId: string) =>
    apiClient.post<ApiSuccessResponse<Member>>(`/members/${memberId}/roles/${roleId}`),
  unassignRole: (memberId: string, roleId: string) =>
    apiClient.delete(`/members/${memberId}/roles/${roleId}`),
}

export const rolesApi = {
  list: () => apiClient.get<ApiSuccessResponse<Role[]>>('/roles'),
  create: (data: { name: string; description?: string; permissions: string[] }) =>
    apiClient.post<ApiSuccessResponse<Role>>('/roles', data),
  update: (id: string, data: { name: string; description?: string; permissions: string[] }) =>
    apiClient.patch<ApiSuccessResponse<Role>>(`/roles/${id}`, data),
  remove: (id: string) => apiClient.delete(`/roles/${id}`),
  // Deprecated: kept for backward compat — use membersApi.assignRole instead
  assignToMember: (memberId: string, roleId: string) =>
    membersApi.assignRole(memberId, roleId),
}

export const teamsApi = {
  list: () => apiClient.get<ApiSuccessResponse<Team[]>>('/teams'),
  get: (id: string) => apiClient.get<ApiSuccessResponse<Team>>(`/teams/${id}`),
  create: (data: { name: string; organizationId?: string; parentId?: string | null; leadMemberId?: string; description?: string }) =>
    apiClient.post<ApiSuccessResponse<Team>>('/teams', data),
  update: (id: string, data: Partial<Team>) =>
    apiClient.patch<ApiSuccessResponse<Team>>(`/teams/${id}`, data),
  archive: (id: string) => apiClient.patch<ApiSuccessResponse<Team>>(`/teams/${id}`),
  addMember: (id: string, memberId: string) =>
    apiClient.post(`/teams/${id}/members`, { memberId }),
  removeMember: (id: string, memberId: string) =>
    apiClient.delete(`/teams/${id}/members/${memberId}`),
  getMembers: (id: string) => apiClient.get<ApiSuccessResponse<Member[]>>(`/teams/${id}/members`),
}

export const organizationsApi = {
  list: () => apiClient.get<ApiSuccessResponse<Organization[]>>('/organizations'),
  tree: () => apiClient.get<ApiSuccessResponse<Organization[]>>('/organizations/tree'),
  create: (data: { name: string; type?: string; parentId?: string }) =>
    apiClient.post<ApiSuccessResponse<Organization>>('/organizations', data),
  update: (id: string, data: Partial<Organization>) =>
    apiClient.patch<ApiSuccessResponse<Organization>>(`/organizations/${id}`, data),
  archive: (id: string) => apiClient.delete<ApiSuccessResponse<Organization>>(`/organizations/${id}`),
}