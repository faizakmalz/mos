'use client'
import { useMemo, useState } from 'react'
import {
  DndContext,
  DragOverlay,
  closestCorners,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { Plus, Filter, ChevronDown, ChevronRight, X } from 'lucide-react'
import { useTasks, useCreateTask, useMoveTask } from '@/hooks/use-tasks'
import { useProject } from '@/hooks/use-projects'
import { useWorkflow } from '@/hooks/use-workflow'
import type { Task, TaskChecklistItem, TaskRecurrenceRule } from '@/lib/api/tasks'
import type { WorkflowState } from '@/lib/api/workflows'
import type { DocLinkSummary } from '@/lib/api/docs'
import { extractMentionedDocIds } from '@/lib/doc-mentions'
import { TaskCard } from './task-card'
import { DocLinkerField } from '@/components/docs/doc-linker-field'
import { RichDescriptionEditor } from '@/components/docs/rich-description'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Dialog } from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { Spinner } from '@/components/ui/spinner'

export interface BoardColumn {
  key: string
  status: string
  label: string
  color: string
  workflowStateId?: string
}

const DEFAULT_COLUMNS: BoardColumn[] = [
  { key: 'backlog', status: 'backlog', label: 'Backlog', color: 'bg-gray-100 dark:bg-gray-800' },
  { key: 'todo', status: 'todo', label: 'To Do', color: 'bg-blue-50 dark:bg-blue-950' },
  { key: 'in_progress', status: 'in_progress', label: 'In Progress', color: 'bg-yellow-50 dark:bg-yellow-950' },
  { key: 'review', status: 'review', label: 'Review', color: 'bg-purple-50 dark:bg-purple-950' },
  { key: 'done', status: 'done', label: 'Done', color: 'bg-green-50 dark:bg-green-950' },
]

const stateColors = [
  'bg-gray-100 dark:bg-gray-800',
  'bg-blue-50 dark:bg-blue-950',
  'bg-yellow-50 dark:bg-yellow-950',
  'bg-purple-50 dark:bg-purple-950',
  'bg-green-50 dark:bg-green-950',
  'bg-orange-50 dark:bg-orange-950',
  'bg-red-50 dark:bg-red-950',
]

interface TaskBoardProps {
  projectId: string
  filters: { assigneeId?: string; search?: string }
  onOpenTask: (taskId: string) => void
}

function resolveCanonicalStatus(s: WorkflowState): Task['status'] {
  if (
    s.statusCategory &&
    ['backlog', 'todo', 'in_progress', 'review', 'done', 'cancelled'].includes(s.statusCategory)
  ) {
    return s.statusCategory as Task['status']
  }
  if (s.isFinal) return 'done'
  if (s.isInitial) return 'todo'
  const norm = s.name.toLowerCase().replace(/\s+/g, '_')
  if (['backlog', 'todo', 'in_progress', 'review', 'done', 'cancelled'].includes(norm)) {
    return norm as Task['status']
  }
  return 'in_progress'
}

