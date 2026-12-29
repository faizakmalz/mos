import { Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { DashboardEntity } from './entities/dashboard.entity'
import { computeGoalPace } from '../goal/goal.service'

@Injectable()
export class MetricsService {
  constructor(
    @InjectRepository(DashboardEntity)
    private readonly dashboardRepo: Repository<DashboardEntity>,
  ) {}

  async getWorkspaceMetrics(workspaceId: string) {
    const conn = this.dashboardRepo.manager

    const [projectStats] = await conn.query(
      `SELECT
         COUNT(*) AS "totalProjects",
         COUNT(*) FILTER (WHERE status = 'active') AS "activeProjects"
       FROM projects
       WHERE workspace_id = $1 AND deleted_at IS NULL`,
      [workspaceId],
    )

    const [taskStats] = await conn.query(
      `SELECT
         COUNT(*) FILTER (WHERE t.status != 'cancelled') AS "totalTasks",
         COUNT(*) FILTER (
           WHERE t.status = 'done' OR EXISTS (
             SELECT 1 FROM workflow_states ws
             WHERE ws.id = t.workflow_state_id AND ws.is_final = true AND ws.deleted_at IS NULL
           )
         ) AS "completedTasks",
         COUNT(*) FILTER (
           WHERE t.due_date < NOW()
             AND t.status NOT IN ('done', 'cancelled')
             AND NOT EXISTS (
               SELECT 1 FROM workflow_states ws
               WHERE ws.id = t.workflow_state_id AND ws.is_final = true AND ws.deleted_at IS NULL
             )
         ) AS "overdueTasks"
       FROM tasks t
       WHERE t.workspace_id = $1 AND t.deleted_at IS NULL`,
      [workspaceId],
    )

    const [memberStats] = await conn.query(
      `SELECT COUNT(DISTINCT id) AS "activeMembersCount"
       FROM members
       WHERE workspace_id = $1 AND status = 'active' AND deleted_at IS NULL`,
      [workspaceId],
    )

    const goalRows = (await conn.query(
      `SELECT status, target, current, created_at AS "createdAt", due_date AS "dueDate"
       FROM goals
       WHERE workspace_id = $1 AND deleted_at IS NULL AND status != 'cancelled'`,
      [workspaceId],
    )) as Array<{
      status: string
      target: number | null
      current: number
      createdAt: Date | string
      dueDate: Date | string | null
    }>

    let onTrack = 0
    let atRisk = 0
    let behind = 0
    let completedGoals = 0
    let pctSum = 0
    for (const g of goalRows) {
      const pace = computeGoalPace(g)
      pctSum += pace.actualPercent
      if (pace.paceHealth === 'completed') completedGoals++
      else if (pace.paceHealth === 'on_track') onTrack++
      else if (pace.paceHealth === 'at_risk') atRisk++
      else behind++
    }

    const totalTasks = Number(taskStats.totalTasks)
    const completedTasks = Number(taskStats.completedTasks)
    const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0

    return {
      totalProjects: Number(projectStats.totalProjects),
      activeProjects: Number(projectStats.activeProjects),
      totalTasks,
      completedTasks,
      completionRate,
      activeMembersCount: Number(memberStats.activeMembersCount),
      overdueTasks: Number(taskStats.overdueTasks),
      goalsSummary: {
        total: goalRows.length,
        completed: completedGoals,
        onTrack,
        atRisk,
        behind,
        averageProgress: goalRows.length > 0 ? Math.round(pctSum / goalRows.length) : 0,
      },
    }
  }

  async getProjectMetrics(projectId: string, workspaceId: string) {
    const conn = this.dashboardRepo.manager

    const [taskStats] = await conn.query(
      `SELECT
         COUNT(*) FILTER (WHERE t.status != 'cancelled') AS "totalTasks",
         COUNT(*) FILTER (
           WHERE t.status = 'done' OR EXISTS (
             SELECT 1 FROM workflow_states ws
             WHERE ws.id = t.workflow_state_id AND ws.is_final = true AND ws.deleted_at IS NULL
           )
         ) AS "completedTasks",
         COUNT(*) FILTER (
           WHERE t.due_date < NOW()
             AND t.status NOT IN ('done', 'cancelled')
             AND NOT EXISTS (
               SELECT 1 FROM workflow_states ws
               WHERE ws.id = t.workflow_state_id AND ws.is_final = true AND ws.deleted_at IS NULL
             )
         ) AS "overdueCount"
       FROM tasks t
       WHERE t.project_id = $1 AND t.workspace_id = $2 AND t.deleted_at IS NULL`,
      [projectId, workspaceId],
    )

    const [project] = await conn.query(
      `SELECT progress FROM projects WHERE id = $1 AND workspace_id = $2`,
      [projectId, workspaceId],
    )

    const [memberCount] = await conn.query(
      `SELECT COUNT(*) AS "memberCount"
       FROM project_members
       WHERE project_id = $1 AND workspace_id = $2`,
      [projectId, workspaceId],
    )

    return {
      totalTasks: Number(taskStats.totalTasks),
      completedTasks: Number(taskStats.completedTasks),
      progress: project?.progress ?? 0,
      overdueCount: Number(taskStats.overdueCount),
      memberCount: Number(memberCount.memberCount),
    }
  }

  async getTeamMetrics(teamId: string, workspaceId: string) {
    const conn = this.dashboardRepo.manager

    const [projectCount] = await conn.query(
      `SELECT COUNT(*) AS "projectCount"
       FROM projects
       WHERE team_id = $1 AND workspace_id = $2 AND deleted_at IS NULL`,
      [teamId, workspaceId],
    )

    const [taskStats] = await conn.query(
      `SELECT
         COUNT(*) AS "taskCount",
         COUNT(*) FILTER (WHERE t.status = 'done') AS "completedTasks"
       FROM tasks t
       JOIN projects p ON t.project_id = p.id
       WHERE p.team_id = $1 AND t.workspace_id = $2 AND t.deleted_at IS NULL`,
      [teamId, workspaceId],
    )

    const [memberCount] = await conn.query(
      `SELECT COUNT(*) AS "memberCount"
       FROM team_members
       WHERE team_id = $1 AND workspace_id = $2`,
      [teamId, workspaceId],
    )

    const taskCount = Number(taskStats.taskCount)
    const completedTasks = Number(taskStats.completedTasks)
    const completionRate = taskCount > 0 ? Math.round((completedTasks / taskCount) * 100) : 0

    return {
      projectCount: Number(projectCount.projectCount),
      taskCount,
      memberCount: Number(memberCount.memberCount),
      completionRate,
    }
  }

  async getMemberMetrics(memberId: string, workspaceId: string) {
    const conn = this.dashboardRepo.manager

    const [taskStats] = await conn.query(
      `SELECT
         COUNT(*) AS "assignedTasks",
         COUNT(*) FILTER (WHERE status = 'done') AS "completedTasks",
         COUNT(*) FILTER (WHERE due_date < NOW() AND status != 'done') AS "overdueCount"
       FROM tasks
       WHERE assignee_id = $1 AND workspace_id = $2 AND deleted_at IS NULL`,
      [memberId, workspaceId],
    )

    return {
      assignedTasks: Number(taskStats.assignedTasks),
      completedTasks: Number(taskStats.completedTasks),
      overdueCount: Number(taskStats.overdueCount),
    }
  }

  async getMemberTasks(memberId: string, workspaceId: string) {
    const conn = this.dashboardRepo.manager
    const rows = await conn.query(
      `SELECT
         t.id, t.title, t.status, t.priority,
         t.project_id AS "projectId",
         t.start_date AS "startDate", t.due_date AS "dueDate",
         t.created_at AS "createdAt", t.updated_at AS "updatedAt",
         p.name AS "projectName"
       FROM tasks t
       LEFT JOIN projects p ON p.id = t.project_id
       WHERE t.assignee_id = $1 AND t.workspace_id = $2 AND t.deleted_at IS NULL
       ORDER BY t.updated_at DESC`,
      [memberId, workspaceId],
    )
    return rows.map((r: any) => ({
      id: r.id,
      title: r.title,
      status: r.status,
      priority: r.priority,
      projectId: r.projectId,
      projectName: r.projectName ?? null,
      startDate: r.startDate ?? null,
      dueDate: r.dueDate ?? null,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    }))
  }

  async getTeamMemberProgress(teamId: string, workspaceId: string) {
    const conn = this.dashboardRepo.manager

    const [teamExists] = await conn.query(
      `SELECT id FROM teams WHERE id = $1 AND workspace_id = $2 AND deleted_at IS NULL LIMIT 1`,
      [teamId, workspaceId],
    )
    if (!teamExists) {
      throw new NotFoundException('Team not found')
    }

    const members = await conn.query(
      `SELECT
         tm.member_id AS "memberId",
         m.status AS "memberStatus"
       FROM team_members tm
       JOIN members m ON m.id = tm.member_id
       WHERE tm.team_id = $1 AND tm.workspace_id = $2 AND m.deleted_at IS NULL`,
      [teamId, workspaceId],
    )

    const memberIds = members.map((m: { memberId: string }) => m.memberId)

    const rows = await conn.query(
      `SELECT
         t.assignee_id AS "memberId",
         COUNT(*) AS "totalTasks",
         COUNT(*) FILTER (WHERE t.status = 'done') AS "completedTasks",
         COUNT(*) FILTER (WHERE t.status IN ('in_progress', 'todo', 'backlog')) AS "inProgressTasks",
         COUNT(*) FILTER (WHERE t.due_date < NOW() AND t.status != 'done') AS "overdueTasks",
         COALESCE(ROUND(
           COUNT(*) FILTER (WHERE t.status = 'done')::numeric /
           NULLIF(COUNT(*), 0)::numeric * 100
         ), 0) AS "completionRate"
       FROM tasks t
       JOIN projects p ON p.id = t.project_id
       WHERE p.team_id = $1
         AND t.workspace_id = $2
         AND t.deleted_at IS NULL
         AND t.assignee_id = ANY($3::uuid[])
       GROUP BY t.assignee_id`,
      [teamId, workspaceId, memberIds.length ? memberIds : ['00000000-0000-0000-0000-000000000000']],
    )

    type MemberStats = {
      totalTasks: number
      completedTasks: number
      inProgressTasks: number
      overdueTasks: number
      completionRate: number
    }
    const STATS_ZERO: MemberStats = {
      totalTasks: 0,
      completedTasks: 0,
      inProgressTasks: 0,
      overdueTasks: 0,
      completionRate: 0,
    }
    const statsByMember = new Map<string, MemberStats>()
    for (const row of rows) {
      statsByMember.set(row.memberId, {
        totalTasks: Number(row.totalTasks),
        completedTasks: Number(row.completedTasks),
        inProgressTasks: Number(row.inProgressTasks),
        overdueTasks: Number(row.overdueTasks),
        completionRate: Number(row.completionRate),
      })
    }

    const memberProgress: Array<{
      memberId: string
      memberStatus: string
      totalTasks: number
      completedTasks: number
      inProgressTasks: number
      overdueTasks: number
      completionRate: number
    }> = []

    for (const mem of members as Array<{ memberId: string; memberStatus: string }>) {
      const stats: MemberStats = statsByMember.get(mem.memberId) ?? STATS_ZERO
      memberProgress.push({
        memberId: mem.memberId,
        memberStatus: mem.memberStatus,
        totalTasks: stats.totalTasks,
        completedTasks: stats.completedTasks,
        inProgressTasks: stats.inProgressTasks,
        overdueTasks: stats.overdueTasks,
        completionRate: stats.completionRate,
      })
    }

    const [teamTotals] = await conn.query(
      `SELECT
         COUNT(*) AS "teamTotalTasks",
         COUNT(*) FILTER (WHERE t.status = 'done') AS "teamCompletedTasks",
         COUNT(*) FILTER (WHERE t.due_date < NOW() AND t.status != 'done') AS "teamOverdueTasks",
         COALESCE(ROUND(
           COUNT(*) FILTER (WHERE t.status = 'done')::numeric /
           NULLIF(COUNT(*), 0)::numeric * 100
         ), 0) AS "teamCompletionRate"
       FROM tasks t
       JOIN projects p ON p.id = t.project_id
       WHERE p.team_id = $1 AND t.workspace_id = $2 AND t.deleted_at IS NULL`,
      [teamId, workspaceId],
    )

    return {
      teamId,
      memberCount: memberProgress.length,
      summary: {
        totalTasks: Number(teamTotals.teamTotalTasks),
        completedTasks: Number(teamTotals.teamCompletedTasks),
        overdueTasks: Number(teamTotals.teamOverdueTasks),
        completionRate: Number(teamTotals.teamCompletionRate),
      },
      members: memberProgress,
    }
  }

  /**
   * People overview: every team and every active member (including members not
   * in any team) with their task progress and goals. Organization is optional
   * and used only as an optional grouping dimension.
   */
  async getPeopleOverview(workspaceId: string) {
    const conn = this.dashboardRepo.manager

    const teams = await conn.query(
      `SELECT id, name, organization_id AS "organizationId"
       FROM teams WHERE workspace_id = $1 AND status = 'active' AND deleted_at IS NULL
       ORDER BY name`,
      [workspaceId],
    )

    const members = await conn.query(
      `SELECT id, profile_id AS "profileId", organization_id AS "organizationId"
       FROM members WHERE workspace_id = $1 AND status = 'active' AND deleted_at IS NULL
       ORDER BY created_at`,
      [workspaceId],
    )

    const memberIds = members.map((m: { id: string }) => m.id)
    const emptyUuid = ['00000000-0000-0000-0000-000000000000']
    const idList = memberIds.length ? memberIds : emptyUuid

    // Per-member task progress across all projects (regardless of team).
    const memberProgress = await conn.query(
      `SELECT
         t.assignee_id AS "memberId",
         COUNT(*) FILTER (WHERE t.status != 'cancelled') AS "totalTasks",
         COUNT(*) FILTER (WHERE t.status = 'done') AS "completedTasks",
         COUNT(*) FILTER (WHERE t.status IN ('in_progress', 'todo', 'backlog', 'review')) AS "inProgressTasks",
         COUNT(*) FILTER (WHERE t.due_date < NOW() AND t.status NOT IN ('done', 'cancelled')) AS "overdueTasks",
         COALESCE(ROUND(
           COUNT(*) FILTER (WHERE t.status = 'done')::numeric / NULLIF(COUNT(*) FILTER (WHERE t.status != 'cancelled'), 0)::numeric * 100
         ), 0) AS "completionRate"
       FROM tasks t
       WHERE t.workspace_id = $1 AND t.deleted_at IS NULL AND t.assignee_id = ANY($2::uuid[])
       GROUP BY t.assignee_id`,
      [workspaceId, idList],
    )

    // Per-team aggregation (matches project.team_id OR assignee membership in team_members).
    const teamMembersRows = await conn.query(
      `SELECT team_id AS "teamId", member_id AS "memberId"
       FROM team_members
       WHERE workspace_id = $1 AND deleted_at IS NULL`,
      [workspaceId],
    )

    const teamProgress = await conn.query(
      `SELECT
         tm_map."teamId",
         COUNT(DISTINCT t.id) AS "totalTasks",
         COUNT(DISTINCT t.id) FILTER (WHERE t.status = 'done') AS "completedTasks",
         COUNT(DISTINCT t.id) FILTER (WHERE t.status = 'in_progress') AS "inProgressTasks",
         COUNT(DISTINCT t.id) FILTER (WHERE t.status = 'review') AS "reviewTasks",
         COUNT(DISTINCT t.id) FILTER (WHERE t.due_date < NOW() AND t.status NOT IN ('done', 'cancelled')) AS "overdueTasks",
         COALESCE(ROUND(
           COUNT(DISTINCT t.id) FILTER (WHERE t.status = 'done')::numeric / NULLIF(COUNT(DISTINCT t.id), 0)::numeric * 100
         ), 0) AS "completionRate",
         COUNT(DISTINCT t.assignee_id) AS "membersWithTasks"
       FROM (
         SELECT tm.team_id AS "teamId", t.id AS task_id
         FROM tasks t
         JOIN team_members tm ON tm.member_id = t.assignee_id AND tm.workspace_id = $1 AND tm.deleted_at IS NULL
         WHERE t.workspace_id = $1 AND t.deleted_at IS NULL
         UNION
         SELECT p.team_id AS "teamId", t.id AS task_id
         FROM tasks t
         JOIN projects p ON p.id = t.project_id AND p.workspace_id = $1 AND p.deleted_at IS NULL
         WHERE t.workspace_id = $1 AND t.deleted_at IS NULL AND p.team_id IS NOT NULL
       ) tm_map
       JOIN tasks t ON t.id = tm_map.task_id
       GROUP BY tm_map."teamId"`,
      [workspaceId],
    )

    // Member goals.
    const goals = await conn.query(
      `SELECT owner_id AS "ownerId", title, status, due_date AS "dueDate", target, current
       FROM goals WHERE workspace_id = $1 AND owner_type = 'member' AND deleted_at IS NULL
       ORDER BY due_date`,
      [workspaceId],
    )

    // Team goals.
    const teamGoals = await conn.query(
      `SELECT owner_id AS "ownerId", title, status, due_date AS "dueDate", target, current
       FROM goals WHERE workspace_id = $1 AND owner_type = 'team' AND deleted_at IS NULL
       ORDER BY due_date`,
      [workspaceId],
    )

    const progressByMember = new Map<string, Record<string, number>>()
    for (const row of memberProgress) {
      progressByMember.set(row.memberId, {
        totalTasks: Number(row.totalTasks),
        completedTasks: Number(row.completedTasks),
        inProgressTasks: Number(row.inProgressTasks),
        overdueTasks: Number(row.overdueTasks),
        completionRate: Number(row.completionRate),
      })
    }
    const zero = { totalTasks: 0, completedTasks: 0, inProgressTasks: 0, overdueTasks: 0, completionRate: 0 }

    const memberList = members.map((m: { id: string; profileId: string; organizationId: string | null }) => ({
      memberId: m.id,
      profileId: m.profileId,
      organizationId: m.organizationId,
      ...(progressByMember.get(m.id) ?? zero),
      goals: goals
        .filter((g: { ownerId: string }) => g.ownerId === m.id)
        .map((g: any) => ({ title: g.title, status: g.status, dueDate: g.dueDate, target: g.target, current: g.current })),
    }))

    const progressByTeam = new Map<string, Record<string, number>>()
    for (const row of teamProgress) {
      progressByTeam.set(row.teamId, {
        totalTasks: Number(row.totalTasks),
        completedTasks: Number(row.completedTasks),
        inProgressTasks: Number(row.inProgressTasks),
        reviewTasks: Number(row.reviewTasks),
        overdueTasks: Number(row.overdueTasks),
        completionRate: Number(row.completionRate),
        membersWithTasks: Number(row.membersWithTasks),
      })
    }
    const teamZero = {
      totalTasks: 0,
      completedTasks: 0,
      inProgressTasks: 0,
      reviewTasks: 0,
      overdueTasks: 0,
      completionRate: 0,
      membersWithTasks: 0,
    }

    const membersByTeam = new Map<string, string[]>()
    for (const tm of teamMembersRows as Array<{ teamId: string; memberId: string }>) {
      const list = membersByTeam.get(tm.teamId) ?? []
      if (!list.includes(tm.memberId)) list.push(tm.memberId)
      membersByTeam.set(tm.teamId, list)
    }

    const teamList = teams.map((t: { id: string; name: string; organizationId: string | null }) => ({
      teamId: t.id,
      name: t.name,
      organizationId: t.organizationId,
      memberIds: membersByTeam.get(t.id) ?? [],
      ...(progressByTeam.get(t.id) ?? teamZero),
      goals: teamGoals
        .filter((g: { ownerId: string }) => g.ownerId === t.id)
        .map((g: any) => ({ title: g.title, status: g.status, dueDate: g.dueDate, target: g.target, current: g.current })),
    }))

    const memberCount = memberList.length
    const all = memberList.flatMap((m: { goals: unknown[] }) => m.goals)
    const teamGoalTotal = teamList.reduce((sum: number, t: { goals: unknown[] }) => sum + t.goals.length, 0)
    const teamGoalsFlat = teamList.flatMap((t: { goals: Array<{ status: string }> }) => t.goals)

    return {
      summary: {
        teamCount: teamList.length,
        memberCount,
        memberGoalCount: all.length,
        teamGoalCount: teamGoalTotal,
        achievedGoals:
          all.filter((g: { status: string }) => g.status === 'completed').length +
          teamGoalsFlat.filter((g: { status: string }) => g.status === 'completed').length,
      },
      members: memberList,
      teams: teamList,
    }
  }

  /**
   * Unified schedule across all dated entities (tasks, goals, projects,
   * timeline events) for the dashboard calendar.
   */
  async getSchedule(
    workspaceId: string,
    filters: {
      from?: string
      to?: string
      type?: string
      assigneeId?: string
      projectId?: string
    } = {},
  ) {
    const conn = this.dashboardRepo.manager
    const typeClause = filters.type ? filters.type.split(',') : null

    // Each source builds its own SQL and param list so placeholders stay aligned.
    type Cond = [string, string | undefined, string | undefined]
    const cond = (col: string, val?: string, op = '='): Cond => [col, val, op]
    const bound = (col: string, val: string | undefined, op: string): Cond => [col, val, op]

    const makeSource = (
      kind: string,
      alias: string,
      select: string,
      fromClause: string,
      conditions: Cond[],
      filterExprs: Cond[] = [],
      startIdx = 1,
    ) => {
      const params: unknown[] = []
      let idx = startIdx
      const clauses: string[] = [`${alias}.workspace_id = $${idx++}`, `${alias}.deleted_at IS NULL`]
      params.push(workspaceId)
      for (const [col, val, op = '='] of conditions) {
        if (val) {
          clauses.push(`${col} ${op} $${idx++}`)
          params.push(val)
        }
      }
      for (const [col, val, op = '='] of filterExprs) {
        if (val) {
          clauses.push(`${col} ${op} $${idx++}`)
          params.push(val)
        }
      }
      const sql = `SELECT ${select} FROM ${fromClause} WHERE ${clauses.join(' AND ')}`
      return { kind, sql, params, nextIdx: idx }
    }

    const sourceDefs: Array<{
      kind: string
      alias: string
      select: string
      from: string
      conditions: Cond[]
      filters: Cond[]
    }> = [
      {
        kind: 'task',
        alias: 't',
        select: `'task' AS kind, t.id, t.title, t.start_date AS "start", t.due_date AS "end", t.status, t.project_id AS "projectId", t.assignee_id AS "ownerId"`,
        from: 'tasks t',
        conditions: [
          bound('t.start_date', filters.from, '>='),
          bound('t.due_date', filters.to, '<='),
          cond('t.status', 'cancelled', '!='),
        ],
        filters: [
          cond('t.project_id', filters.projectId),
          cond('t.assignee_id', filters.assigneeId),
        ],
      },
      {
        kind: 'goal',
        alias: 'g',
        select: `'goal' AS kind, g.id, g.title, g.due_date AS "start", NULL AS "end", g.status, CASE WHEN g.owner_type = 'project' THEN g.owner_id ELSE NULL END AS "projectId", g.owner_id AS "ownerId"`,
        from: 'goals g',
        conditions: [
          bound('g.due_date', filters.from, '>='),
          bound('g.due_date', filters.to, '<='),
          cond('g.status', 'cancelled', '!='),
        ],
        filters: [
          ...(filters.projectId
            ? [cond('g.owner_type', 'project'), cond('g.owner_id', filters.projectId)]
            : []),
          cond('g.owner_id', filters.assigneeId),
        ],
      },
      {
        kind: 'project',
        alias: 'p',
        select: `'project' AS kind, p.id, p.name AS title, p.start_date AS "start", p.due_date AS "end", p.status, p.id AS "projectId", NULL AS "ownerId"`,
        from: 'projects p',
        conditions: [
          bound('p.start_date', filters.from, '>='),
          bound('p.due_date', filters.to, '<='),
          cond('p.status', 'active'),
        ],
        filters: [cond('p.id', filters.projectId)],
      },
      {
        kind: 'event',
        alias: 'e',
        select: `'event' AS kind, e.id, e.title, e.start_date AS "start", e.end_date AS "end", e.status, e.entity_id AS "projectId", e.owner_member_id AS "ownerId"`,
        from: 'timeline_events e',
        conditions: [
          bound('e.start_date', filters.from, '>='),
          bound('e.start_date', filters.to, '<='),
          cond('e.status', 'cancelled', '!='),
        ],
        filters: [
          cond('e.entity_id', filters.projectId),
          cond('e.owner_member_id', filters.assigneeId),
        ],
      },
    ].filter((s) => !typeClause || typeClause.includes(s.kind))

    const sources: Array<{ kind: string; sql: string; params: unknown[] }> = []
    let nextIdx = 1
    for (const def of sourceDefs) {
      const built = makeSource(
        def.kind,
        def.alias,
        def.select,
        def.from,
        def.conditions,
        def.filters,
        nextIdx,
      )
      sources.push({ kind: built.kind, sql: built.sql, params: built.params })
      nextIdx = built.nextIdx
    }

    if (sources.length === 0) return []

    const sql = sources.map((s) => s.sql).join(' UNION ALL ')
    const params = sources.flatMap((s) => s.params)
    const rows: Array<{
      kind: string
      id: string
      title: string
      start: string | null
      end: string | null
      status: string
      projectId: string | null
      ownerId: string | null
    }> = await conn.query(sql, params)

    return rows.sort((a, b) =>
      new Date(a.start ?? 0).getTime() - new Date(b.start ?? 0).getTime(),
    )
  }
}
