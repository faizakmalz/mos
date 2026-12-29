'use client'
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useQueryClient } from '@tanstack/react-query'
import {
  FolderKanban,
  CheckSquare,
  Users,
  AlertCircle,
  Target,
  Plus,
  FileText,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  RotateCcw,
} from 'lucide-react'
import {
  useWorkspaceMetrics,
  useWorkspaceActivity,
  usePeopleOverview,
} from '@/hooks/use-dashboard'
import { useRisks } from '@/hooks/use-analytics'
import { useWorkspaceSummary } from '@/hooks/use-ai'
import { useProjects } from '@/hooks/use-projects'
import { useGoals } from '@/hooks/use-goals'
import { useAllTasks } from '@/hooks/use-tasks'
import { useMembers } from '@/hooks/use-members'
import { useMe } from '@/hooks/use-auth'
import { tasksApi, type Task } from '@/lib/api/tasks'
import { workflowsApi } from '@/lib/api/workflows'
import { goalsApi, type GoalPaceHealth } from '@/lib/api/goals'
import { useAuthStore } from '@/stores/auth.store'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Spinner } from '@/components/ui/spinner'
import { ErrorState } from '@/components/shared/error-state'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { Sheet } from '@/components/ui/sheet'
import { Avatar } from '@/components/ui/avatar'
import { RiskPanel } from '@/components/analytics/risk-panel'
import { TaskDetail } from '@/components/tasks/task-detail'
import { cn, formatDate } from '@/lib/utils'

type Tone = 'primary' | 'success' | 'info' | 'destructive'

const TONE_CLASSES: Record<Tone, string> = {
  primary: 'bg-primary/10 text-primary',
  success: 'bg-success-soft text-success',
  info: 'bg-info-soft text-info',
  destructive: 'bg-destructive-soft text-destructive',
}

