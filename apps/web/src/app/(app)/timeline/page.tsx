'use client'
import { useMemo, useState } from 'react'
import { CalendarDays, Plus } from 'lucide-react'
import { useTimelineEvents, useCreateTimelineEvent, useUpdateTimelineStatus, useDeleteTimelineEvent } from '@/hooks/use-timeline'
import { useAllTasks } from '@/hooks/use-tasks'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { FormField } from '@/components/ui/form-field'
import { Dialog } from '@/components/ui/dialog'
import { EmptyState } from '@/components/shared/empty-state'
import { Spinner } from '@/components/ui/spinner'
import { Sheet } from '@/components/ui/sheet'
import { TimelineCalendar } from '@/components/timeline/timeline-calendar'
import { TaskDetail } from '@/components/tasks/task-detail'
import { cn } from '@/lib/utils'
import type { TimelineEvent } from '@/lib/api/timeline'
import type { Task } from '@/lib/api/tasks'

const EVENT_TYPES = ['milestone', 'deadline', 'review', 'kickoff', 'meeting', 'release', 'custom']
const STATUSES = ['scheduled', 'in_progress', 'completed', 'cancelled', 'delayed']

const statusVariant: Record<string, any> = {
  scheduled: 'secondary',
  in_progress: 'warning',
  completed: 'success',
  cancelled: 'destructive',
  delayed: 'destructive',
}

const typeColor: Record<string, string> = {
  milestone: 'bg-purple-100 text-purple-700',
  deadline: 'bg-red-100 text-red-700',
  review: 'bg-blue-100 text-blue-700',
  kickoff: 'bg-emerald-100 text-emerald-700',
  meeting: 'bg-amber-100 text-amber-700',
  release: 'bg-cyan-100 text-cyan-700',
  custom: 'bg-gray-100 text-gray-700',
}

export default function TimelinePage() {
  const [showCreate, setShowCreate] = useState(false)
  const [statusFilter, setStatusFilter] = useState('')
  const [view, setView] = useState<'list' | 'calendar'>('list')
  const [openTask, setOpenTask] = useState<{ taskId: string; projectId: string } | null>(null)
  const [taskDirty, setTaskDirty] = useState(false)
  const { data: events, isLoading } = useTimelineEvents(statusFilter ? { status: statusFilter } : undefined)
  const { data: allTasks } = useAllTasks()
  const create = useCreateTimelineEvent()

  const sorted = useMemo(() => {
    const items: Array<{ key: string; date: string; task?: Task; event?: TimelineEvent }> = [
      ...(events ?? []).map((e) => ({ key: `evt-${e.id}`, date: e.startDate ?? e.createdAt, event: e })),
      ...(allTasks ?? [])
        .filter((t) => {
          if (!statusFilter) return true
          if (statusFilter === 'done' || statusFilter === 'in_progress' || statusFilter === 'cancelled') {
            return t.status === statusFilter
          }
          return false
        })
        .map((t) => ({ key: `task-${t.id}`, date: t.startDate ?? t.dueDate ?? '', task: t })),
    ]
    return items
      .filter((i) => i.date)
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
  }, [events, allTasks, statusFilter])

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Timeline</h1>
          <p className="text-sm text-muted-foreground">Milestones, deadlines, events, and tasks</p>
        </div>
        <div className="flex items-center gap-3">
          <Select
            value={statusFilter}
            onValueChange={setStatusFilter}
            placeholder="All statuses"
            options={STATUSES.map((s) => ({ value: s, label: s.replace('_', ' ') }))}
            className="w-44"
          />
          <Button onClick={() => setShowCreate(true)}><Plus className="h-4 w-4 mr-1" />New Event</Button>
        </div>
      </div>

      {/* View toggle */}
      <div className="flex rounded-md border p-0.5 w-fit">
        {(['list', 'calendar'] as const).map((v) => (
          <button
            key={v}
            onClick={() => setView(v)}
            className={cn(
              'rounded px-4 py-1.5 text-sm capitalize transition-colors',
              view === v ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {v}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Spinner size="lg" /></div>
      ) : view === 'list' ? (
        sorted.length === 0 ? (
          <EmptyState icon={CalendarDays} title="No timeline events" description="Create milestones and deadlines to keep your team on track"
            action={<Button onClick={() => setShowCreate(true)}><Plus className="h-4 w-4 mr-1" />New Event</Button>} />
        ) : (
          <Card>
            <CardContent className="pt-4 space-y-2">
              {sorted.map((item) =>
                item.task ? (
                  <TaskRow
                    key={item.key}
                    task={item.task}
                    onClick={() =>
                      setOpenTask({ taskId: item.task!.id, projectId: item.task!.projectId })
                    }
                  />
                ) : item.event ? (
                  <TimelineRow key={item.key} event={item.event} />
                ) : null,
              )}
            </CardContent>
          </Card>
        )
      ) : (
        <Card>
          <CardContent className="pt-4">
            <TimelineCalendar
              events={sorted.filter((i): i is { event: TimelineEvent } & { key: string; date: string } => !!i.event).map((i) => i.event)}
              onSelectTask={(taskId, projectId) => setOpenTask({ taskId, projectId })}
            />
          </CardContent>
        </Card>
      )}

      {showCreate && (
        <CreateEventDialog
          open
          onClose={() => setShowCreate(false)}
          isPending={create.isPending}
          onSubmit={(d) => create.mutate(d as any, { onSuccess: () => setShowCreate(false) })}
        />
      )}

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
            returnTo="/timeline"
            showFullLink
            onClose={() => setOpenTask(null)}
            onDirtyChange={setTaskDirty}
          />
        )}
      </Sheet>
    </div>
  )
}

