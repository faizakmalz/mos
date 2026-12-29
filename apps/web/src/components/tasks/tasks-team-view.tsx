'use client'
import { useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  CalendarDays,
  Columns3,
  ListChecks,
  LayoutPanelLeft,
  Clock,
  FileText,
  CheckCircle2,
  AlertCircle,
  Search,
  ArrowRight,
} from 'lucide-react'
import { useAllTasks } from '@/hooks/use-tasks'
import { useSchedule } from '@/hooks/use-dashboard'
import { useMembers } from '@/hooks/use-members'
import { useMe } from '@/hooks/use-auth'
import { useProjects } from '@/hooks/use-projects'
import { tasksApi, type Task } from '@/lib/api/tasks'
import { workflowsApi } from '@/lib/api/workflows'
import { formatPlainDescriptionPreview } from '@/lib/doc-mentions'
import { ScheduleCalendar } from '@/components/schedule/schedule-calendar'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Avatar } from '@/components/ui/avatar'
import { Spinner } from '@/components/ui/spinner'
import { cn, formatDate } from '@/lib/utils'

type TeamDisplayMode = 'split' | 'list' | 'kanban' | 'calendar'
type TeamScope = 'mine' | 'review' | 'all'
type QuickBucket = 'all' | 'overdue' | 'week' | 'in_progress' | 'review'

const KANBAN_COLS: Array<{ status: Task['status']; label: string; tone: string }> = [
  { status: 'todo', label: 'To Do', tone: 'bg-slate-50/80 dark:bg-slate-900/40' },
  { status: 'in_progress', label: 'In Progress', tone: 'bg-amber-50/60 dark:bg-amber-950/20' },
  { status: 'review', label: 'Review', tone: 'bg-purple-50/60 dark:bg-purple-950/20' },
  { status: 'done', label: 'Done', tone: 'bg-emerald-50/60 dark:bg-emerald-950/20' },
]

const NEXT_STATUS: Partial<Record<Task['status'], { next: Task['status']; label: string }>> = {
  backlog: { next: 'todo', label: 'Ke To Do' },
  todo: { next: 'in_progress', label: 'Mulai' },
  in_progress: { next: 'review', label: 'Review' },
  review: { next: 'done', label: 'Selesai' },
}

interface TasksTeamViewProps {
  initialScope?: TeamScope
  onOpenTask: (taskId: string, projectId: string) => void
}