export function TaskBoard({ projectId, filters, onOpenTask }: TaskBoardProps) {
  const { data: project } = useProject(projectId)
  const { data: workflow } = useWorkflow(project?.workflowId ?? '', {
    enabled: !!project?.workflowId,
  })
  const moveTask = useMoveTask(projectId)
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null)

  const columns: BoardColumn[] = useMemo(() => {
    if (workflow?.states?.length) {
      return workflow.states
        .slice()
        .sort((a, b) => a.position - b.position)
        .map((s, i) => ({
          key: s.id,
          status: resolveCanonicalStatus(s),
          label: s.name,
          color: s.color || stateColors[i % stateColors.length],
          workflowStateId: s.id,
        }))
    }
    return DEFAULT_COLUMNS
  }, [workflow])

  const { data: tasks } = useTasks(projectId, {
    assigneeId: filters.assigneeId,
    search: filters.search || undefined,
  })

  const tasksByColumn = useMemo(() => {
    const map: Record<string, Task[]> = {}
    for (const col of columns) map[col.key] = []
    for (const task of tasks ?? []) {
      const col =
        (task.workflowStateId && columns.find((c) => c.workflowStateId === task.workflowStateId)) ||
        columns.find((c) => c.status === task.status) ||
        columns[0]
      if (col) map[col.key].push(task)
    }
    for (const col of columns) {
      map[col.key].sort((a, b) => a.position - b.position)
    }
    return map
  }, [tasks, columns])

  const activeTask = useMemo(
    () => (activeTaskId ? (tasks ?? []).find((t) => t.id === activeTaskId) ?? null : null),
    [tasks, activeTaskId],
  )

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  )

  const handleDragStart = (event: DragStartEvent) => {
    setActiveTaskId(String(event.active.id))
  }

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveTaskId(null)
    const { active, over } = event
    if (!over) return

    const activeId = String(active.id)
    const overId = String(over.id)

    const task = tasks?.find((t) => t.id === activeId)
    if (!task) return

    // Determine the destination column and target position.
    let destCol: BoardColumn | undefined
    let destIndex = 0

    for (const col of columns) {
      if (col.key === overId) {
        destCol = col
        destIndex = tasksByColumn[col.key].length
        break
      }
      const colTasks = tasksByColumn[col.key]
      const overIdx = colTasks.findIndex((t) => t.id === overId)
      if (overIdx >= 0) {
        destCol = col
        destIndex = overIdx
        break
      }
    }
    if (!destCol) return

    const sameColumn = destCol.workflowStateId
      ? task.workflowStateId === destCol.workflowStateId
      : task.status === destCol.status
    if (sameColumn && task.position === destIndex) return

    moveTask.mutate({
      id: task.id,
      status: destCol.status,
      workflowStateId: destCol.workflowStateId,
      position: destIndex,
    })
  }

  return (
    <div className="space-y-2">
      {moveTask.isPending && (
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Spinner size="sm" />
          <span>Menyimpan perubahan...</span>
        </div>
      )}
      {moveTask.isError && (
        <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          Gagal memindahkan tugas. Pastikan transisi status diizinkan oleh workflow proyek.
        </p>
      )}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragCancel={() => setActiveTaskId(null)}
        onDragEnd={handleDragEnd}
      >
        <div className="overflow-x-auto pb-4">
          <div className="flex gap-4" style={{ minWidth: 'max-content' }}>
            {columns.map((col) => (
              <KanbanColumn
                key={col.key}
                column={col}
                projectId={projectId}
                workflowId={project?.workflowId ?? undefined}
                tasks={tasksByColumn[col.key] ?? []}
                onOpenTask={onOpenTask}
              />
            ))}
          </div>
        </div>
        <DragOverlay>
          {activeTask ? <TaskCard task={activeTask} dragging /> : null}
        </DragOverlay>
      </DndContext>
    </div>
  )
}

interface KanbanColumnProps {
  column: BoardColumn
  projectId: string
  workflowId?: string
  tasks: Task[]
  onOpenTask: (taskId: string) => void
}

function KanbanColumn({ column, projectId, workflowId, tasks, onOpenTask }: KanbanColumnProps) {
  const [adding, setAdding] = useState(false)
  const { setNodeRef, isOver } = useDroppable({ id: column.key })

  return (
    <div
      ref={setNodeRef}
      className={`flex flex-col rounded-lg p-3 min-h-[240px] transition-all ${column.color} ${
        isOver ? 'ring-2 ring-primary/60' : ''
      }`}
      style={{ minWidth: 260 }}
    >
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-semibold">{column.label}</span>
        <Badge variant="secondary" className="text-xs">{tasks.length}</Badge>
      </div>
      <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        <div className="flex-1 space-y-2 min-h-[80px]">
          {tasks.map((t) => (
            <TaskCard key={t.id} task={t} onClick={() => onOpenTask(t.id)} />
          ))}
        </div>
      </SortableContext>

      {adding ? (
        <AddTaskForm
          projectId={projectId}
          workflowId={workflowId}
          column={column}
          onDone={() => setAdding(false)}
        />
      ) : (
        <button
          onClick={() => setAdding(true)}
          className="mt-2 flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          <Plus className="h-3 w-3" /> Add task
        </button>
      )}
    </div>
  )
}

