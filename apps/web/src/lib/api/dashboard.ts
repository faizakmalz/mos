import { apiClient } from './client'
import type { ApiSuccessResponse } from './types'

export interface WorkspaceMetrics {
  totalProjects: number
  activeProjects: number
  totalTasks: number
  completedTasks: number
  completionRate: number
  activeMembersCount: number
  overdueTasks: number
  goalsSummary?: {
    total: number
    completed: number
    onTrack: number
    atRisk: number
    behind: number
    averageProgress: number
  }
}

export interface ProjectMetrics {
  totalTasks: number
  completedTasks: number
  progress: number
  overdueCount: number
  memberCount: number
}

export interface TeamMetrics {
  projectCount: number
  taskCount: number
  memberCount: number
  completionRate: number
}

export interface TeamMemberProgress {
  memberId: string
  name?: string
  avatarUrl?: string | null
  assignedTasks: number
  completedTasks: number
  completionRate: number
  overdueCount: number
}

export interface MemberMetrics {
  assignedTasks: number
  completedTasks: number
  overdueCount: number
}

export interface MyTask {
  id: string
  title: string
  status: string
  priority: string
  projectId: string
  projectName: string | null
  startDate: string | null
  dueDate: string | null
  createdAt: string
  updatedAt: string
}

export type ScheduleItemKind = 'task' | 'goal' | 'project' | 'event'

export interface ScheduleItem {
  id: string
  kind: ScheduleItemKind
  title: string
  start: string | null
  end: string | null
  status: string
  projectId: string | null
  ownerId: string | null
}

export interface PeopleMember {
  memberId: string
  profileId: string
  organizationId: string | null
  totalTasks: number
  completedTasks: number
  inProgressTasks: number
  overdueTasks: number
  completionRate: number
  goals: GoalBrief[]
}

export interface PeopleTeam {
  teamId: string
  name: string
  organizationId: string | null
  memberIds?: string[]
  totalTasks: number
  completedTasks: number
  inProgressTasks?: number
  reviewTasks?: number
  overdueTasks: number
  completionRate: number
  membersWithTasks: number
  goals: GoalBrief[]
}

export interface GoalBrief {
  title: string
  status: string
  dueDate: string | null
  target: number | null
  current: number
}

export interface PeopleOverview {
  summary: {
    teamCount: number
    memberCount: number
    memberGoalCount: number
    teamGoalCount: number
    achievedGoals: number
  }
  members: PeopleMember[]
  teams: PeopleTeam[]
}

export interface ScheduleFilters {
  from?: string
  to?: string
  type?: string
  assigneeId?: string
  projectId?: string
}

export interface Activity {
  id: string
  workspaceId: string
  actorId: string | null
  entityType: string
  entityId: string
  event: string
  payload: Record<string, unknown> | null
  createdAt: string
  projectId?: string | null
  projectName?: string | null
}

export const dashboardApi = {
  getWorkspaceMetrics: () =>
    apiClient.get<ApiSuccessResponse<WorkspaceMetrics>>('/dashboards/workspace/metrics'),

  getSchedule: (params?: ScheduleFilters) =>
    apiClient.get<ApiSuccessResponse<ScheduleItem[]>>('/dashboards/schedule', { params }),

  getPeopleOverview: () =>
    apiClient.get<ApiSuccessResponse<PeopleOverview>>('/dashboards/people/overview'),

  getProjectMetrics: (projectId: string) =>
    apiClient.get<ApiSuccessResponse<ProjectMetrics>>(`/dashboards/project/${projectId}/metrics`),

  getTeamMetrics: (teamId: string) =>
    apiClient.get<ApiSuccessResponse<TeamMetrics>>(`/dashboards/team/${teamId}/metrics`),

  getTeamMemberProgress: (teamId: string) =>
    apiClient.get<ApiSuccessResponse<TeamMemberProgress[]>>(`/dashboards/team/${teamId}/progress`),

  getMyMetrics: () =>
    apiClient.get<ApiSuccessResponse<MemberMetrics>>('/dashboards/me/metrics'),

  getMyTasks: () =>
    apiClient.get<ApiSuccessResponse<MyTask[]>>('/dashboards/me/tasks'),

  getWorkspaceActivity: (params?: { page?: number; limit?: number }) =>
    apiClient.get<ApiSuccessResponse<{ items: Activity[]; total: number }>>('/activities/workspace', { params }),

  getEntityActivity: (type: string, id: string, params?: { page?: number; limit?: number }) =>
    apiClient.get<ApiSuccessResponse<{ items: Activity[]; total: number }>>(`/activities/entity/${type}/${id}`, { params }),
}