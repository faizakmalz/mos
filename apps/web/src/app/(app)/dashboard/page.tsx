'use client'
import { useState } from 'react'
import { TrendingUp, FolderKanban, CheckSquare, Users, AlertCircle, Clock, CalendarDays, Target } from 'lucide-react'
import { useWorkspaceMetrics, useWorkspaceActivity, useMyMetrics, useMyTasks, useSchedule, usePeopleOverview } from '@/hooks/use-dashboard'
import { useWorkspaceSummary } from '@/hooks/use-ai'
import { useProjects } from '@/hooks/use-projects'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Spinner } from '@/components/ui/spinner'
import { ErrorState } from '@/components/shared/error-state'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { ScheduleCalendar } from '@/components/schedule/schedule-calendar'
import { RiskPanel } from '@/components/analytics/risk-panel'
import { formatDate } from '@/lib/utils'

function MetricCard({
  icon: Icon, label, value, sub, color = 'text-primary',
}: {
  icon: React.ElementType; label: string; value: string | number; sub?: string; color?: string
}) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="mt-1 text-3xl font-bold">{value}</p>
            {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
          </div>
          <div className={`rounded-full bg-primary/10 p-2 ${color}`}>
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function ActivityFeed() {
  const [limit, setLimit] = useState(10)
  const [filter, setFilter] = useState<string>('all')
  const {
    data,
    isLoading,
    isError: activityError,
    error: activityErr,
    refetch: refetchActivity,
  } = useWorkspaceActivity({ limit })
  const { data: projects } = useProjects()

  const eventLabel: Record<string, string> = {
    'project.created': 'created project',
    'project.updated': 'updated project',
    'project.status_changed': 'changed project status',
    'task.created': 'created task',
    'task.status_changed': 'changed task status',
    'task.completed': 'completed task',
    'task.commented': 'commented on task',
    'task.comment_updated': 'updated comment',
    'task.comment_deleted': 'deleted comment',
    'member.invited': 'invited member',
    'member.joined': 'joined workspace',
    'member.role_assigned': 'assigned role',
    'team.member_added': 'added team member',
    'team.created': 'created team',
    'goal.created': 'created goal',
    'goal.progress_updated': 'updated goal progress',
    'goal.completed': 'completed goal',
    'timeline.created': 'created timeline event',
    'organization.created': 'created organization unit',
  }

  if (isLoading) return <Spinner className="mx-auto" />

  const items = data?.items ?? []
  const hasMore = (data?.total ?? 0) > items.length

  const projectOptions = [
    { value: 'all', label: 'All activity' },
    ...(projects ?? []).map((p) => ({ value: p.id, label: p.name })),
  ]

  const filtered = filter === 'all' ? items : items.filter((a) => a.projectId === filter)

  const grouped = filtered.reduce<Record<string, typeof items>>((acc, a) => {
    const key = a.projectName ?? a.projectId ?? 'Workspace'
    if (!acc[key]) acc[key] = []
    acc[key].push(a)
    return acc
  }, {})
  const groupOrder = Object.keys(grouped).sort((a, b) => (a === 'Workspace' ? 1 : b === 'Workspace' ? -1 : 0))

return (
    <div className="space-y-4">
      <Select value={filter} onValueChange={setFilter} className="w-56" options={projectOptions} placeholder="Filter by project" />
      {activityError ? (
        <ErrorState
          error={activityErr}
          title="Could not load activity"
          onRetry={() => void refetchActivity()}
        />
      ) : (
        <>
          {filtered.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-4">No recent activity</p>
          )}
          {groupOrder.map((group) => (
        <div key={group}>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{group}</p>
          <div className="space-y-3">
            {grouped[group].map((a) => (
              <div key={a.id} className="flex items-start gap-3">
                <div className="mt-1 h-2 w-2 rounded-full bg-primary shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm">
                    <span className="font-medium capitalize">{a.entityType}</span>{' '}
                    {eventLabel[a.event] ?? a.event.replace(/_/g, ' ')}
                  </p>
                  <p className="text-xs text-muted-foreground">{formatDate(a.createdAt)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
{hasMore && (
        <Button variant="outline" size="sm" className="w-full" onClick={() => setLimit(limit + 10)}>
          Load more
        </Button>
      )}
        </>
      )}
    </div>
  )
}

export default function DashboardPage() {
  const {
    data: metrics,
    isLoading: metricsLoading,
    isError: metricsError,
    error: metricsErr,
    refetch: refetchMetrics,
  } = useWorkspaceMetrics()
  const { data: myMetrics } = useMyMetrics()
  const { data: aiSummary, isLoading: aiLoading } = useWorkspaceSummary()

  return (
    <div className="space-y-6">
      {/* Workspace KPIs */}
      <div>
        <h2 className="mb-4 text-sm font-medium text-muted-foreground uppercase tracking-wide">
          Workspace Overview
        </h2>
        {metricsLoading ? (
          <div className="flex items-center justify-center h-32"><Spinner /></div>
        ) : metricsError ? (
          <ErrorState
            error={metricsErr}
            title="Could not load workspace metrics"
            onRetry={() => void refetchMetrics()}
          />
        ) : (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <MetricCard icon={FolderKanban} label="Active Projects" value={metrics?.activeProjects ?? 0} sub={`${metrics?.totalProjects ?? 0} total`} />
            <MetricCard icon={CheckSquare} label="Tasks Completed" value={metrics?.completedTasks ?? 0} sub={`${metrics?.completionRate ?? 0}% completion rate`} color="text-green-500" />
            <MetricCard icon={Users} label="Active Members" value={metrics?.activeMembersCount ?? 0} color="text-blue-500" />
            <MetricCard icon={AlertCircle} label="Overdue Tasks" value={metrics?.overdueTasks ?? 0} color="text-destructive" />
          </div>
        )}
      </div>

      {/* Operational risk — the "what needs attention" answer, above the fold */}
      <RiskPanel />

      {/* My metrics */}
      {myMetrics && (
        <div>
          <h2 className="mb-4 text-sm font-medium text-muted-foreground uppercase tracking-wide">My Work</h2>
          <div className="grid grid-cols-3 gap-4">
            <MetricCard icon={CheckSquare} label="My Tasks" value={myMetrics.assignedTasks} />
            <MetricCard icon={TrendingUp} label="Completed" value={myMetrics.completedTasks} color="text-green-500" />
            <MetricCard icon={Clock} label="Overdue" value={myMetrics.overdueCount} color="text-destructive" />
          </div>
        </div>
      )}

      {/* My task list */}
      <MyTasksList />

      {/* Schedule calendar */}
      <ScheduleCard />

      {/* People progress */}
      <PeopleOverviewCard />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Activity feed */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <ActivityFeed />
          </CardContent>
        </Card>

        {/* AI Summary */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">AI Summary</CardTitle>
            <CardDescription>Weekly organizational insight</CardDescription>
          </CardHeader>
          <CardContent>
            {aiLoading ? (
              <Spinner className="mx-auto" />
            ) : (
              <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">
                {aiSummary?.summary ?? 'No summary available yet.'}
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function ScheduleCard() {
  const { data: schedule, isLoading } = useSchedule()

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle className="text-base flex items-center gap-2">
            <CalendarDays className="h-4 w-4" /> Schedule
          </CardTitle>
          <CardDescription>Tasks, goals, projects and events across your workspace</CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex justify-center py-10"><Spinner /></div>
        ) : (
          <ScheduleCalendar items={schedule ?? []} />
        )}
      </CardContent>
    </Card>
  )
}

function PeopleOverviewCard() {
  const { data, isLoading } = usePeopleOverview()
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Users className="h-4 w-4" /> Teams & Members
        </CardTitle>
        <CardDescription>Progress and achievements across the organization</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex justify-center py-6"><Spinner /></div>
        ) : (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div>
              <p className="text-xs text-muted-foreground">Teams</p>
              <p className="text-2xl font-bold">{data?.summary.teamCount ?? 0}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Members</p>
              <p className="text-2xl font-bold">{data?.summary.memberCount ?? 0}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Goals</p>
              <p className="text-2xl font-bold">{(data?.summary.memberGoalCount ?? 0) + (data?.summary.teamGoalCount ?? 0)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground flex items-center gap-1"><Target className="h-3 w-3" /> Achieved</p>
              <p className="text-2xl font-bold text-green-500">{data?.summary.achievedGoals ?? 0}</p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function MyTasksList() {
  const { data: tasks, isLoading } = useMyTasks()

  if (isLoading) return <div className="flex justify-center py-8"><Spinner /></div>
  if (!tasks || tasks.length === 0) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">My Tasks</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="rounded-lg border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-muted-foreground text-xs uppercase tracking-wide">
              <tr>
                <th className="px-4 py-2.5 text-left">Task</th>
                <th className="px-4 py-2.5 text-left">Project</th>
                <th className="px-4 py-2.5 text-left">Status</th>
                <th className="px-4 py-2.5 text-left">Due</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {tasks.map((t) => {
                const due = t.dueDate ? new Date(t.dueDate) : null
                const overdue = due && due < new Date()
                return (
                  <tr key={t.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-2.5 font-medium">{t.title}</td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground">{t.projectName ?? '—'}</td>
                    <td className="px-4 py-2.5">
                      <Badge variant="secondary" className="text-xs capitalize">{t.status.replace('_', ' ')}</Badge>
                    </td>
                    <td className={`px-4 py-2.5 text-xs ${overdue ? 'text-destructive font-medium' : 'text-muted-foreground'}`}>
                      {t.dueDate ? formatDate(t.dueDate) : '—'}
                      {overdue && ' · overdue'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  )
}