function AddTaskForm({ projectId, workflowId, column, onDone }: {
  projectId: string
  workflowId?: string
  column: BoardColumn
  onDone: () => void
}) {
  const [title, setTitle] = useState('')
  const create = useCreateTask(projectId)

  const handleAdd = () => {
    if (!title.trim()) return
    create.mutate(
      {
        title: title.trim(),
        status: column.status,
        workflowId,
        workflowStateId: column.workflowStateId,
      },
      { onSuccess: onDone },
    )
  }

  return (
    <div className="mt-2 space-y-2">
      <Input
        autoFocus
        placeholder="Task title..."
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') handleAdd()
          if (e.key === 'Escape') onDone()
        }}
      />
      <div className="flex gap-2">
        <Button size="sm" onClick={handleAdd} isLoading={create.isPending}>Add</Button>
        <Button size="sm" variant="ghost" onClick={onDone}>Cancel</Button>
      </div>
    </div>
  )
}

export function BoardFilters({ value, onChange, members }: {
  value: { assigneeId?: string; search?: string }
  onChange: (v: { assigneeId?: string; search?: string }) => void
  members: Array<{ id: string; name: string | null }>
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Filter className="h-4 w-4" /> Filters
      </div>
      <Input
        placeholder="Search tasks..."
        value={value.search ?? ''}
        onChange={(e) => onChange({ ...value, search: e.target.value })}
        className="max-w-[220px]"
      />
      <Select
        value={value.assigneeId ?? ''}
        onValueChange={(assigneeId) =>
          onChange({ ...value, assigneeId: assigneeId || undefined })
        }
        placeholder="Assignee"
        className="w-[160px]"
        options={[
          ...members.map((m) => ({ value: m.id, label: m.name ?? 'Unnamed' })),
        ]}
      />
    </div>
  )
}

