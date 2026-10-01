'use client'
import { useState } from 'react'
import { Zap, Plus, X } from 'lucide-react'
import { useWorkflows, useCreateWorkflow, useWorkflow } from '@/hooks/use-workflow'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { FormField } from '@/components/ui/form-field'
import { Select } from '@/components/ui/select'
import { Dialog } from '@/components/ui/dialog'
import { EmptyState } from '@/components/shared/empty-state'
import { Spinner } from '@/components/ui/spinner'

interface StateDraft {
  name: string
  position: number
  isInitial: boolean
  isFinal: boolean
}

export default function WorkflowsPage() {
  const { data: workflows, isLoading } = useWorkflows()
  const create = useCreateWorkflow()
  const [showCreate, setShowCreate] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Workflows</h1>
          <p className="text-sm text-muted-foreground">Configure state lifecycles for your entities</p>
        </div>
        <Button onClick={() => setShowCreate(true)}><Plus className="h-4 w-4 mr-1" />New Workflow</Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Spinner size="lg" /></div>
      ) : workflows?.length === 0 ? (
        <EmptyState icon={Zap} title="No workflows yet" description="Create workflows to define how your projects and tasks progress"
          action={<Button onClick={() => setShowCreate(true)}><Plus className="h-4 w-4 mr-1" />New Workflow</Button>} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {workflows?.map((w) => (
            <WorkflowCard key={w.id} workflowId={w.id} expanded={expanded === w.id} onExpand={() => setExpanded(expanded === w.id ? null : w.id)} />
          ))}
        </div>
      )}

      {showCreate && (
        <CreateWorkflowDialog
          open
          onClose={() => setShowCreate(false)}
          isPending={create.isPending}
          onSubmit={(d) => create.mutate(d as any, { onSuccess: () => setShowCreate(false) })}
        />
      )}
    </div>
  )
}

function WorkflowCard({ workflowId, expanded, onExpand }: {
  workflowId: string
  expanded: boolean
  onExpand: () => void
}) {
  const { data: workflow, isLoading } = useWorkflow(workflowId)

  if (isLoading || !workflow) {
    return <Card><CardContent className="pt-4"><Spinner size="sm" /></CardContent></Card>
  }

  return (
    <Card>
      <CardContent className="pt-4">
        <button onClick={onExpand} className="w-full text-left">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-medium">{workflow.name}</p>
              <p className="text-xs text-muted-foreground capitalize">{workflow.entityType}</p>
            </div>
            {workflow.isDefault && <Badge variant="secondary" className="text-xs">Default</Badge>}
          </div>
        </button>

        {workflow.states && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {workflow.states.map((s) => (
              <span key={s.id} className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${s.isInitial ? 'bg-blue-100 text-blue-700' : s.isFinal ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'}`}>
                {s.name}
              </span>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function CreateWorkflowDialog({ open, onClose, isPending, onSubmit }: {
  open: boolean
  onClose: () => void
  isPending: boolean
  onSubmit: (d: { name: string; entityType: string; states: StateDraft[] }) => void
}) {
  const [name, setName] = useState('')
  const [entityType, setEntityType] = useState('task')
  const [states, setStates] = useState<StateDraft[]>([
    { name: 'To Do', position: 0, isInitial: true, isFinal: false },
    { name: 'In Progress', position: 1, isInitial: false, isFinal: false },
    { name: 'Done', position: 2, isInitial: false, isFinal: true },
  ])

  const updateState = (i: number, patch: Partial<StateDraft>) => {
    setStates((prev) => prev.map((s, idx) => idx === i ? { ...s, ...patch } : s))
  }

  const submit = () => {
    if (!name.trim()) return
    onSubmit({
      name: name.trim(),
      entityType,
      states: states.map((s, i) => ({ ...s, position: i })),
    })
    setName('')
    setStates([{ name: 'To Do', position: 0, isInitial: true, isFinal: false }])
  }

  return (
    <Dialog open={open} onClose={onClose} title="New Workflow" size="lg">
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Workflow name" required>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Task Lifecycle" />
          </FormField>
          <FormField label="Applies to">
            <Select
              value={entityType}
              onValueChange={setEntityType}
              options={[
                { value: 'task', label: 'Task' },
                { value: 'project', label: 'Project' },
                { value: 'goal', label: 'Goal' },
              ]}
            />
          </FormField>
        </div>
        <div>
          <p className="text-sm font-medium mb-2">States</p>
          <div className="space-y-2">
            {states.map((s, i) => (
              <div key={i} className="flex items-center gap-2 rounded-md border p-2">
                <span className="text-xs text-muted-foreground">{i + 1}.</span>
                <Input
                  value={s.name}
                  onChange={(e) => updateState(i, { name: e.target.value })}
                  placeholder="State name"
                  className="flex-1 h-8"
                />
                <label className="flex items-center gap-1 text-xs whitespace-nowrap">
                  <input type="checkbox" checked={s.isInitial} onChange={(e) => updateState(i, { isInitial: e.target.checked, isFinal: s.isInitial ? false : s.isFinal })} /> Start
                </label>
                <label className="flex items-center gap-1 text-xs whitespace-nowrap">
                  <input type="checkbox" checked={s.isFinal} onChange={(e) => updateState(i, { isFinal: e.target.checked, isInitial: s.isFinal ? false : s.isInitial })} /> End
                </label>
                {states.length > 2 && (
                  <Button type="button" variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={() => setStates((prev) => prev.filter((_, idx) => idx !== i))}>
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
            ))}
          </div>
          <Button type="button" variant="outline" size="sm" className="mt-2" onClick={() => setStates((prev) => [...prev, { name: '', position: prev.length, isInitial: false, isFinal: false }])}>
            <Plus className="h-3 w-3 mr-1" />Add State
          </Button>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} isLoading={isPending}>Create Workflow</Button>
        </div>
      </div>
    </Dialog>
  )
}