function MetricCard({
  icon: Icon,
  label,
  value,
  sub,
  tone = 'primary',
}: {
  icon: React.ElementType
  label: string
  value: string | number
  sub?: string
  tone?: Tone
}) {
  return (
    <Card className="shadow-xs">
      <CardContent className="pt-5 pb-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">{label}</p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight tabular-nums">
              {value}
            </p>
            {sub && <p className="mt-1 text-xs text-muted-foreground tabular-nums">{sub}</p>}
          </div>
          <div className={cn('rounded-lg p-2.5 shrink-0', TONE_CLASSES[tone])}>
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function LeadReviewBanner({
  onOpenTask,
}: {
  onOpenTask: (taskId: string, projectId: string) => void
}) {
  const queryClient = useQueryClient()
  const { data: me } = useMe()
  const { data: members } = useMembers()
  const myMemberId = useMemo(
    () => (members ?? []).find((m) => m.profileId === me?.id)?.id ?? '',
    [members, me?.id],
  )
  const { data: reviewTasks } = useAllTasks(
    myMemberId ? { reviewerId: myMemberId, status: 'review' } : undefined,
  )
  const [busyId, setBusyId] = useState<string | null>(null)

  const myReviews = useMemo(() => {
    if (!myMemberId) return []
    return (reviewTasks ?? []).filter(
      (t) => t.reviewerId === myMemberId && t.status === 'review',
    )
  }, [reviewTasks, myMemberId])

  if (myReviews.length === 0) return null

  const top = myReviews[0]
  const decideReview = async (task: Task, targetStatus: 'done' | 'in_progress') => {
    setBusyId(task.id)
    try {
      let workflowStateId: string | undefined
      if (task.workflowId) {
        const res = await workflowsApi.get(task.workflowId).catch(() => null)
        const states = res?.data?.data?.states ?? []
        const dest = states.find(
          (s) => (s.statusCategory ?? s.name.toLowerCase().replace(/\s+/g, '_')) === targetStatus,
        )
        if (dest) workflowStateId = dest.id
      }
      await tasksApi.move(task.id, { status: targetStatus, workflowStateId })
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
      queryClient.invalidateQueries({ queryKey: ['goals'] })
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary/[0.04] px-4 py-3">
      <div className="flex items-center gap-3 min-w-0">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
          <ShieldCheck className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-primary">
            Perlu Persetujuan / Review Saya ({myReviews.length})
          </p>
          <p className="truncate text-sm font-medium text-foreground">
            <button
              type="button"
              onClick={() => onOpenTask(top.id, top.projectId)}
              className="hover:underline text-left"
            >
              {top.title}
            </button>
            {myReviews.length > 1 && (
              <span className="text-xs font-normal text-muted-foreground">
                {' '}
                +{myReviews.length - 1} tugas lainnya
              </span>
            )}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busyId === top.id}
          onClick={() => decideReview(top, 'in_progress')}
          className="h-7 px-2.5 text-xs gap-1"
        >
          <RotateCcw className="h-3 w-3" />
          Revisi
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={busyId === top.id}
          onClick={() => decideReview(top, 'done')}
          className="h-7 px-2.5 text-xs gap-1"
        >
          <CheckCircle2 className="h-3 w-3" />
          Setujui
        </Button>
        <Link
          href="/tasks?pov=team&scope=review"
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline ml-1"
        >
          Buka Antrean <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    </div>
  )
}

function ActiveProjectsProgressCard() {
  const { data: projects, isLoading } = useProjects()

  const activeList = (projects ?? [])
    .filter((p) => p.status !== 'archived' && p.status !== 'cancelled')
    .slice(0, 5)

  return (
    <Card className="shadow-xs">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <FolderKanban className="h-4 w-4 text-primary" />
            Progres Proyek Berjalan
          </span>
          <Link href="/projects" className="text-xs font-medium text-primary hover:underline">
            Semua Proyek
          </Link>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex justify-center py-6">
            <Spinner size="sm" />
          </div>
        ) : activeList.length === 0 ? (
          <p className="text-sm text-muted-foreground py-2">
            Belum ada proyek aktif. Buat proyek baru untuk memantau progresnya di sini.
          </p>
        ) : (
          <div className="space-y-3">
            {activeList.map((p) => {
              const pct = Math.max(0, Math.min(100, Math.round(Number(p.progress) || 0)))
              return (
                <Link
                  key={p.id}
                  href={`/projects/${p.id}`}
                  className="block rounded-lg border bg-background p-3 transition-colors hover:border-primary/50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{p.name}</p>
                      {p.clientName && (
                        <p className="truncate text-xs text-muted-foreground">
                          Klien: {p.clientName}
                        </p>
                      )}
                    </div>
                    <Badge variant="secondary" className="shrink-0 text-[10px] capitalize">
                      {p.status.replace('_', ' ')}
                    </Badge>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">
                      {p.dueDate ? `Tenggat ${formatDate(p.dueDate)}` : 'Tanpa tenggat'}
                    </span>
                    <span className="font-semibold tabular-nums">{pct}%</span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all',
                        pct >= 100
                          ? 'bg-emerald-500'
                          : pct >= 50
                            ? 'bg-primary'
                            : 'bg-amber-500',
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function TeamCapacityCard() {
  const { data: people, isLoading: peopleLoading } = usePeopleOverview()
  const { data: members } = useMembers()

  const memberInfoMap = useMemo(() => {
    const map = new Map<string, { name: string; avatarUrl: string | null }>()
    for (const m of members ?? []) {
      map.set(m.id, {
        name: m.profile?.name ?? m.profileId,
        avatarUrl: m.profile?.avatarUrl ?? null,
      })
    }
    return map
  }, [members])

  const rankedMembers = useMemo(
    () =>
      [...(people?.members ?? [])]
        .sort(
          (a, b) =>
            b.overdueTasks - a.overdueTasks ||
            b.inProgressTasks - a.inProgressTasks ||
            b.totalTasks - a.totalTasks,
        )
        .slice(0, 4),
    [people?.members],
  )

  return (
    <Card className="shadow-xs">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center justify-between">
          <span className="flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" />
            Beban Tim
          </span>
          <Link href="/tasks?pov=manager" className="text-xs font-medium text-primary hover:underline">
            Kelola Tugas Tim
          </Link>
        </CardTitle>
        <CardDescription>
          {people?.summary.memberCount ?? 0} anggota aktif di {people?.summary.teamCount ?? 0} divisi
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {peopleLoading ? (
          <div className="flex justify-center py-6">
            <Spinner size="sm" />
          </div>
        ) : (
          <>
            {(people?.teams ?? []).length > 0 && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {(people?.teams ?? []).slice(0, 4).map((team) => (
                  <Link
                    key={team.teamId}
                    href={`/tasks?pov=manager&teamId=${team.teamId}`}
                    className="rounded-md border bg-muted/20 px-3 py-2 hover:border-primary/40 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold">{team.name}</span>
                      <span className="text-[11px] font-semibold tabular-nums text-primary">
                        {team.completionRate}%
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                      {team.inProgressTasks ?? 0} aktif · {team.overdueTasks} telat
                    </p>
                  </Link>
                ))}
              </div>
            )}

            {rankedMembers.length === 0 ? (
              <p className="text-sm text-muted-foreground py-2">
                Belum ada anggota dengan tugas aktif.
              </p>
            ) : (
              <ul className="divide-y">
                {rankedMembers.map((pm) => {
                  const info = memberInfoMap.get(pm.memberId)
                  return (
                    <li key={pm.memberId}>
                      <Link
                        href={`/tasks?pov=manager&assigneeId=${pm.memberId}`}
                        className="flex items-center justify-between gap-3 py-2 rounded px-1 hover:bg-accent/60 transition-colors"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Avatar src={info?.avatarUrl} name={info?.name} size="xs" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">{info?.name ?? 'Anggota'}</p>
                            <p className="text-[11px] text-muted-foreground tabular-nums">
                              {pm.inProgressTasks} aktif · {pm.completedTasks}/{pm.totalTasks} selesai
                            </p>
                          </div>
                        </div>
                        <Badge
                          variant={pm.overdueTasks > 0 ? 'destructive' : 'secondary'}
                          className="shrink-0 text-[11px] tabular-nums"
                        >
                          {pm.overdueTasks > 0 ? `${pm.overdueTasks} telat` : `${pm.completionRate}%`}
                        </Badge>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}

function ActiveGoalsOverviewCard() {
  const queryClient = useQueryClient()
  const { data: goals, isLoading } = useGoals()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draftVal, setDraftVal] = useState<number>(0)
  const [saving, setSaving] = useState(false)

  const activeGoals = useMemo(
    () => (goals ?? []).filter((g) => g.status !== 'cancelled').slice(0, 5),
    [goals],
  )
  const byId = useMemo(() => new Map((goals ?? []).map((g) => [g.id, g])), [goals])

  const PACE_PILL: Record<GoalPaceHealth, { label: string; className: string }> = {
    completed: {
      label: 'Tercapai',
      className: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
    },
    on_track: {
      label: 'On Track',
      className: 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300',
    },
    at_risk: {
      label: 'Berisiko',
      className: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
    },
    behind: {
      label: 'Tertinggal',
      className: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300',
    },
  }

  const saveProgress = async (goalId: string) => {
    setSaving(true)
    try {
      await goalsApi.updateProgress(goalId, { current: draftVal })
      queryClient.invalidateQueries({ queryKey: ['goals'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      setEditingId(null)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card className="shadow-xs">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <Target className="h-4 w-4 text-primary" />
            Target &amp; Goals Aktif
          </span>
          <Link href="/goals" className="text-xs font-medium text-primary hover:underline">
            Semua Goals
          </Link>
        </CardTitle>
        <CardDescription>
          Terhubung otomatis dengan progres proyek, tugas, termin RAB, dan sub-target
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex justify-center py-6">
            <Spinner size="sm" />
          </div>
        ) : activeGoals.length === 0 ? (
          <div className="flex items-center justify-between gap-3 py-2 text-sm text-muted-foreground">
            <span>Belum ada target aktif.</span>
            <Link href="/goals" className="text-xs font-medium text-primary hover:underline">
              + Buat Goal
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {activeGoals.map((goal) => {
              const pct =
                goal.actualPercent ??
                (goal.target
                  ? Math.min(100, Math.max(0, Math.round((Number(goal.current) / Number(goal.target)) * 100)))
                  : goal.status === 'completed'
                    ? 100
                    : 0)
              const parent = goal.parentGoalId ? byId.get(goal.parentGoalId) : null
              const isManual = !goal.metricSource || goal.metricSource === 'manual'
              const pacePill = goal.paceHealth ? PACE_PILL[goal.paceHealth] : null
              const sourceHref =
                goal.ownerType === 'project'
                  ? `/projects/${goal.ownerId}`
                  : goal.ownerType === 'team'
                    ? `/tasks?pov=manager&teamId=${goal.ownerId}`
                    : goal.ownerType === 'member'
                      ? `/tasks?pov=manager&assigneeId=${goal.ownerId}`
                      : '/goals'

              return (
                <div key={goal.id} className="rounded-lg border bg-background p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-sm font-medium">{goal.title}</p>
                        {pacePill && (
                          <span
                            className={cn(
                              'rounded-full px-1.5 py-0 text-[10px] font-semibold shrink-0',
                              pacePill.className,
                            )}
                          >
                            {pacePill.label}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {goal.sourceSummary ?? goal.ownerType}
                        {parent ? ` → ${parent.title}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-xs font-semibold tabular-nums">{pct}%</span>
                      {isManual && goal.target ? (
                        editingId !== goal.id && (
                          <button
                            type="button"
                            onClick={() => {
                              setDraftVal(Number(goal.current) || 0)
                              setEditingId(goal.id)
                            }}
                            className="rounded border px-1.5 py-0.5 text-[10px] font-medium hover:bg-muted"
                          >
                            Update
                          </button>
                        )
                      ) : (
                        <Link
                          href={sourceHref}
                          className="text-[11px] font-medium text-primary hover:underline"
                        >
                          Sumber →
                        </Link>
                      )}
                    </div>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all',
                        pct >= 100
                          ? 'bg-emerald-500'
                          : goal.paceHealth === 'behind'
                            ? 'bg-rose-500'
                            : goal.paceHealth === 'at_risk'
                              ? 'bg-amber-500'
                              : 'bg-primary',
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  {editingId === goal.id && (
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="number"
                        value={draftVal}
                        onChange={(e) => setDraftVal(Number(e.target.value))}
                        className="h-7 w-24 rounded border border-input bg-background px-2 text-xs"
                      />
                      <span className="text-[11px] text-muted-foreground">/ {goal.target}</span>
                      <Button
                        type="button"
                        size="sm"
                        isLoading={saving}
                        onClick={() => saveProgress(goal.id)}
                        className="h-7 px-2.5 text-xs"
                      >
                        Simpan
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditingId(null)}
                        className="h-7 px-2 text-xs"
                      >
                        Batal
                      </Button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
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
    'project.created': 'membuat proyek',
    'project.updated': 'memperbarui proyek',
    'project.status_changed': 'mengubah status proyek',
    'task.created': 'membuat tugas',
    'task.status_changed': 'mengubah status tugas',
    'task.completed': 'menyelesaikan tugas',
    'task.commented': 'mengomentari tugas',
    'task.comment_updated': 'memperbarui komentar',
    'task.comment_deleted': 'menghapus komentar',
    'member.invited': 'mengundang anggota',
    'member.joined': 'bergabung ke workspace',
    'member.role_assigned': 'menetapkan peran',
    'team.member_added': 'menambahkan anggota divisi',
    'team.created': 'membuat divisi',
    'goal.created': 'membuat target',
    'goal.progress_updated': 'memperbarui progres target',
    'goal.completed': 'menyelesaikan target',
    'timeline.created': 'membuat jadwal baru',
    'organization.created': 'membuat unit organisasi',
    'doc.created': 'membuat dokumen',
    'doc.updated': 'memperbarui dokumen',
    'doc.file_saved': 'menyimpan versi dokumen baru',
  }

  if (isLoading) return <Spinner className="mx-auto" />

  const items = data?.items ?? []
  const hasMore = (data?.total ?? 0) > items.length

  const projectOptions = [
    { value: 'all', label: 'Semua aktivitas' },
    ...(projects ?? []).map((p) => ({ value: p.id, label: p.name })),
  ]

  const filtered = filter === 'all' ? items : items.filter((a) => a.projectId === filter)

  const grouped = filtered.reduce<Record<string, typeof items>>((acc, a) => {
    const key = a.projectName ?? a.projectId ?? 'Workspace'
    if (!acc[key]) acc[key] = []
    acc[key].push(a)
    return acc
  }, {})
  const groupOrder = Object.keys(grouped).sort((a, b) =>
    a === 'Workspace' ? 1 : b === 'Workspace' ? -1 : 0,
  )

  return (
    <div className="space-y-4">
      <Select
        value={filter}
        onValueChange={setFilter}
        className="w-56"
        options={projectOptions}
        placeholder="Filter proyek"
      />
      {activityError ? (
        <ErrorState
          error={activityErr}
          title="Gagal memuat aktivitas"
          onRetry={() => void refetchActivity()}
        />
      ) : (
        <>
          {filtered.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-4">Belum ada aktivitas terbaru.</p>
          )}
          {groupOrder.map((group) => (
            <div key={group}>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {group}
              </p>
              <div className="space-y-3">
                {grouped[group].map((a) => (
                  <div key={a.id} className="flex items-start gap-3">
                    <div className="mt-1.5 h-2 w-2 rounded-full bg-primary shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm">
                        <span className="font-medium capitalize">{a.entityType}</span>{' '}
                        {eventLabel[a.event] ?? a.event.replace(/_/g, ' ')}
                      </p>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {formatDate(a.createdAt)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
          {hasMore && (
            <Button variant="outline" size="sm" className="w-full" onClick={() => setLimit(limit + 10)}>
              Muat lebih banyak
            </Button>
          )}
        </>
      )}
    </div>
  )
}

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user)
  const [openTask, setOpenTask] = useState<{ taskId: string; projectId: string } | null>(null)
  const [taskDirty, setTaskDirty] = useState(false)

  const {
    data: metrics,
    isLoading: metricsLoading,
    isError: metricsError,
    error: metricsErr,
    refetch: refetchMetrics,
  } = useWorkspaceMetrics()
  const { data: risks } = useRisks()
  const { data: aiSummary, isLoading: aiLoading } = useWorkspaceSummary()

  const firstName = user?.name?.split(' ')[0] ?? 'Tim'
  const highRisks = (risks ?? []).filter((r) => r.severity === 'high').length
  const totalRisks = (risks ?? []).length
  const goalsSummary = metrics?.goalsSummary
  const summarySentence =
    totalRisks > 0
      ? `Ada ${highRisks} prioritas tinggi dan ${totalRisks} sinyal risiko yang perlu ditindaklanjuti${goalsSummary && goalsSummary.total > 0 ? ` • Capaian Goals rata-rata ${goalsSummary.averageProgress}%` : ''}.`
      : goalsSummary && goalsSummary.total > 0
        ? `Semua proyek berjalan lancar • ${goalsSummary.onTrack + goalsSummary.completed}/${goalsSummary.total} Goals sesuai target (${goalsSummary.averageProgress}%).`
        : 'Semua proyek berjalan sesuai jadwal tanpa hambatan mendesak.'

  return (
    <div className="space-y-6">
      {/* Zona 1 — Header Kontekstual + Shortcut ke Menu Operasional */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight">Halo, {firstName}</h2>
          <p className="text-sm text-muted-foreground">{summarySentence}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link href="/tasks">
            <Button variant="outline" size="sm" className="gap-1.5 border-primary/40 text-primary hover:bg-primary/5">
              <CheckSquare className="h-4 w-4" />
              Pusat Tugas
            </Button>
          </Link>
          <Link href="/docs">
            <Button variant="outline" size="sm" className="gap-1.5">
              <FileText className="h-4 w-4" />
              Dokumen
            </Button>
          </Link>
          <Link href="/projects">
            <Button size="sm" className="gap-1.5">
              <Plus className="h-4 w-4" />
              Proyek Baru
            </Button>
          </Link>
        </div>
      </div>

      {/* Banner cepat bila ada tugas yang menunggu review/persetujuan user */}
      <LeadReviewBanner
        onOpenTask={(taskId, projectId) => setOpenTask({ taskId, projectId })}
      />

      {/* Zona 2 — 4 KPI Makro */}
      {metricsLoading ? (
        <div className="flex items-center justify-center h-28">
          <Spinner />
        </div>
      ) : metricsError ? (
        <ErrorState
          error={metricsErr}
          title="Gagal memuat ringkasan workspace"
          onRetry={() => void refetchMetrics()}
        />
      ) : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <MetricCard
            icon={FolderKanban}
            label="Proyek Aktif"
            value={metrics?.activeProjects ?? 0}
            sub={`${metrics?.totalProjects ?? 0} total proyek`}
            tone="primary"
          />
          <MetricCard
            icon={Target}
            label="Capaian Goals"
            value={`${metrics?.goalsSummary?.averageProgress ?? 0}%`}
            sub={
              metrics?.goalsSummary?.total
                ? `${metrics.goalsSummary.onTrack + metrics.goalsSummary.completed}/${metrics.goalsSummary.total} target on track`
                : 'Belum ada target aktif'
            }
            tone="info"
          />
          <MetricCard
            icon={CheckSquare}
            label="Tugas Selesai"
            value={metrics?.completedTasks ?? 0}
            sub={`${metrics?.completionRate ?? 0}% dari ${metrics?.totalTasks ?? 0} tugas`}
            tone="success"
          />
          <MetricCard
            icon={AlertCircle}
            label="Tugas Terlambat"
            value={metrics?.overdueTasks ?? 0}
            tone="destructive"
          />
        </div>
      )}

      {/* Zona 3 — Bird's-Eye Eksekutif (Goals & Risiko vs Proyek & Kapasitas Tim) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-6">
          <ActiveGoalsOverviewCard />
          <RiskPanel />
        </div>
        <div className="lg:col-span-5 space-y-6">
          <ActiveProjectsProgressCard />
          <TeamCapacityCard />
        </div>
      </div>

      {/* Zona 4 — Aktivitas Workspace & Ringkasan AI */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2 shadow-xs">
          <CardHeader>
            <CardTitle className="text-base">Aktivitas Terbaru</CardTitle>
            <CardDescription>Jejak perubahan lintas proyek, target, dan dokumen</CardDescription>
          </CardHeader>
          <CardContent>
            <ActivityFeed />
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" /> Ringkasan AI
            </CardTitle>
            <CardDescription>Wawasan mingguan organisasi</CardDescription>
          </CardHeader>
          <CardContent>
            {aiLoading ? (
              <Spinner className="mx-auto" />
            ) : (
              <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">
                {aiSummary?.summary ?? 'Belum ada ringkasan AI tersedia.'}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <Sheet
        open={!!openTask}
        onClose={() => setOpenTask(null)}
        title="Detail Tugas"
        size="lg"
        hasUnsavedChanges={taskDirty}
      >
        {openTask && (
          <TaskDetail
            taskId={openTask.taskId}
            projectId={openTask.projectId}
            returnTo="/dashboard"
            showFullLink
            onClose={() => setOpenTask(null)}
            onDirtyChange={setTaskDirty}
          />
        )}
      </Sheet>
    </div>
  )
}