export function CreateTaskDialog({ projectId, projects, members, open, onClose }: {
  projectId?: string
  projects?: Array<{ id: string; name: string }>
  members: Array<{ id: string; name: string | null }>
  open: boolean
  onClose: () => void
}) {
  const [selectedProjectId, setSelectedProjectId] = useState(projectId ?? projects?.[0]?.id ?? '')
  const activeProjectId = projectId || selectedProjectId || projects?.[0]?.id || ''
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState('medium')
  const [assigneeId, setAssigneeId] = useState('')
  const [reviewerId, setReviewerId] = useState('')
  const [startDate, setStartDate] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [relatedDocIds, setRelatedDocIds] = useState<string[]>([])
  const [linkedDocsMeta, setLinkedDocsMeta] = useState<DocLinkSummary[]>([])
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [recurrenceRule, setRecurrenceRule] = useState<TaskRecurrenceRule>('none')
  const [checklistInput, setChecklistInput] = useState('')
  const [checklist, setChecklist] = useState<TaskChecklistItem[]>([])
  const create = useCreateTask(activeProjectId)

  const addChecklistItem = () => {
    if (!checklistInput.trim()) return
    setChecklist((prev) => [
      ...prev,
      { id: `${Date.now()}-${prev.length}`, label: checklistInput.trim(), done: false },
    ])
    setChecklistInput('')
  }

  const submit = () => {
    if (!title.trim() || !activeProjectId) return
    const mergedDocIds = Array.from(
      new Set([...relatedDocIds, ...extractMentionedDocIds(description)]),
    )
    create.mutate(
      {
        title: title.trim(),
        description: description || undefined,
        priority,
        assigneeId: assigneeId || undefined,
        reviewerId: reviewerId || undefined,
        startDate: startDate || undefined,
        dueDate: dueDate || undefined,
        recurrenceRule: recurrenceRule !== 'none' ? recurrenceRule : undefined,
        checklist: checklist.length ? checklist : undefined,
        relatedDocIds: mergedDocIds.length ? mergedDocIds : undefined,
      },
      {
        onSuccess: () => {
          setTitle('')
          setDescription('')
          setPriority('medium')
          setAssigneeId('')
          setReviewerId('')
          setStartDate('')
          setDueDate('')
          setRelatedDocIds([])
          setLinkedDocsMeta([])
          setRecurrenceRule('none')
          setChecklist([])
          setChecklistInput('')
          setShowAdvanced(false)
          onClose()
        },
      },
    )
  }

  return (
    <Dialog open={open} onClose={onClose} title="Buat Tugas Baru" size="lg">
      <div className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
        {!projectId && (projects?.length ?? 0) > 0 && (
          <FormField label="Proyek" required>
            <Select
              value={activeProjectId}
              onValueChange={setSelectedProjectId}
              placeholder="Pilih proyek"
              options={(projects ?? []).map((p) => ({ value: p.id, label: p.name }))}
            />
          </FormField>
        )}

        <FormField label="Judul Tugas" required>
          <Input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Apa yang perlu dikerjakan?"
          />
        </FormField>

        <FormField label="Deskripsi">
          <RichDescriptionEditor
            projectId={activeProjectId || undefined}
            value={description}
            onChange={setDescription}
            onDocLinked={(doc) => {
              setRelatedDocIds((prev) => (prev.includes(doc.id) ? prev : [...prev, doc.id]))
              setLinkedDocsMeta((prev) =>
                prev.some((d) => d.id === doc.id) ? prev : [...prev, doc],
              )
            }}
            placeholder="Tambahkan detail, catatan revisi, atau ketik @ untuk menghubungkan dokumen..."
            rows={3}
          />
        </FormField>

        <FormField label="Dokumen Terkait (Related Docs)">
          <DocLinkerField
            projectId={activeProjectId || undefined}
            selectedDocIds={relatedDocIds}
            linkedDocsMeta={linkedDocsMeta}
            returnTo={activeProjectId ? `/projects/${activeProjectId}` : '/tasks'}
            compact
            onChange={(ids, docs) => {
              setRelatedDocIds(ids)
              if (docs) setLinkedDocsMeta(docs)
            }}
          />
        </FormField>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="Prioritas">
            <Select
              value={priority}
              onValueChange={setPriority}
              options={[
                { value: 'low', label: 'Rendah' },
                { value: 'medium', label: 'Sedang' },
                { value: 'high', label: 'Tinggi' },
                { value: 'critical', label: 'Kritis' },
              ]}
            />
          </FormField>
          <FormField label="Penanggung Jawab (Assignee)">
            <Select
              value={assigneeId}
              onValueChange={setAssigneeId}
              placeholder="Belum ditugaskan"
              options={members.map((m) => ({ value: m.id, label: m.name ?? 'Unnamed' }))}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="Tanggal Mulai">
            <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </FormField>
          <FormField label="Tenggat (Due Date)">
            <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </FormField>
        </div>

        <div className="rounded-md border p-3 space-y-3">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="flex w-full items-center justify-between text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <span className="flex items-center gap-1.5">
              {showAdvanced ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
              Opsi Lanjutan (Reviewer, Jadwal Berulang, Checklist Dokumen)
            </span>
            {(recurrenceRule !== 'none' || checklist.length > 0 || reviewerId) && (
              <Badge variant="secondary" className="text-[10px]">Diatur</Badge>
            )}
          </button>

          {showAdvanced && (
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FormField label="Reviewer">
                  <Select
                    value={reviewerId}
                    onValueChange={setReviewerId}
                    placeholder="Tidak ada"
                    options={members.map((m) => ({ value: m.id, label: m.name ?? 'Unnamed' }))}
                  />
                </FormField>
                <FormField label="Jadwal Berulang">
                  <Select
                    value={recurrenceRule}
                    onValueChange={(v) => setRecurrenceRule(v as TaskRecurrenceRule)}
                    options={[
                      { value: 'none', label: 'Tidak berulang' },
                      { value: 'monthly', label: 'Bulanan (SPT Masa / Rutin)' },
                      { value: 'quarterly', label: 'Triwulan' },
                      { value: 'yearly', label: 'Tahunan (SPT Tahunan)' },
                    ]}
                  />
                </FormField>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">Checklist Awal</p>
                {checklist.length > 0 && (
                  <div className="space-y-1">
                    {checklist.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between rounded border px-2.5 py-1 text-xs"
                      >
                        <span>{item.label}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setChecklist((prev) => prev.filter((c) => c.id !== item.id))
                          }
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex gap-2">
                  <Input
                    value={checklistInput}
                    onChange={(e) => setChecklistInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        addChecklistItem()
                      }
                    }}
                    placeholder="Mis. Faktur Pajak / Lampiran"
                    className="h-8 text-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs"
                    disabled={!checklistInput.trim()}
                    onClick={addChecklistItem}
                  >
                    Tambah
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t pt-3">
          <Button variant="outline" onClick={onClose}>Batal</Button>
          <Button onClick={submit} isLoading={create.isPending}>Buat Tugas</Button>
        </div>
      </div>
    </Dialog>
  )
}