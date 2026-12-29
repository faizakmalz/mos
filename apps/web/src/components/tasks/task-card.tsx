'use client'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical, Calendar, MessageSquare, FileText } from 'lucide-react'
import { formatPlainDescriptionPreview } from '@/lib/doc-mentions'
import { cn } from '@/lib/utils'
import type { Task } from '@/lib/api/tasks'
import { Avatar } from '@/components/ui/avatar'

const priorityColor: Record<string, string> = {
  low: 'bg-gray-400',
  medium: 'bg-blue-400',
  high: 'bg-orange-400',
  critical: 'bg-red-500',
}

const priorityLabel: Record<string, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
}

interface TaskCardProps {
  task: Task
  onClick?: () => void
  commentCount?: number
  dragging?: boolean
}

export function TaskCard({ task, onClick, commentCount, dragging }: TaskCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
  })

  const overdue = task.dueDate && new Date(task.dueDate).getTime() < Date.now() && task.status !== 'done'

  // dnd-kit claims onKeyDown (space lifts the card for keyboard dragging), so the
  // open-on-Enter handler is composed with it rather than spread over the top.
  // Space is deliberately left to dnd-kit: opening the task there would make the
  // card undraggable by keyboard.
  const { onKeyDown: onSortKeyDown, ...sortListeners } = listeners ?? {}

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    onSortKeyDown?.(event)
    if (event.key === 'Enter' && onClick) {
      event.preventDefault()
      onClick()
    }
  }

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      {...attributes}
      {...sortListeners}
      onClick={onClick}
      onKeyDown={handleKeyDown}
      role="button"
      tabIndex={0}
      aria-label={`Open task ${task.title}`}
      className={cn(
        'group relative rounded-md border bg-background p-3 shadow-sm space-y-2 cursor-grab active:cursor-grabbing hover:border-primary/50 transition-colors',
        isDragging && 'opacity-50 ring-2 ring-primary',
        dragging && 'z-50',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium leading-snug">{task.title}</p>
        <span
          className={cn('mt-1 h-2 w-2 rounded-full shrink-0', priorityColor[task.priority])}
          title={`${priorityLabel[task.priority] ?? task.priority} priority`}
        />
      </div>

      {task.description && (
        <p className="line-clamp-2 text-xs text-muted-foreground">
          {formatPlainDescriptionPreview(task.description)}
        </p>
      )}

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {task.dueDate && (
            <span className={cn('flex items-center gap-1', overdue && 'text-destructive')}>
              <Calendar className="h-3 w-3" />
              {new Date(task.dueDate).toLocaleDateString()}
            </span>
          )}
          {(task.relatedDocs?.length ?? task.relatedDocIds?.length ?? 0) > 0 && (
            <span className="flex items-center gap-1" title="Dokumen terkait">
              <FileText className="h-3 w-3" />
              {task.relatedDocs?.length ?? task.relatedDocIds?.length}
            </span>
          )}
          {typeof commentCount === 'number' && commentCount > 0 && (
            <span className="flex items-center gap-1">
              <MessageSquare className="h-3 w-3" />
              {commentCount}
            </span>
          )}
        </div>
        {task.assignee && (
          <Avatar src={task.assignee.avatarUrl} name={task.assignee.name ?? undefined} size="xs" />
        )}
      </div>

      <GripVertical className="absolute right-1 top-1 h-3 w-3 text-muted-foreground/40 opacity-0 transition-opacity group-hover:opacity-100" />
    </div>
  )
}