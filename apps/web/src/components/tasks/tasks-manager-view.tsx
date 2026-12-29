'use client'
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useQueryClient } from '@tanstack/react-query'
import {
  Users,
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  Search,
  Eye,
  FolderKanban,
} from 'lucide-react'
import { useAllTasks } from '@/hooks/use-tasks'
import { usePeopleOverview } from '@/hooks/use-dashboard'
import { useMembers } from '@/hooks/use-members'
import { useProjects } from '@/hooks/use-projects'
import { tasksApi, type Task } from '@/lib/api/tasks'
import { formatPlainDescriptionPreview } from '@/lib/doc-mentions'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Avatar } from '@/components/ui/avatar'
import { Spinner } from '@/components/ui/spinner'
import { cn, formatDate } from '@/lib/utils'

const statusOptions = [
  { value: 'backlog', label: 'Backlog' },
  { value: 'todo', label: 'To Do' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'review', label: 'Review' },
  { value: 'done', label: 'Done' },
  { value: 'cancelled', label: 'Cancelled' },
]

const priorityOptions = [
  { value: 'low', label: 'Rendah' },
  { value: 'medium', label: 'Sedang' },
  { value: 'high', label: 'Tinggi' },
  { value: 'critical', label: 'Kritis' },
]

interface TasksManagerViewProps {
  initialTeamId?: string
  initialAssigneeId?: string
  onOpenTask: (taskId: string, projectId: string) => void
}

