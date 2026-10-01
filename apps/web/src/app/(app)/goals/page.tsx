'use client'
import { useState } from 'react'
import { Target, Plus, Pencil, CheckCircle2, XCircle } from 'lucide-react'
import { useGoals, useCreateGoal, useUpdateGoal, useUpdateGoalProgress, useCompleteGoal, useCancelGoal } from '@/hooks/use-goals'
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
import type { Goal, GoalOwnerType } from '@/lib/api/goals'

const statusColors: Record<string, any> = {
  draft: 'secondary', active: 'success', completed: 'default', cancelled: 'destructive',
}

function GoalProgress({ goal }: { goal: Goal }) {
  if (!goal.target) return null
  const pct = Math.min(Math.round((goal.current / goal.target) * 100), 100)
  return (
    <div className="mt-2 space-y-1">
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>{goal.current} / {goal.target}</span><span>{pct}%</span>
      </div>
      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

export default function GoalsPage() {
  const { data: goals, isLoading } = useGoals()
  const create = useCreateGoal()
  const updateGoal = useUpdateGoal
  const [showCreate, setShowCreate] = useState(false)
  const [editing, setEditing] = useState<Goal | null>(null)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Goals</h1>
          <p className="text-sm text-muted-foreground">{goals?.length ?? 0} total</p>
        </div>
        <Button onClick={() => setShowCreate(true)}><Plus className="h-4 w-4 mr-1" />New Goal</Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Spinner size="lg" /></div>
      ) : goals?.length === 0 ? (
        <EmptyState icon={Target} title="No goals yet" description="Define your organization's objectives"
          action={<Button onClick={() => setShowCreate(true)}><Plus className="h-4 w-4 mr-1" />New Goal</Button>} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {goals?.map((g) => (
            <GoalCard key={g.id} goal={g} onEdit={setEditing} />
          ))}
        </div>
      )}

      {showCreate && (
        <GoalDialog
          open
          onClose={() => setShowCreate(false)}
          onSubmit={(d) => create.mutate(d, { onSuccess: () => setShowCreate(false) })}
          isPending={create.isPending}
        />
      )}

      {editing && (
        <GoalDialog
          open
          goal={editing}
          onClose={() => setEditing(null)}
          onSubmit={(d) => updateGoal(editing.id).mutate(d, { onSuccess: () => setEditing(null) })}
          isPending={updateGoal(editing.id).isPending}
        />
      )}
    </div>
  )
}

function GoalCard({ goal, onEdit }: { goal: Goal; onEdit: (g: Goal) => void }) {
  const complete = useCompleteGoal(goal.id)
  const cancel = useCancelGoal(goal.id)
  const updateProgress = useUpdateGoalProgress(goal.id)
  const [progressOpen, setProgressOpen] = useState(false)
  const [value, setValue] = useState(goal.current)

  return (
    <Card>
      <CardContent className="pt-4">
        <div className="flex items-start justify-between gap-2">
          <p className="font-medium">{goal.title}</p>
          <div className="flex items-center gap-1 shrink-0">
            <Badge variant={statusColors[goal.status] ?? 'secondary'} className="text-xs capitalize">{goal.status}</Badge>
            <DropdownMenu
              items={[
                { label: 'Edit', onSelect: () => onEdit(goal) },
                { label: 'Complete', onSelect: () => complete.mutate(), disabled: goal.status === 'completed' },
                { label: 'Cancel', onSelect: () => cancel.mutate(), danger: true, disabled: goal.status === 'cancelled' || goal.status === 'completed' },
              ]}
            />
          </div>
        </div>
        <p className="mt-1 text-xs text-muted-foreground capitalize">{goal.ownerType}</p>
        <GoalProgress goal={goal} />

        <div className="mt-3 flex items-center gap-2">
          {progressOpen ? (
            <>
              <Input
                type="number"
                autoFocus
                value={value}
                onChange={(e) => setValue(Number(e.target.value))}
                className="h-8 w-24"
              />
              <Button size="sm" onClick={() => updateProgress.mutate({ current: value }, { onSuccess: () => setProgressOpen(false) })}>
                Save
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setProgressOpen(false)}>Cancel</Button>
            </>
          ) : (
            <Button variant="outline" size="sm" onClick={() => { setValue(goal.current); setProgressOpen(true) }}>
              Update progress
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

function GoalDialog({ open, goal, onClose, onSubmit, isPending }: {
  open: boolean
  goal?: Goal
  onClose: () => void
  onSubmit: (d: {
    title: string
    description?: string
    ownerType: GoalOwnerType
    ownerId: string
    target?: number
    dueDate?: string
  }) => void
  isPending: boolean
}) {
  const [title, setTitle] = useState(goal?.title ?? '')
  const [description, setDescription] = useState(goal?.description ?? '')
  const [ownerType, setOwnerType] = useState<GoalOwnerType>(goal?.ownerType ?? 'organization')
  const [ownerId, setOwnerId] = useState(goal?.ownerId ?? '')
  const [target, setTarget] = useState(goal?.target?.toString() ?? '')
  const [dueDate, setDueDate] = useState(goal?.dueDate?.slice(0, 10) ?? '')

  const { data: teams } = useTeams()
  const { data: members } = useMembers()
  const { data: projects } = useProjects()
  const { data: orgTree } = useOrganizationTree()

  const flattenOrgs = (
    nodes?: Array<{ id: string; name: string; children?: unknown[] }>,
  ): Array<{ value: string; label: string }> => {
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

  const ownerOptions: Array<{ value: string; label: string }> =
    ownerType === 'team'
      ? (teams ?? []).map((t) => ({ value: t.id, label: t.name }))
      : ownerType === 'member'
        ? (members ?? []).map((m) => ({ value: m.id, label: m.profile?.name ?? m.profileId }))
        : ownerType === 'project'
          ? (projects ?? []).map((p) => ({ value: p.id, label: p.name }))
          : flattenOrgs(orgTree as Array<{ id: string; name: string; children?: unknown[] }> | undefined)

  const submit = () => {
    if (!title.trim()) return
    if (!ownerId) return
    onSubmit({
      title: title.trim(),
      description: description || undefined,
      ownerType,
      ownerId,
      target: target ? Number(target) : undefined,
      dueDate: dueDate || undefined,
    })
  }

  return (
    <Dialog open={open} onClose={onClose} title={goal ? 'Edit Goal' : 'New Goal'}>
      <div className="space-y-4">
        <FormField label="Goal title" required>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Increase retention" />
        </FormField>
        <FormField label="Description">
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} />
        </FormField>
        <FormField label="Scope">
          <Select
            value={ownerType}
            onValueChange={(v) => { setOwnerType(v as GoalOwnerType); setOwnerId('') }}
            options={[
              { value: 'organization', label: 'Organization' },
              { value: 'team', label: 'Team' },
              { value: 'project', label: 'Project' },
              { value: 'member', label: 'Member' },
            ]}
          />
        </FormField>
        <FormField label={ownerType === 'member' ? 'Member' : ownerType === 'team' ? 'Team' : ownerType === 'project' ? 'Project' : 'Organization unit'} required>
          <Select value={ownerId} onValueChange={setOwnerId} placeholder="Select" options={ownerOptions} />
        </FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Target">
            <Input type="number" value={target} onChange={(e) => setTarget(e.target.value)} />
          </FormField>
          <FormField label="Due date">
            <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </FormField>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} isLoading={isPending}>{goal ? 'Save' : 'Create Goal'}</Button>
        </div>
      </div>
    </Dialog>
  )
}