'use client'
import { useState } from 'react'
import Link from 'next/link'
import {
  Calendar,
  Clock,
  ArrowRight,
  Trash2,
  Flag,
} from 'lucide-react'
import { useTask, useSubtasks, useUpdateTask, useMoveTask, useDeleteTask, useCreateTask, useUpdateTaskStatus } from '@/hooks/use-tasks'
import { useComments, useCreateComment, useDeleteComment } from '@/hooks/use-comments'
import { useMembers } from '@/hooks/use-members'
import { useProject } from '@/hooks/use-projects'
import type { Task } from '@/lib/api/tasks'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar } from '@/components/ui/avatar'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { formatDate } from '@/lib/utils'

const priorityOptions = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'critical', label: 'Critical' },
]

const statusOptions = [
  { value: 'backlog', label: 'Backlog' },
  { value: 'todo', label: 'To Do' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'review', label: 'Review' },
  { value: 'done', label: 'Done' },
  { value: 'cancelled', label: 'Cancelled' },
]

interface TaskDetailProps {
  taskId: string
  projectId: string
  /** Show a "View full detail" link (used in the drawer). */
  showFullLink?: boolean
}

export function TaskDetail({ taskId, projectId, showFullLink }: TaskDetailProps) {
  const { data: task, isLoading } = useTask(taskId)
  const { data: subtasks } = useSubtasks(taskId)
  const { data: comments } = useComments(taskId)
  const { data: members } = useMembers()
  const { data: project } = useProject(projectId)
  const updateTask = useUpdateTask(taskId, projectId)
  const moveTask = useMoveTask(projectId)
  const deleteTask = useDeleteTask(projectId)
  const createComment = useCreateComment(taskId)
  const deleteComment = useDeleteComment(taskId)

  const [commentText, setCommentText] = useState('')

  if (isLoading) return <div className="flex justify-center py-16"><Spinner size="lg" /></div>
  if (!task) return <div className="py-16 text-center text-muted-foreground">Task not found</div>

  const memberName = (id: string | null) => {
    if (!id) return 'Unassigned'
    const m = members?.find((x) => x.id === id)
    return m?.profile?.name ?? 'Member'
  }

  const handleMove = (status: string) =>
    moveTask.mutate({ id: task.id, status })

  const handleDelete = () => {
    if (!confirm('Delete this task?')) return
    deleteTask.mutate(task.id, { onSuccess: () => {} })
  }

  const submitComment = () => {
    if (!commentText.trim()) return
    createComment.mutate(commentText.trim(), {
      onSuccess: () => setCommentText(''),
    })
  }

  return (
    <div className="space-y-6">
      {/* Header actions */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {showFullLink && project && (
            <Link href={`/projects/${project.id}/tasks/${task.id}`}>
              <Button variant="outline" size="sm">
                Full detail <ArrowRight className="h-3 w-3" />
              </Button>
            </Link>
          )}
          <Button variant="destructive" size="sm" onClick={handleDelete}>
            <Trash2 className="h-3 w-3" /> Delete
          </Button>
        </div>
        {task.updatedAt && (
          <span className="text-xs text-muted-foreground">
            Updated {formatDate(task.updatedAt)}
          </span>
        )}
      </div>

      {/* Title */}
      <div className="space-y-2">
        <p className="text-sm font-medium text-muted-foreground">Title</p>
        <input
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-base font-medium focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          defaultValue={task.title}
          onBlur={(e) => {
            if (e.target.value !== task.title) updateTask.mutate({ title: e.target.value })
          }}
        />
      </div>

      {/* Description */}
      <div className="space-y-2">
        <p className="text-sm font-medium text-muted-foreground">Description</p>
        <Textarea
          defaultValue={task.description ?? ''}
          placeholder="Add a description..."
          onBlur={(e) => {
            if ((e.target.value || null) !== task.description) {
              updateTask.mutate({ description: e.target.value || null })
            }
          }}
        />
      </div>

      {/* Properties */}
      <div className="grid grid-cols-2 gap-4 rounded-lg border p-4">
        <Property label="Status">
          <Select
            value={task.status}
            onValueChange={handleMove}
            options={statusOptions}
          />
        </Property>
        <Property label="Priority">
          <Select
            value={task.priority}
            onValueChange={(priority) => updateTask.mutate({ priority: priority as Task['priority'] })}
            options={priorityOptions}
          />
        </Property>
        <Property label="Assignee">
          <Select
            value={task.assigneeId ?? ''}
            onValueChange={(assigneeId) => updateTask.mutate({ assigneeId: assigneeId || null })}
            placeholder="Unassigned"
            options={(members ?? []).map((m) => ({ value: m.id, label: m.profile?.name ?? 'Member' }))}
          />
        </Property>
        <Property label="Reviewer">
          <Select
            value={task.reviewerId ?? ''}
            onValueChange={(reviewerId) => updateTask.mutate({ reviewerId: reviewerId || null })}
            placeholder="None"
            options={(members ?? []).map((m) => ({ value: m.id, label: m.profile?.name ?? 'Member' }))}
          />
        </Property>
        <Property label="Start date">
          <Input
            type="date"
            defaultValue={task.startDate ? task.startDate.slice(0, 10) : ''}
            onChange={(e) => updateTask.mutate({ startDate: e.target.value || null })}
          />
        </Property>
        <Property label="Due date">
          <Input
            type="date"
            defaultValue={task.dueDate ? task.dueDate.slice(0, 10) : ''}
            onChange={(e) => updateTask.mutate({ dueDate: e.target.value || null })}
          />
        </Property>
      </div>

      {/* Subtasks */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-muted-foreground">
            Subtasks ({subtasks?.length ?? 0})
          </p>
          <AddSubtask parentTaskId={task.id} projectId={projectId} onAdded={() => {}} />
        </div>
        <div className="space-y-1">
          {subtasks?.map((st) => (
            <SubtaskRow key={st.id} subtask={st} projectId={projectId} />
          ))}
          {subtasks?.length === 0 && (
            <p className="text-sm text-muted-foreground">No subtasks yet.</p>
          )}
        </div>
      </div>

      {/* Comments */}
      <div className="space-y-3">
        <p className="text-sm font-medium text-muted-foreground">Comments</p>
        <div className="space-y-3">
          {comments?.map((c) => (
            <div key={c.id} className="rounded-md border p-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Avatar src={c.author?.avatarUrl} name={c.author?.name ?? undefined} size="xs" />
                  <span className="text-xs font-medium">{c.author?.name ?? 'Unknown'}</span>
                  <span className="text-xs text-muted-foreground">{formatDate(c.createdAt)}</span>
                </div>
                <button
                  onClick={() => deleteComment.mutate(c.id)}
                  className="text-xs text-muted-foreground hover:text-destructive"
                >
                  Delete
                </button>
              </div>
              <p className="mt-2 text-sm whitespace-pre-wrap">{c.content}</p>
            </div>
          ))}
          {comments?.length === 0 && (
            <p className="text-sm text-muted-foreground">No comments yet.</p>
          )}
        </div>
        <div className="space-y-2">
          <Textarea
            placeholder="Write a comment..."
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
          />
          <div className="flex justify-end">
            <Button size="sm" onClick={submitComment} isLoading={createComment.isPending}>
              Comment
            </Button>
          </div>
        </div>
      </div>

      {/* Meta */}
      <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <Calendar className="h-3 w-3" /> Created {formatDate(task.createdAt)}
        </span>
        <span className="flex items-center gap-1">
          <Clock className="h-3 w-3" /> Assignee: {memberName(task.assigneeId)}
        </span>
        <span className="flex items-center gap-1">
          <Flag className="h-3 w-3" /> Reviewer: {memberName(task.reviewerId)}
        </span>
      </div>
    </div>
  )
}

function Property({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      {children}
    </div>
  )
}

function SubtaskRow({ subtask, projectId }: { subtask: Task; projectId: string }) {
  const updateStatus = useUpdateTaskStatus(projectId)
  const deleteTask = useDeleteTask(projectId)

  const handleDelete = () => {
    if (!confirm('Delete this subtask?')) return
    deleteTask.mutate(subtask.id)
  }

  return (
    <div className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
      <span className="flex-1 truncate">{subtask.title}</span>
      <Select
        value={subtask.status}
        onValueChange={(status) => updateStatus.mutate({ id: subtask.id, status })}
        className="w-32"
        options={statusOptions}
      />
      <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={handleDelete} aria-label="Delete subtask">
        <Trash2 className="h-3.5 w-3.5" />
      </Button>
    </div>
  )
}

function AddSubtask({ parentTaskId, projectId, onAdded }: {
  parentTaskId: string
  projectId: string
  onAdded: () => void
}) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const create = useCreateTask(projectId)

  if (!open) {
    return (
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>+ Add</Button>
    )
  }

  const submit = () => {
    if (!title.trim()) return
    create.mutate(
      { title: title.trim(), parentTaskId },
      { onSuccess: () => { setTitle(''); setOpen(false); onAdded() } },
    )
  }

  return (
    <div className="flex items-center gap-2">
      <Input
        autoFocus
        size={20}
        className="h-8 w-48"
        placeholder="Subtask title..."
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') submit() }}
      />
      <Button size="sm" onClick={submit} isLoading={create.isPending}>Add</Button>
    </div>
  )
}