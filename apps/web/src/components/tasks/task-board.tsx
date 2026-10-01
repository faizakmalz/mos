'use client'
import { useMemo, useState } from 'react'
import {
  DndContext,
  closestCorners,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { Plus, Filter } from 'lucide-react'
import { useTasks, useCreateTask, useMoveTask } from '@/hooks/use-tasks'
import { useProject } from '@/hooks/use-projects'
import { useWorkflow } from '@/hooks/use-workflow'
import type { Task } from '@/lib/api/tasks'
import { TaskCard } from './task-card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Dialog } from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { Textarea } from '@/components/ui/textarea'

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

export function TaskBoard({ projectId, filters, onOpenTask }: TaskBoardProps) {
  const { data: project } = useProject(projectId)
  const { data: workflow } = useWorkflow(project?.workflowId ?? '', {
    enabled: !!project?.workflowId,
  })
  const moveTask = useMoveTask(projectId)

  const columns: BoardColumn[] = useMemo(() => {
    if (workflow?.states?.length) {
      return workflow.states
        .slice()
        .sort((a, b) => a.position - b.position)
        .map((s, i) => ({
          key: s.id,
          status: s.name.toLowerCase().replace(/\s+/g, '_'),
          label: s.name,
          color: stateColors[i % stateColors.length],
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
      const col = columns.find((c) => c.workflowStateId
        ? task.workflowStateId === c.workflowStateId
        : task.status === c.status)
      if (col) map[col.key].push(task)
    }
    for (const col of columns) {
      map[col.key].sort((a, b) => a.position - b.position)
    }
    return map
  }, [tasks, columns])

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  )

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return

    const activeId = String(active.id)
    const overId = String(over.id)

    const task = tasks?.find((t) => t.id === activeId)
    if (!task) return

    // Determine the destination column and target position.
    let destCol: BoardColumn | undefined
    let destIndex = 0

    for (const col of columns) {
      const colTasks = tasksByColumn[col.key]
      const overIdx = colTasks.findIndex((t) => t.id === overId)
      if (overIdx >= 0) {
        destCol = col
        destIndex = overIdx
        break
      }
      if (col.key === overId) {
        destCol = col
        destIndex = colTasks.length
      }
    }
    if (!destCol) return

    const moving = task.status !== destCol.status || task.position !== destIndex
    if (!moving && task.workflowStateId === destCol.workflowStateId) return

    moveTask.mutate({
      id: task.id,
      status: destCol.status,
      workflowStateId: destCol.workflowStateId,
      position: destIndex,
    })
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={handleDragEnd}>
      <div className="overflow-x-auto pb-4">
        <div className="flex gap-4" style={{ minWidth: 'max-content' }}>
          {columns.map((col) => (
            <KanbanColumn
              key={col.key}
              column={col}
              projectId={projectId}
              tasks={tasksByColumn[col.key] ?? []}
              onOpenTask={onOpenTask}
            />
          ))}
        </div>
      </div>
    </DndContext>
  )
}

interface KanbanColumnProps {
  column: BoardColumn
  projectId: string
  tasks: Task[]
  onOpenTask: (taskId: string) => void
}

function KanbanColumn({ column, projectId, tasks, onOpenTask }: KanbanColumnProps) {
  const [adding, setAdding] = useState(false)
  const create = useCreateTask(projectId)

  return (
    <div
      className={`flex flex-col rounded-lg p-3 min-h-[200px] ${column.color}`}
      style={{ minWidth: 260 }}
    >
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-semibold">{column.label}</span>
        <Badge variant="secondary" className="text-xs">{tasks.length}</Badge>
      </div>
      <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        <div className="flex-1 space-y-2">
          {tasks.map((t, i) => (
            <TaskCard key={t.id} task={t} index={i} onClick={() => onOpenTask(t.id)} />
          ))}
        </div>
      </SortableContext>

      {adding ? (
        <AddTaskForm
          projectId={projectId}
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

function AddTaskForm({ projectId, column, onDone }: {
  projectId: string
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

export function CreateTaskDialog({ projectId, members, open, onClose }: {
  projectId: string
  members: Array<{ id: string; name: string | null }>
  open: boolean
  onClose: () => void
}) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState('medium')
  const [assigneeId, setAssigneeId] = useState('')
  const [dueDate, setDueDate] = useState('')
  const create = useCreateTask(projectId)

  const submit = () => {
    if (!title.trim()) return
    create.mutate(
      {
        title: title.trim(),
        description: description || undefined,
        priority,
        assigneeId: assigneeId || undefined,
        dueDate: dueDate || undefined,
      },
      {
        onSuccess: () => {
          setTitle('')
          setDescription('')
          setPriority('medium')
          setAssigneeId('')
          setDueDate('')
          onClose()
        },
      },
    )
  }

  return (
    <Dialog open={open} onClose={onClose} title="New Task" size="md">
      <div className="space-y-4">
        <FormField label="Title" required>
          <Input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What needs to be done?"
          />
        </FormField>
        <FormField label="Description">
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add details..."
          />
        </FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Priority">
            <Select
              value={priority}
              onValueChange={setPriority}
              options={[
                { value: 'low', label: 'Low' },
                { value: 'medium', label: 'Medium' },
                { value: 'high', label: 'High' },
                { value: 'critical', label: 'Critical' },
              ]}
            />
          </FormField>
          <FormField label="Assignee">
            <Select
              value={assigneeId}
              onValueChange={setAssigneeId}
              placeholder="Unassigned"
              options={members.map((m) => ({ value: m.id, label: m.name ?? 'Unnamed' }))}
            />
          </FormField>
        </div>
        <FormField label="Due date">
          <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        </FormField>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} isLoading={create.isPending}>Create Task</Button>
        </div>
      </div>
    </Dialog>
  )
}