function TaskRow({ task, onClick }: { task: Task; onClick: () => void }) {
  const date = task.startDate ?? task.dueDate
  const statusColor: Record<string, string> = {
    backlog: 'bg-gray-100 text-gray-700',
    todo: 'bg-blue-100 text-blue-700',
    in_progress: 'bg-yellow-100 text-yellow-700',
    review: 'bg-purple-100 text-purple-700',
    done: 'bg-green-100 text-green-700',
    cancelled: 'bg-red-100 text-red-700',
  }
  return (
    <button
      onClick={onClick}
      className="flex w-full items-center justify-between gap-3 rounded-md border px-3 py-2.5 text-left transition-colors hover:border-primary/50"
    >
      <div className="flex items-center gap-3 min-w-0">
        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${statusColor[task.status] ?? 'bg-gray-400'}`} />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{task.title}</p>
          <p className="text-xs text-muted-foreground capitalize">
            task · {task.status.replace('_', ' ')}
            {date && ` · ${new Date(date).toLocaleDateString()}`}
          </p>
        </div>
      </div>
      <span className="shrink-0 text-xs text-muted-foreground">View →</span>
    </button>
  )
}

function TimelineRow({ event }: { event: TimelineEvent }) {
  const updateStatus = useUpdateTimelineStatus(event.id)
  const remove = useDeleteTimelineEvent()
  const date = event.startDate ? new Date(event.startDate).toLocaleDateString() : null

  return (
    <div className="flex items-center justify-between gap-3 rounded-md border px-3 py-2.5">
      <div className="flex items-center gap-3 min-w-0">
        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${typeColor[event.eventType] ?? 'bg-gray-400'}`} />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{event.title}</p>
          <p className="text-xs text-muted-foreground capitalize">
            {event.eventType}
            {event.status && ` · ${event.status.replace('_', ' ')}`}
            {date && ` · ${date}`}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <Badge variant={statusVariant[event.status] ?? 'secondary'} className="text-xs capitalize">
          {event.status?.replace('_', ' ')}
        </Badge>
        <Select
          value={event.status}
          onValueChange={(s) => updateStatus.mutate(s)}
          className="w-36"
          options={STATUSES.map((s) => ({ value: s, label: s.replace('_', ' ') }))}
        />
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => remove.mutate(event.id)} aria-label="Delete event">×</Button>
      </div>
    </div>
  )
}

function CreateEventDialog({ open, onClose, isPending, onSubmit }: {
  open: boolean
  onClose: () => void
  isPending: boolean
  onSubmit: (d: {
    title: string
    eventType: string
    startDate: string
    endDate?: string
    description?: string
    status?: string
  }) => void
}) {
  const [title, setTitle] = useState('')
  const [eventType, setEventType] = useState('milestone')
  const [status, setStatus] = useState('scheduled')
  const [description, setDescription] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  const submit = () => {
    if (!title.trim() || !startDate) return
    onSubmit({
      title: title.trim(),
      eventType,
      startDate,
      endDate: endDate || undefined,
      description: description || undefined,
      status,
    })
    setTitle('')
    setDescription('')
    setEndDate('')
    setStartDate('')
  }

  return (
    <Dialog open={open} onClose={onClose} title="New Timeline Event" size="lg">
      <div className="space-y-4">
        <FormField label="Title" required>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Product launch" />
        </FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Type">
            <Select
              value={eventType}
              onValueChange={setEventType}
              options={EVENT_TYPES.map((t) => ({ value: t, label: t.replace('_', ' ') }))}
            />
          </FormField>
          <FormField label="Status">
            <Select
              value={status}
              onValueChange={setStatus}
              options={STATUSES.map((s) => ({ value: s, label: s.replace('_', ' ') }))}
            />
          </FormField>
          <FormField label="Start date" required>
            <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </FormField>
          <FormField label="End date">
            <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </FormField>
        </div>
        <FormField label="Description">
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
        </FormField>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} isLoading={isPending}>Create Event</Button>
        </div>
      </div>
    </Dialog>
  )
}