export function TasksTeamView({ initialScope, onOpenTask }: TasksTeamViewProps) {
  const queryClient = useQueryClient()
  const { data: me } = useMe()
  const { data: members } = useMembers()
  const { data: projects } = useProjects()

  const myMemberId = useMemo(
    () => (members ?? []).find((m) => m.profileId === me?.id)?.id ?? '',
    [members, me?.id],
  )

  const [displayMode, setDisplayMode] = useState<TeamDisplayMode>('split')
  const [scope, setScope] = useState<TeamScope>(initialScope ?? 'mine')
  const [bucket, setBucket] = useState<QuickBucket>('all')
  const [projectFilter, setProjectFilter] = useState('')
  const [search, setSearch] = useState('')
  const [splitExecTab, setSplitExecTab] = useState<'list' | 'kanban'>('list')
  const [movingId, setMovingId] = useState<string | null>(null)

  useEffect(() => {
    if (initialScope) setScope(initialScope)
  }, [initialScope])

  const { data: pendingReviewQueue } = useAllTasks(
    myMemberId ? { reviewerId: myMemberId, status: 'review' } : undefined,
  )
  const pendingReviewCount = useMemo(
    () =>
      myMemberId
        ? (pendingReviewQueue ?? []).filter(
            (t) => t.reviewerId === myMemberId && t.status === 'review',
          ).length
        : 0,
    [pendingReviewQueue, myMemberId],
  )

  const effectiveAssignee = scope === 'mine' && myMemberId ? myMemberId : undefined
  const effectiveReviewer = scope === 'review' && myMemberId ? myMemberId : undefined

  const { data: tasks, isLoading: tasksLoading } = useAllTasks({
    assigneeId: effectiveAssignee,
    reviewerId: effectiveReviewer,
    projectId: projectFilter || undefined,
    search: search.trim() || undefined,
  })

  const { data: schedule, isLoading: scheduleLoading } = useSchedule({
    assigneeId: effectiveAssignee,
    projectId: projectFilter || undefined,
  })

  const stats = useMemo(() => {
    const all = tasks ?? []
    const now = Date.now()
    const in7Days = now + 7 * 24 * 60 * 60 * 1000
    return {
      overdue: all.filter(
        (t) =>
          t.dueDate &&
          new Date(t.dueDate).getTime() < now &&
          t.status !== 'done' &&
          t.status !== 'cancelled',
      ).length,
      dueWeek: all.filter((t) => {
        if (!t.dueDate || t.status === 'done' || t.status === 'cancelled') return false
        const ts = new Date(t.dueDate).getTime()
        return ts >= now && ts <= in7Days
      }).length,
      inProgress: all.filter((t) => t.status === 'in_progress').length,
      review: all.filter((t) => t.status === 'review').length,
    }
  }, [tasks])

  const filteredTasks = useMemo(() => {
    const all = tasks ?? []
    const now = Date.now()
    const in7Days = now + 7 * 24 * 60 * 60 * 1000
    if (bucket === 'overdue') {
      return all.filter(
        (t) =>
          t.dueDate &&
          new Date(t.dueDate).getTime() < now &&
          t.status !== 'done' &&
          t.status !== 'cancelled',
      )
    }
    if (bucket === 'week') {
      return all.filter((t) => {
        if (!t.dueDate || t.status === 'done' || t.status === 'cancelled') return false
        const ts = new Date(t.dueDate).getTime()
        return ts >= now && ts <= in7Days
      })
    }
    if (bucket === 'in_progress') return all.filter((t) => t.status === 'in_progress')
    if (bucket === 'review') return all.filter((t) => t.status === 'review')
    return all
  }, [tasks, bucket])

  const upcomingSchedule = useMemo(
    () =>
      (schedule ?? [])
        .filter((item) => item.end || item.start)
        .filter((item) => item.status !== 'done' && item.status !== 'completed')
        .sort(
          (a, b) =>
            new Date(a.end ?? a.start ?? 0).getTime() -
            new Date(b.end ?? b.start ?? 0).getTime(),
        )
        .slice(0, 6),
    [schedule],
  )

  const moveStatus = async (task: Task, status: string) => {
    setMovingId(task.id)
    try {
      let workflowStateId: string | undefined
      if (task.workflowId) {
        const res = await workflowsApi.get(task.workflowId).catch(() => null)
        const states = res?.data?.data?.states ?? []
        const dest = states.find(
          (s) => (s.statusCategory ?? s.name.toLowerCase().replace(/\s+/g, '_')) === status,
        )
        if (dest) workflowStateId = dest.id
      }
      await tasksApi.move(task.id, { status, workflowStateId })
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      queryClient.invalidateQueries({ queryKey: ['tasks', 'project', task.projectId] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
    } finally {
      setMovingId(null)
    }
  }

  const renderTaskList = () => {
    if (tasksLoading) {
      return (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      )
    }
    if (filteredTasks.length === 0) {
      return (
        <div className="rounded-lg border py-10 text-center text-sm text-muted-foreground">
          Tidak ada tugas pada filter ini. Coba ganti cakupan ke &quot;Semua Tim&quot; atau buat tugas baru.
        </div>
      )
    }
    return (
      <div className="divide-y rounded-lg border bg-card">
        {filteredTasks.map((t) => {
          const isOverdue =
            t.dueDate &&
            new Date(t.dueDate).getTime() < Date.now() &&
            t.status !== 'done' &&
            t.status !== 'cancelled'
          const docCount = t.relatedDocs?.length ?? t.relatedDocIds?.length ?? 0
          const checkTotal = t.checklist?.length ?? 0
          const checkDone = t.checklist?.filter((c) => c.done).length ?? 0
          const nextAction = NEXT_STATUS[t.status]

          return (
            <div
              key={t.id}
              className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-muted/30 transition-colors"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenTask(t.id, t.projectId)}
                    className="truncate text-left text-sm font-medium hover:text-primary hover:underline"
                  >
                    {t.title}
                  </button>
                  <Badge variant="outline" className="text-[10px] shrink-0">
                    {t.project?.name ?? 'Proyek'}
                  </Badge>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                  {t.description && (
                    <span className="truncate max-w-[260px]">
                      {formatPlainDescriptionPreview(t.description)}
                    </span>
                  )}
                  {docCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400">
                      <FileText className="h-3 w-3" /> {docCount} dokumen
                    </span>
                  )}
                  {checkTotal > 0 && (
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="h-3 w-3" /> {checkDone}/{checkTotal}
                    </span>
                  )}
                  {t.dueDate && (
                    <span
                      className={cn(
                        'inline-flex items-center gap-1',
                        isOverdue && 'font-semibold text-destructive',
                      )}
                    >
                      <Clock className="h-3 w-3" />
                      {formatDate(t.dueDate)}
                      {isOverdue && ' (Telat)'}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {t.assignee && (
                  <Avatar
                    src={t.assignee.avatarUrl}
                    name={t.assignee.name ?? undefined}
                    size="xs"
                  />
                )}
                {movingId === t.id && <Spinner size="sm" />}
                <select
                  aria-label={`Status ${t.title}`}
                  value={t.status}
                  disabled={movingId === t.id}
                  onChange={(e) => moveStatus(t, e.target.value)}
                  className="h-7 rounded border border-input bg-background px-2 text-xs"
                >
                  <option value="backlog">Backlog</option>
                  <option value="todo">To Do</option>
                  <option value="in_progress">In Progress</option>
                  <option value="review">Review</option>
                  <option value="done">Done</option>
                </select>
                {nextAction && (
                  <button
                    type="button"
                    disabled={movingId === t.id}
                    onClick={() => moveStatus(t, nextAction.next)}
                    className="hidden sm:inline-flex items-center gap-1 rounded border bg-primary/5 px-2 py-1 text-[11px] font-medium text-primary hover:bg-primary/10"
                  >
                    {nextAction.label} <ArrowRight className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    )
  }

  const renderKanban = () => {
    if (tasksLoading) {
      return (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      )
    }
    return (
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
        {KANBAN_COLS.map((col) => {
          const colTasks = filteredTasks.filter((t) => t.status === col.status)
          return (
            <div key={col.status} className={cn('rounded-lg border p-3 space-y-2.5 min-h-[240px]', col.tone)}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide">{col.label}</span>
                <Badge variant="secondary" className="text-[11px]">
                  {colTasks.length}
                </Badge>
              </div>
              <div className="space-y-2">
                {colTasks.map((t) => {
                  const isOverdue =
                    t.dueDate &&
                    new Date(t.dueDate).getTime() < Date.now() &&
                    t.status !== 'done'
                  const docCount = t.relatedDocs?.length ?? t.relatedDocIds?.length ?? 0
                  const nextAction = NEXT_STATUS[t.status]
                  return (
                    <div
                      key={t.id}
                      className="rounded-md border bg-background p-2.5 shadow-xs space-y-2 hover:border-primary/50 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenTask(t.id, t.projectId)}
                        className="w-full text-left text-xs font-semibold leading-snug hover:text-primary"
                      >
                        {t.title}
                      </button>
                      <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-muted-foreground">
                        <span className="truncate max-w-[130px] rounded bg-muted px-1.5 py-0.5">
                          {t.project?.name ?? 'Proyek'}
                        </span>
                        {t.dueDate && (
                          <span className={cn(isOverdue && 'text-destructive font-semibold')}>
                            {formatDate(t.dueDate)}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                          {docCount > 0 && (
                            <>
                              <FileText className="h-3 w-3 text-blue-600" /> {docCount}
                            </>
                          )}
                        </span>
                        {nextAction && (
                          <button
                            type="button"
                            disabled={movingId === t.id}
                            onClick={() => moveStatus(t, nextAction.next)}
                            className="inline-flex items-center gap-1 rounded bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary hover:bg-primary/20"
                          >
                            {movingId === t.id ? <Spinner size="sm" /> : null}
                            {nextAction.label} <ArrowRight className="h-2.5 w-2.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
                {colTasks.length === 0 && (
                  <p className="py-6 text-center text-[11px] text-muted-foreground">Kosong</p>
                )}
              </div>
            </div>
          )
        })}
      </div>
    )
  }

  const renderCalendarPanel = (compactAgenda = false) => (
    <div className="space-y-4">
      <Card className="shadow-xs">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-primary" /> Kalender &amp; Jadwal Tugas
          </CardTitle>
        </CardHeader>
        <CardContent>
          {scheduleLoading ? (
            <div className="flex justify-center py-8">
              <Spinner size="sm" />
            </div>
          ) : (
            <ScheduleCalendar
              items={schedule ?? []}
              onSelectItem={(item) => {
                if (item.kind === 'task' && item.projectId) {
                  onOpenTask(item.id, item.projectId)
                }
              }}
            />
          )}
        </CardContent>
      </Card>

      {compactAgenda && (
        <Card className="shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary" /> Agenda Tenggat Terdekat
            </CardTitle>
          </CardHeader>
          <CardContent>
            {upcomingSchedule.length === 0 ? (
              <p className="text-xs text-muted-foreground py-2">Tidak ada agenda tenggat terdekat.</p>
            ) : (
              <ul className="divide-y">
                {upcomingSchedule.map((item) => {
                  const targetDate = item.end ?? item.start
                  const overdue = targetDate && new Date(targetDate).getTime() < Date.now()
                  return (
                    <li
                      key={`${item.kind}-${item.id}`}
                      className="flex items-center justify-between gap-2 py-2 text-xs"
                    >
                      {item.kind === 'task' && item.projectId ? (
                        <button
                          type="button"
                          onClick={() => onOpenTask(item.id, item.projectId!)}
                          className="truncate font-medium text-left hover:text-primary hover:underline"
                        >
                          {item.title}
                        </button>
                      ) : (
                        <span className="truncate font-medium">{item.title}</span>
                      )}
                      <Badge variant={overdue ? 'destructive' : 'secondary'} className="shrink-0 text-[10px]">
                        {targetDate ? formatDate(targetDate) : '—'}
                      </Badge>
                    </li>
                  )
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )

  return (
    <div className="space-y-5">
      {/* 1. Sorotan Operasional Harian (Clickable Filter Cards) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          {
            key: 'overdue' as const,
            label: 'Tugas Terlambat',
            value: stats.overdue,
            tone: stats.overdue > 0 ? 'text-destructive border-destructive/40 bg-destructive/5' : '',
            icon: AlertCircle,
          },
          {
            key: 'week' as const,
            label: 'Jatuh Tempo 7 Hari',
            value: stats.dueWeek,
            tone: 'text-amber-700 dark:text-amber-300',
            icon: Clock,
          },
          {
            key: 'in_progress' as const,
            label: 'Sedang Dikerjakan',
            value: stats.inProgress,
            tone: 'text-primary',
            icon: Columns3,
          },
          {
            key: 'review' as const,
            label: 'Menunggu Review',
            value: stats.review,
            tone: 'text-purple-700 dark:text-purple-300',
            icon: CheckCircle2,
          },
        ].map((card) => {
          const Icon = card.icon
          const active = bucket === card.key
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setBucket((b) => (b === card.key ? 'all' : card.key))}
              className={cn(
                'rounded-lg border bg-card p-3.5 text-left transition-all',
                active ? 'ring-2 ring-primary border-primary' : 'hover:border-primary/40',
                card.tone,
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">{card.label}</span>
                <Icon className="h-4 w-4 opacity-80" />
              </div>
              <p className="mt-1.5 text-2xl font-bold tabular-nums">{card.value}</p>
            </button>
          )
        })}
      </div>

      {/* Toolbar: Scope + View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border p-0.5 text-xs">
            {[
              { id: 'mine' as const, label: 'Tugas Saya', count: 0 },
              { id: 'review' as const, label: 'Review Saya', count: pendingReviewCount },
              { id: 'all' as const, label: 'Semua Tim', count: 0 },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setScope(s.id)}
                className={cn(
                  'inline-flex items-center gap-1 rounded px-2.5 py-1 font-medium transition-colors',
                  scope === s.id
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <span>{s.label}</span>
                {s.count > 0 && (
                  <span
                    className={cn(
                      'rounded-full px-1.5 py-0 text-[10px] font-bold',
                      scope === s.id
                        ? 'bg-primary-foreground/20 text-primary-foreground'
                        : 'bg-primary/15 text-primary',
                    )}
                  >
                    {s.count}
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari tugas..."
              className="h-9 w-44 pl-8 text-xs"
            />
          </div>

          <Select
            value={projectFilter}
            onValueChange={setProjectFilter}
            placeholder="Semua Proyek"
            className="w-40"
            options={[
              { value: '', label: 'Semua Proyek' },
              ...(projects ?? []).map((p) => ({ value: p.id, label: p.name })),
            ]}
          />
        </div>

        <div className="inline-flex rounded-md border bg-muted/30 p-0.5 text-xs">
          {[
            { id: 'split' as const, label: 'Ringkas', icon: LayoutPanelLeft },
            { id: 'list' as const, label: 'List', icon: ListChecks },
            { id: 'kanban' as const, label: 'Kanban', icon: Columns3 },
            { id: 'calendar' as const, label: 'Kalender', icon: CalendarDays },
          ].map((m) => {
            const Icon = m.icon
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setDisplayMode(m.id)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 font-medium transition-colors',
                  displayMode === m.id
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{m.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* 3. Main Area */}
      {displayMode === 'split' && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <div className="xl:col-span-7 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Eksekusi Tugas ({filteredTasks.length})
              </span>
              <div className="inline-flex rounded border p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setSplitExecTab('list')}
                  className={cn(
                    'rounded px-2 py-0.5 font-medium',
                    splitExecTab === 'list' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground',
                  )}
                >
                  List
                </button>
                <button
                  type="button"
                  onClick={() => setSplitExecTab('kanban')}
                  className={cn(
                    'rounded px-2 py-0.5 font-medium',
                    splitExecTab === 'kanban' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground',
                  )}
                >
                  Kanban
                </button>
              </div>
            </div>
            {splitExecTab === 'list' ? renderTaskList() : renderKanban()}
          </div>

          <div className="xl:col-span-5">{renderCalendarPanel(true)}</div>
        </div>
      )}

      {displayMode === 'list' && renderTaskList()}
      {displayMode === 'kanban' && renderKanban()}
      {displayMode === 'calendar' && renderCalendarPanel(false)}
    </div>
  )
}
