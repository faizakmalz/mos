'use client'
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Target, Plus, GitBranch, Zap, ArrowUpRight } from 'lucide-react'
import {
  useGoals,
  useCreateGoal,
  useUpdateGoal,
  useUpdateGoalProgress,
  useCompleteGoal,
  useCancelGoal,
} from '@/hooks/use-goals'
import { useTeams, useMembers, useOrganizationTree } from '@/hooks/use-members'
import { useProjects } from '@/hooks/use-projects'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { FormField } from '@/components/ui/form-field'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Dialog } from '@/components/ui/dialog'
import { DropdownMenu } from '@/components/ui/dropdown-menu'
import { EmptyState } from '@/components/shared/empty-state'
import { Spinner } from '@/components/ui/spinner'
import { cn, formatDate } from '@/lib/utils'
import type {
  Goal,
  GoalMetricSource,
  GoalOwnerType,
  GoalPaceHealth,
} from '@/lib/api/goals'

const statusColors: Record<string, 'secondary' | 'success' | 'default' | 'destructive'> = {
  draft: 'secondary',
  active: 'success',
  completed: 'default',
  cancelled: 'destructive',
}

const PACE_BADGE: Record<
  GoalPaceHealth,
  { label: string; className: string }
> = {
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

const OWNER_TYPE_LABEL: Record<GoalOwnerType, string> = {
  organization: 'Organisasi',
  team: 'Divisi / Tim',
  project: 'Proyek',
  member: 'Anggota',
}

const METRIC_SOURCES_BY_OWNER: Record<
  GoalOwnerType,
  Array<{ value: GoalMetricSource; label: string; hint: string }>
> = {
  organization: [
    { value: 'child_goals', label: 'Otomatis: Rollup Sub-Goal', hint: 'Rata-rata pencapaian seluruh Goal turunan (parent_goal_id)' },
    { value: 'tasks_completed', label: 'Otomatis: Total Tugas Workspace', hint: 'Menghitung tugas selesai di seluruh workspace' },
    { value: 'manual', label: 'Input Manual', hint: 'Diperbarui secara manual oleh admin/owner' },
  ],
  team: [
    { value: 'team_projects_progress', label: 'Otomatis: Rata-rata Progres Proyek Tim', hint: 'Mengikuti rata-rata progres semua proyek milik divisi ini' },
    { value: 'tasks_completed', label: 'Otomatis: Tugas Selesai Tim', hint: 'Menghitung rasio tugas selesai milik tim/anggotanya' },
    { value: 'child_goals', label: 'Otomatis: Rollup Sub-Goal', hint: 'Rata-rata pencapaian sub-goal di bawah target ini' },
    { value: 'manual', label: 'Input Manual', hint: 'Diperbarui secara manual' },
  ],
  project: [
    { value: 'project_progress', label: 'Otomatis: Progres Proyek (%)', hint: 'Langsung terhubung ke % penyelesaian task proyek' },
    { value: 'project_tasks_done', label: 'Otomatis: Jumlah Tugas Selesai', hint: 'Menghitung jumlah task done dibanding total task proyek' },
    { value: 'project_billing', label: 'Otomatis: Realisasi Termin / RAB', hint: 'Mengambil Billed vs Nilai RAB proyek (Rp Juta)' },
    { value: 'manual', label: 'Input Manual', hint: 'Diperbarui secara manual' },
  ],
  member: [
    { value: 'tasks_completed', label: 'Otomatis: Tugas Saya Selesai', hint: 'Menghitung task berstatus Done yang ditugaskan ke anggota' },
    { value: 'manual', label: 'Input Manual', hint: 'Diperbarui secara manual' },
  ],
}

function defaultMetricForOwner(ownerType: GoalOwnerType): GoalMetricSource {
  return METRIC_SOURCES_BY_OWNER[ownerType][0].value
}

function flattenOrgs(
  nodes?: Array<{ id: string; name: string; children?: unknown[] }>,
): Array<{ value: string; label: string }> {
  const out: Array<{ value: string; label: string }> = []
  const walk = (list?: Array<{ id: string; name: string; children?: unknown[] }>) => {
    for (const n of list ?? []) {
      out.push({ value: n.id, label: n.name })
      walk(n.children as Array<{ id: string; name: string; children?: unknown[] }> | undefined)
    }
  }
  walk(nodes)
  return out
}

function GoalProgress({ goal }: { goal: Goal }) {
  const pct =
    goal.actualPercent ??
    (goal.target
      ? Math.min(Math.round((Number(goal.current) / Number(goal.target)) * 100), 100)
      : goal.status === 'completed'
        ? 100
        : 0)
  const isMoneyScale = goal.metricSource === 'project_billing'
  return (
    <div className="mt-2 space-y-1">
      <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
        <span>
          {goal.target
            ? `${goal.current} / ${goal.target}${isMoneyScale ? ' Jt' : ''}`
            : `Progres ${pct}%`}
        </span>
        <span className="font-medium text-foreground">{pct}%</span>
      </div>
      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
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
    </div>
  )
}

export default function GoalsPage() {
  const [scopeFilter, setScopeFilter] = useState<'all' | GoalOwnerType>('all')
  const { data: goals, isLoading } = useGoals()
  const { data: teams } = useTeams()
  const { data: members } = useMembers()
  const { data: projects } = useProjects()
  const { data: orgTree } = useOrganizationTree()

  const create = useCreateGoal()
  const [showCreate, setShowCreate] = useState(false)
  const [editing, setEditing] = useState<Goal | null>(null)

  const goalById = useMemo(
    () => new Map((goals ?? []).map((g) => [g.id, g])),
    [goals],
  )

  const ownerNameMap = useMemo(() => {
    const map = new Map<string, string>()
    for (const org of flattenOrgs(
      orgTree as Array<{ id: string; name: string; children?: unknown[] }> | undefined,
    )) {
      map.set(`organization:${org.value}`, org.label)
    }
    for (const t of teams ?? []) map.set(`team:${t.id}`, t.name)
    for (const p of projects ?? []) map.set(`project:${p.id}`, p.name)
    for (const m of members ?? []) {
      map.set(`member:${m.id}`, m.profile?.name ?? m.profileId)
    }
    return map
  }, [orgTree, teams, projects, members])

  const filteredGoals = useMemo(() => {
    const list = goals ?? []
    if (scopeFilter === 'all') return list
    return list.filter((g) => g.ownerType === scopeFilter)
  }, [goals, scopeFilter])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Target &amp; Goals</h1>
          <p className="text-sm text-muted-foreground">
            Target terhubung dengan progres proyek, tugas, termin RAB, dan sub-target ({goals?.length ?? 0} total)
          </p>
        </div>
        <Button onClick={() => setShowCreate(true)}>
          <Plus className="h-4 w-4 mr-1" />
          New Goal
        </Button>
      </div>

      {/* Scope Filter Bar */}
      <div className="flex flex-wrap items-center gap-1.5 border-b pb-3 text-xs">
        {(
          [
            { id: 'all', label: 'Semua' },
            { id: 'organization', label: 'Organisasi' },
            { id: 'team', label: 'Divisi / Tim' },
            { id: 'project', label: 'Proyek' },
            { id: 'member', label: 'Anggota' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setScopeFilter(tab.id)}
            className={cn(
              'rounded-md px-3 py-1.5 font-medium transition-colors',
              scopeFilter === tab.id
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Spinner size="lg" />
        </div>
      ) : filteredGoals.length === 0 ? (
        <EmptyState
          icon={Target}
          title="Belum ada target"
          description="Buat target otomatis dari Proyek, Divisi, atau Organisasi agar progres terpantau real-time di Beranda."
          action={
            <Button onClick={() => setShowCreate(true)}>
              <Plus className="h-4 w-4 mr-1" />
              New Goal
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredGoals.map((g) => (
            <GoalCard
              key={g.id}
              goal={g}
              ownerLabel={ownerNameMap.get(`${g.ownerType}:${g.ownerId}`) ?? null}
              parentGoal={g.parentGoalId ? goalById.get(g.parentGoalId) ?? null : null}
              onEdit={setEditing}
            />
          ))}
        </div>
      )}

      {showCreate && (
        <GoalDialog
          open
          allGoals={goals ?? []}
          onClose={() => setShowCreate(false)}
          onSubmit={(d) => create.mutate(d, { onSuccess: () => setShowCreate(false) })}
          isPending={create.isPending}
        />
      )}

      {editing && (
        <EditGoalModal
          goal={editing}
          allGoals={goals ?? []}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}

function EditGoalModal({
  goal,
  allGoals,
  onClose,
}: {
  goal: Goal
  allGoals: Goal[]
  onClose: () => void
}) {
  const updateGoal = useUpdateGoal(goal.id)
  return (
    <GoalDialog
      open
      goal={goal}
      allGoals={allGoals}
      onClose={onClose}
      onSubmit={(d) => updateGoal.mutate(d, { onSuccess: onClose })}
      isPending={updateGoal.isPending}
    />
  )
}

function GoalCard({
  goal,
  ownerLabel,
  parentGoal,
  onEdit,
}: {
  goal: Goal
  ownerLabel: string | null
  parentGoal: Goal | null
  onEdit: (g: Goal) => void
}) {
  const complete = useCompleteGoal(goal.id)
  const cancel = useCancelGoal(goal.id)
  const updateProgress = useUpdateGoalProgress(goal.id)
  const [progressOpen, setProgressOpen] = useState(false)
  const [value, setValue] = useState(goal.current)

  const isAuto = Boolean(goal.metricSource && goal.metricSource !== 'manual')
  const paceInfo = goal.paceHealth ? PACE_BADGE[goal.paceHealth] : null
  const sourceHref =
    goal.ownerType === 'project'
      ? `/projects/${goal.ownerId}`
      : goal.ownerType === 'team'
        ? `/tasks?pov=manager`
        : goal.ownerType === 'member'
          ? `/tasks?pov=manager&assigneeId=${goal.ownerId}`
          : null

  return (
    <Card>
      <CardContent className="pt-4 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <p className="font-medium leading-snug">{goal.title}</p>
          <div className="flex items-center gap-1 shrink-0">
            {paceInfo ? (
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                  paceInfo.className,
                )}
              >
                {paceInfo.label}
              </span>
            ) : (
              <Badge variant={statusColors[goal.status] ?? 'secondary'} className="text-xs capitalize">
                {goal.status}
              </Badge>
            )}
            <DropdownMenu
              items={[
                { label: 'Edit', onSelect: () => onEdit(goal) },
                {
                  label: 'Complete',
                  onSelect: () => complete.mutate(),
                  disabled: goal.status === 'completed',
                },
                {
                  label: 'Cancel',
                  onSelect: () => cancel.mutate(),
                  danger: true,
                  disabled: goal.status === 'cancelled' || goal.status === 'completed',
                },
              ]}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          <Badge variant="outline" className="text-[10px]">
            {OWNER_TYPE_LABEL[goal.ownerType] ?? goal.ownerType}
            {ownerLabel ? `: ${ownerLabel}` : ''}
          </Badge>
          {goal.sourceSummary && (
            <Badge variant="secondary" className="text-[10px] gap-1 font-normal">
              {isAuto && <Zap className="h-2.5 w-2.5 text-primary" />}
              {goal.sourceSummary}
            </Badge>
          )}
          {goal.dueDate && <span>• Tenggat {formatDate(goal.dueDate)}</span>}
        </div>

        {parentGoal && (
          <div className="flex items-center gap-1.5 rounded bg-muted/50 px-2 py-1 text-[11px] text-muted-foreground">
            <GitBranch className="h-3 w-3 shrink-0 text-primary" />
            <span className="truncate">
              Selaras dgn: <strong className="text-foreground">{parentGoal.title}</strong>
            </span>
          </div>
        )}

        <GoalProgress goal={goal} />

        <div className="pt-1 flex items-center justify-between gap-2">
          {!isAuto ? (
            progressOpen ? (
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  value={value}
                  onChange={(e) => setValue(Number(e.target.value))}
                  className="h-8 w-24"
                />
                <Button
                  size="sm"
                  onClick={() =>
                    updateProgress.mutate(
                      { current: value },
                      { onSuccess: () => setProgressOpen(false) },
                    )
                  }
                >
                  Save
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setProgressOpen(false)}>
                  Cancel
                </Button>
              </div>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setValue(goal.current)
                  setProgressOpen(true)
                }}
              >
                Update progress
              </Button>
            )
          ) : (
            <span className="text-[11px] text-muted-foreground">
              Dihitung otomatis dari data operasional
            </span>
          )}

          {sourceHref && (
            <Link
              href={sourceHref}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline shrink-0"
            >
              Lihat Sumber <ArrowUpRight className="h-3 w-3" />
            </Link>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

function GoalDialog({
  open,
  goal,
  allGoals,
  onClose,
  onSubmit,
  isPending,
}: {
  open: boolean
  goal?: Goal
  allGoals: Goal[]
  onClose: () => void
  onSubmit: (d: {
    title: string
    description?: string
    ownerType: GoalOwnerType
    ownerId: string
    target?: number
    dueDate?: string
    parentGoalId?: string
    metricSource?: GoalMetricSource
  }) => void
  isPending: boolean
}) {
  const [title, setTitle] = useState(goal?.title ?? '')
  const [description, setDescription] = useState(goal?.description ?? '')
  const [ownerType, setOwnerType] = useState<GoalOwnerType>(goal?.ownerType ?? 'project')
  const [ownerId, setOwnerId] = useState(goal?.ownerId ?? '')
  const [metricSource, setMetricSource] = useState<GoalMetricSource>(
    goal?.metricSource ?? defaultMetricForOwner(goal?.ownerType ?? 'project'),
  )
  const [target, setTarget] = useState(goal?.target?.toString() ?? '100')
  const [dueDate, setDueDate] = useState(goal?.dueDate?.slice(0, 10) ?? '')
  const [parentGoalId, setParentGoalId] = useState(goal?.parentGoalId ?? '')

  const { data: teams } = useTeams()
  const { data: members } = useMembers()
  const { data: projects } = useProjects()
  const { data: orgTree } = useOrganizationTree()

  const ownerOptions: Array<{ value: string; label: string }> =
    ownerType === 'team'
      ? (teams ?? []).map((t) => ({ value: t.id, label: t.name }))
      : ownerType === 'member'
        ? (members ?? []).map((m) => ({ value: m.id, label: m.profile?.name ?? m.profileId }))
        : ownerType === 'project'
          ? (projects ?? []).map((p) => ({ value: p.id, label: p.name }))
          : flattenOrgs(
              orgTree as Array<{ id: string; name: string; children?: unknown[] }> | undefined,
            )

  const metricChoices = METRIC_SOURCES_BY_OWNER[ownerType]
  const activeMetricMeta = metricChoices.find((m) => m.value === metricSource) ?? metricChoices[0]
  const needsTargetInput = metricSource === 'manual'

  const parentOptions = allGoals
    .filter((g) => g.id !== goal?.id)
    .map((g) => ({
      value: g.id,
      label: `[${OWNER_TYPE_LABEL[g.ownerType] ?? g.ownerType}] ${g.title}`,
    }))

  const submit = () => {
    if (!title.trim()) return
    if (!ownerId) return
    onSubmit({
      title: title.trim(),
      description: description || undefined,
      ownerType,
      ownerId,
      metricSource,
      target: needsTargetInput && target ? Number(target) : undefined,
      dueDate: dueDate || undefined,
      parentGoalId: parentGoalId || undefined,
    })
  }

  return (
    <Dialog open={open} onClose={onClose} title={goal ? 'Edit Goal' : 'New Goal'}>
      <div className="space-y-4">
        <FormField label="Goal title" required>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Mis. Selesaikan Website Klien Tepat Waktu"
          />
        </FormField>
        <FormField label="Description">
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} />
        </FormField>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="Scope">
            <Select
              value={ownerType}
              onValueChange={(v) => {
                const nextType = v as GoalOwnerType
                setOwnerType(nextType)
                setOwnerId('')
                setMetricSource(defaultMetricForOwner(nextType))
              }}
              options={[
                { value: 'project', label: 'Proyek' },
                { value: 'team', label: 'Divisi / Tim' },
                { value: 'organization', label: 'Organisasi' },
                { value: 'member', label: 'Anggota' },
              ]}
            />
          </FormField>
          <FormField
            label={
              ownerType === 'member'
                ? 'Anggota'
                : ownerType === 'team'
                  ? 'Divisi / Tim'
                  : ownerType === 'project'
                    ? 'Proyek'
                    : 'Unit Organisasi'
            }
            required
          >
            <Select
              value={ownerId}
              onValueChange={setOwnerId}
              placeholder="Pilih..."
              options={ownerOptions}
            />
          </FormField>
        </div>

        <FormField label="Sumber Perhitungan Progres">
          <Select
            value={metricSource}
            onValueChange={(v) => setMetricSource(v as GoalMetricSource)}
            options={metricChoices.map((c) => ({ value: c.value, label: c.label }))}
          />
          {activeMetricMeta && (
            <p className="mt-1 text-[11px] text-muted-foreground">{activeMetricMeta.hint}</p>
          )}
        </FormField>

        <FormField label="Target Induk (opsional)">
          <Select
            value={parentGoalId}
            onValueChange={setParentGoalId}
            placeholder="Tanpa Target Induk"
            options={[{ value: '', label: 'Tanpa Target Induk' }, ...parentOptions]}
          />
        </FormField>

        <div className="grid grid-cols-2 gap-3">
          {needsTargetInput ? (
            <FormField label="Target Angka">
              <Input type="number" value={target} onChange={(e) => setTarget(e.target.value)} />
            </FormField>
          ) : (
            <div className="rounded-md border bg-muted/30 px-3 py-2 text-xs text-muted-foreground flex items-center">
              Target &amp; realisasi dihitung otomatis oleh sistem.
            </div>
          )}
          <FormField label="Due date">
            <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </FormField>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} isLoading={isPending}>
            {goal ? 'Save' : 'Create Goal'}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