export function TasksManagerView({
  initialTeamId,
  initialAssigneeId,
  onOpenTask,
}: TasksManagerViewProps) {
  const queryClient = useQueryClient()
  const [selectedTeamId, setSelectedTeamId] = useState<string>(initialTeamId ?? '')
  const [selectedMemberId, setSelectedMemberId] = useState<string>(initialAssigneeId ?? '')
  const [selectedProjectId, setSelectedProjectId] = useState<string>('')
  const [statusFilter, setStatusFilter] = useState<string>('')
  const [onlyOverdue, setOnlyOverdue] = useState(false)
  const [search, setSearch] = useState('')
  const [updatingId, setUpdatingId] = useState<string | null>(null)

  useEffect(() => {
    if (initialTeamId !== undefined) setSelectedTeamId(initialTeamId)
  }, [initialTeamId])

  useEffect(() => {
    if (initialAssigneeId !== undefined) setSelectedMemberId(initialAssigneeId)
  }, [initialAssigneeId])

  const { data: people, isLoading: peopleLoading } = usePeopleOverview()
  const { data: members } = useMembers()
  const { data: projects } = useProjects()

  const { data: tasks, isLoading: tasksLoading } = useAllTasks({
    teamId: selectedTeamId || undefined,
    projectId: selectedProjectId || undefined,
    assigneeId: selectedMemberId || undefined,
    status: statusFilter || undefined,
    search: search.trim() || undefined,
  })

  const memberMap = useMemo(() => {
    const map = new Map<string, { name: string; avatarUrl: string | null }>()
    for (const m of members ?? []) {
      map.set(m.id, { name: m.profile?.name ?? 'Member', avatarUrl: m.profile?.avatarUrl ?? null })
    }
    return map
  }, [members])

  const selectedTeam = useMemo(
    () => (people?.teams ?? []).find((t) => t.teamId === selectedTeamId) ?? null,
    [people?.teams, selectedTeamId],
  )

  const scopedMembers = useMemo(() => {
    const allPeopleMembers = people?.members ?? []
    if (!selectedTeam?.memberIds?.length) return allPeopleMembers
    const set = new Set(selectedTeam.memberIds)
    return allPeopleMembers.filter((m) => set.has(m.memberId))
  }, [people?.members, selectedTeam])

  const visibleTasks = useMemo(() => {
    const list = tasks ?? []
    if (!onlyOverdue) return list
    const now = Date.now()
    return list.filter(
      (t) =>
        t.dueDate &&
        new Date(t.dueDate).getTime() < now &&
        t.status !== 'done' &&
        t.status !== 'cancelled',
    )
  }, [tasks, onlyOverdue])

  const reviewCount = useMemo(
    () => (tasks ?? []).filter((t) => t.status === 'review').length,
    [tasks],
  )

  const overdueCount = useMemo(() => {
    const now = Date.now()
    return (tasks ?? []).filter(
      (t) =>
        t.dueDate &&
        new Date(t.dueDate).getTime() < now &&
        t.status !== 'done' &&
        t.status !== 'cancelled',
    ).length
  }, [tasks])

  const invalidateAll = (projectId: string) => {
    queryClient.invalidateQueries({ queryKey: ['tasks'] })
    queryClient.invalidateQueries({ queryKey: ['tasks', 'project', projectId] })
    queryClient.invalidateQueries({ queryKey: ['dashboard'] })
  }

  const handleQuickPatch = async (task: Task, patch: Partial<Task>) => {
    setUpdatingId(task.id)
    try {
      await tasksApi.update(task.id, patch)
      invalidateAll(task.projectId)
    } finally {
      setUpdatingId(null)
    }
  }

  const handleQuickMove = async (task: Task, status: string) => {
    setUpdatingId(task.id)
    try {
      await tasksApi.move(task.id, { status })
      invalidateAll(task.projectId)
    } finally {
      setUpdatingId(null)
    }
  }

  return (
    <div className="space-y-5">
      {/* 1. Ringkasan Tugas & Kapasitas Per Tim */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-primary" />
            Monitoring Per Tim &amp; Divisi
          </p>
          <span className="text-xs text-muted-foreground">
            Klik kartu tim untuk memfilter pekerjaan dan beban anggota tim tersebut
          </span>
        </div>

        {peopleLoading ? (
          <div className="flex justify-center py-6">
            <Spinner size="sm" />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => {
                setSelectedTeamId('')
                setSelectedMemberId('')
              }}
              className={cn(
                'rounded-lg border p-3.5 text-left transition-all',
                !selectedTeamId
                  ? 'border-primary bg-primary/5 ring-1 ring-primary'
                  : 'bg-card hover:border-primary/40',
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">Semua Tim Workspace</span>
                <Badge variant="secondary" className="text-[11px]">
                  {(people?.teams ?? []).length} tim
                </Badge>
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">
                Pantau seluruh beban operasional lintas tim &amp; proyek.
              </p>
            </button>

            {(people?.teams ?? []).map((team) => {
              const active = selectedTeamId === team.teamId
              return (
                <button
                  key={team.teamId}
                  type="button"
                  onClick={() => {
                    setSelectedTeamId(active ? '' : team.teamId)
                    setSelectedMemberId('')
                  }}
                  className={cn(
                    'rounded-lg border p-3.5 text-left transition-all',
                    active
                      ? 'border-primary bg-primary/5 ring-1 ring-primary'
                      : 'bg-card hover:border-primary/40',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold">{team.name}</span>
                    <Badge
                      variant={team.overdueTasks > 0 ? 'destructive' : 'secondary'}
                      className="text-[11px] shrink-0"
                    >
                      {team.overdueTasks > 0 ? `${team.overdueTasks} telat` : `${team.completionRate}% selesai`}
                    </Badge>
                  </div>
                  <div className="mt-2.5 grid grid-cols-3 gap-2 text-[11px] text-muted-foreground">
                    <div>
                      <span className="block text-foreground font-semibold text-xs tabular-nums">
                        {team.totalTasks}
                      </span>
                      Total
                    </div>
                    <div>
                      <span className="block text-foreground font-semibold text-xs tabular-nums">
                        {team.inProgressTasks ?? 0}
                      </span>
                      Berjalan
                    </div>
                    <div>
                      <span className="block text-amber-600 font-semibold text-xs tabular-nums">
                        {team.reviewTasks ?? 0}
                      </span>
                      Review
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* 2. Workload Anggota Tim Terpilih */}
      {scopedMembers.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/25 px-3 py-2.5">
          <span className="text-xs font-medium text-muted-foreground mr-1">
            Beban Anggota {selectedTeam ? `(${selectedTeam.name})` : ''}:
          </span>
          {scopedMembers.map((pm) => {
            const info = memberMap.get(pm.memberId)
            const active = selectedMemberId === pm.memberId
            const overloaded = pm.overdueTasks > 0 || pm.inProgressTasks >= 6
            return (
              <button
                key={pm.memberId}
                type="button"
                onClick={() => setSelectedMemberId(active ? '' : pm.memberId)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors',
                  active
                    ? 'border-primary bg-primary text-primary-foreground'
                    : overloaded
                      ? 'border-destructive/40 bg-destructive/5 hover:bg-destructive/10'
                      : 'bg-background hover:border-primary/40',
                )}
              >
                <Avatar src={info?.avatarUrl} name={info?.name} size="xs" />
                <span className="font-medium">{info?.name ?? 'Member'}</span>
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0 text-[10px] tabular-nums',
                    active ? 'bg-primary-foreground/20' : 'bg-muted text-muted-foreground',
                  )}
                >
                  {pm.inProgressTasks} aktif
                  {pm.overdueTasks > 0 ? ` · ${pm.overdueTasks} telat` : ''}
                </span>
              </button>
            )
          })}
        </div>
      )}

      {/* 3. Filter Cepat & Shortcut Tinjauan Manager */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari judul tugas..."
              className="h-9 w-52 pl-8 text-xs"
            />
          </div>
          <Select
            value={selectedProjectId}
            onValueChange={setSelectedProjectId}
            placeholder="Semua Proyek"
            className="w-44"
            options={[
              { value: '', label: 'Semua Proyek' },
              ...(projects ?? []).map((p) => ({ value: p.id, label: p.name })),
            ]}
          />
          <Select
            value={statusFilter}
            onValueChange={setStatusFilter}
            placeholder="Semua Status"
            className="w-36"
            options={[
              { value: '', label: 'Semua Status' },
              ...statusOptions,
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStatusFilter((s) => (s === 'review' ? '' : 'review'))}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors',
              statusFilter === 'review'
                ? 'border-primary bg-primary/10 text-primary'
                : 'hover:bg-accent',
            )}
          >
            <Eye className="h-3.5 w-3.5" /> Antrean Review ({reviewCount})
          </button>
          <button
            type="button"
            onClick={() => setOnlyOverdue((v) => !v)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors',
              onlyOverdue
                ? 'border-destructive bg-destructive/10 text-destructive'
                : 'hover:bg-accent',
            )}
          >
            <AlertCircle className="h-3.5 w-3.5" /> Terlambat ({overdueCount})
          </button>
        </div>
      </div>

      {/* 4. Tabel Maintenance Tugas Manager (Inline Edit Status, Assignee, Priority) */}
      <Card className="shadow-xs">
        <CardContent className="p-0">
          {tasksLoading ? (
            <div className="flex justify-center py-14">
              <Spinner size="lg" />
            </div>
          ) : visibleTasks.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              Tidak ada tugas yang sesuai dengan filter tim saat ini.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 text-left">Tugas &amp; Dokumen</th>
                    <th className="px-3 py-3 text-left">Proyek</th>
                    <th className="px-3 py-3 text-left">Status</th>
                    <th className="px-3 py-3 text-left">Penanggung Jawab</th>
                    <th className="px-3 py-3 text-left">Prioritas</th>
                    <th className="px-3 py-3 text-left">Tenggat</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {visibleTasks.map((t) => {
                    const isOverdue =
                      t.dueDate &&
                      new Date(t.dueDate).getTime() < Date.now() &&
                      t.status !== 'done' &&
                      t.status !== 'cancelled'
                    const docCount = t.relatedDocs?.length ?? t.relatedDocIds?.length ?? 0
                    const checkTotal = t.checklist?.length ?? 0
                    const checkDone = t.checklist?.filter((c) => c.done).length ?? 0

                    return (
                      <tr
                        key={t.id}
                        className={cn(
                          'hover:bg-muted/25 transition-colors',
                          updatingId === t.id && 'opacity-70',
                        )}
                      >
                        <td className="px-4 py-2.5 max-w-[300px]">
                          <button
                            type="button"
                            onClick={() => onOpenTask(t.id, t.projectId)}
                            className="text-left font-medium hover:text-primary hover:underline line-clamp-1"
                          >
                            {t.title}
                          </button>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                            {t.description && (
                              <span className="truncate max-w-[200px]">
                                {formatPlainDescriptionPreview(t.description)}
                              </span>
                            )}
                            {docCount > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-blue-600 dark:text-blue-400">
                                <FileText className="h-3 w-3" /> {docCount} dok
                              </span>
                            )}
                            {checkTotal > 0 && (
                              <span className="inline-flex items-center gap-0.5">
                                <CheckCircle2 className="h-3 w-3" /> {checkDone}/{checkTotal}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-xs">
                          <Link
                            href={`/projects/${t.projectId}`}
                            className="inline-flex items-center gap-1 rounded bg-muted px-2 py-0.5 font-medium hover:bg-primary/10 hover:text-primary transition-colors"
                          >
                            <FolderKanban className="h-3 w-3 text-muted-foreground" />
                            {t.project?.name ?? 'Proyek'}
                          </Link>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-1.5">
                            <select
                              aria-label={`Ubah status ${t.title}`}
                              value={t.status}
                              disabled={updatingId === t.id}
                              onChange={(e) => handleQuickMove(t, e.target.value)}
                              className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                            >
                              {statusOptions.map((o) => (
                                <option key={o.value} value={o.value}>
                                  {o.label}
                                </option>
                              ))}
                            </select>
                            {updatingId === t.id && <Spinner size="sm" />}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <select
                            aria-label={`Ubah PIC ${t.title}`}
                            value={t.assigneeId ?? ''}
                            disabled={updatingId === t.id}
                            onChange={(e) =>
                              handleQuickPatch(t, { assigneeId: e.target.value || null })
                            }
                            className="h-8 max-w-[150px] rounded-md border border-input bg-background px-2 text-xs"
                          >
                            <option value="">Belum Ditugaskan</option>
                            {(members ?? []).map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.profile?.name ?? 'Member'}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-3 py-2.5">
                          <select
                            aria-label={`Ubah prioritas ${t.title}`}
                            value={t.priority}
                            disabled={updatingId === t.id}
                            onChange={(e) =>
                              handleQuickPatch(t, {
                                priority: e.target.value as Task['priority'],
                              })
                            }
                            className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                          >
                            {priorityOptions.map((o) => (
                              <option key={o.value} value={o.value}>
                                {o.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-3 py-2.5 text-xs whitespace-nowrap">
                          {t.dueDate ? (
                            <span
                              className={cn(
                                'inline-flex items-center gap-1',
                                isOverdue ? 'font-semibold text-destructive' : 'text-muted-foreground',
                              )}
                            >
                              <Clock className="h-3 w-3" />
                              {formatDate(t.dueDate)}
                              {isOverdue && ' (Telat)'}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
