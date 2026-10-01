'use client'
import { useMemo } from 'react'
import { Flag, User } from 'lucide-react'
import { useTasks } from '@/hooks/use-tasks'
import { Badge } from '@/components/ui/badge'
import { Avatar } from '@/components/ui/avatar'
import { Spinner } from '@/components/ui/spinner'
import { formatDate } from '@/lib/utils'
import type { Task } from '@/lib/api/tasks'

const priorityOrder: Record<string, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
}

const statusVariant: Record<string, any> = {
  backlog: 'outline',
  todo: 'secondary',
  in_progress: 'warning',
  review: 'default',
  done: 'success',
  cancelled: 'destructive',
}

const priorityColor: Record<string, string> = {
  critical: 'text-destructive',
  high: 'text-orange-500',
  medium: 'text-yellow-600',
  low: 'text-muted-foreground',
}

interface TaskListProps {
  projectId: string
  filters: { assigneeId?: string; search?: string }
  onOpenTask: (taskId: string) => void
}

export function TaskList({ projectId, filters, onOpenTask }: TaskListProps) {
  const { data: tasks, isLoading } = useTasks(projectId, {
    assigneeId: filters.assigneeId,
    search: filters.search || undefined,
  })

  const sorted = useMemo(() => {
    return [...(tasks ?? [])].sort((a, b) => {
      const pa = priorityOrder[a.priority] ?? 99
      const pb = priorityOrder[b.priority] ?? 99
      if (pa !== pb) return pa - pb
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    })
  }, [tasks])

  if (isLoading) return <div className="flex justify-center py-12"><Spinner size="lg" /></div>

  if (sorted.length === 0) {
    return (
      <div className="rounded-lg border py-12 text-center text-sm text-muted-foreground">
        No tasks match the current filters.
      </div>
    )
  }

  return (
    <div className="rounded-lg border overflow-hidden">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-muted-foreground text-xs uppercase tracking-wide">
          <tr>
            <th className="px-4 py-3 text-left w-8" />
            <th className="px-4 py-3 text-left">Task</th>
            <th className="px-4 py-3 text-left">Status</th>
            <th className="px-4 py-3 text-left">Priority</th>
            <th className="px-4 py-3 text-left">Assignee</th>
            <th className="px-4 py-3 text-left">Due</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {sorted.map((t) => (
            <TaskRow key={t.id} task={t} onClick={() => onOpenTask(t.id)} />
          ))}
        </tbody>
      </table>
    </div>
  )
}

function TaskRow({ task, onClick }: { task: Task; onClick: () => void }) {
  const dueDate = task.dueDate ? new Date(task.dueDate) : null
  const isOverdue = dueDate && dueDate < new Date()

  return (
    <tr onClick={onClick} className="cursor-pointer hover:bg-muted/30 transition-colors">
      <td className="px-4 py-2.5">
        {task.parentTaskId && (
          <span title="Subtask" className="text-muted-foreground text-xs">└</span>
        )}
      </td>
      <td className="px-4 py-2.5">
        <div className="flex items-center gap-2">
          {task.parentTaskId && (
            <span className="text-[10px] uppercase text-muted-foreground bg-muted rounded px-1 py-0.5">subtask</span>
          )}
          <p className="font-medium">{task.title}</p>
        </div>
      </td>
      <td className="px-4 py-2.5">
        <Badge variant={statusVariant[task.status] ?? 'secondary'} className="text-xs capitalize">
          {task.status.replace('_', ' ')}
        </Badge>
      </td>
      <td className="px-4 py-2.5">
        <span className={`flex items-center gap-1 text-xs ${priorityColor[task.priority] ?? ''}`}>
          <Flag className="h-3 w-3" />
          <span className="capitalize">{task.priority}</span>
        </span>
      </td>
      <td className="px-4 py-2.5">
        {task.assignee ? (
          <div className="flex items-center gap-2">
            <Avatar name={task.assignee.name ?? undefined} size="xs" />
            <span className="text-xs">{task.assignee.name ?? 'Unnamed'}</span>
          </div>
        ) : (
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <User className="h-3 w-3" /> Unassigned
          </span>
        )}
      </td>
      <td className="px-4 py-2.5 text-xs">
        {dueDate ? (
          <span className={isOverdue ? 'text-destructive font-medium' : 'text-muted-foreground'}>
            {task.dueDate && formatDate(task.dueDate)}
            {isOverdue && ' · overdue'}
          </span>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </td>
    </tr>
  )
}