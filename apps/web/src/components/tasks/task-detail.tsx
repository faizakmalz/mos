'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  Calendar,
  Clock,
  ArrowRight,
  Trash2,
  Flag,
  Pencil,
  Check,
  X,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  MoreVertical,
} from 'lucide-react'
import { useTask, useSubtasks, useUpdateTask, useMoveTask, useDeleteTask, useCreateTask, useUpdateTaskStatus } from '@/hooks/use-tasks'
import { useComments, useCreateComment, useDeleteComment } from '@/hooks/use-comments'
import { useMembers } from '@/hooks/use-members'
import { useProject } from '@/hooks/use-projects'
import { useWorkflow } from '@/hooks/use-workflow'
import { useMe } from '@/hooks/use-auth'
import { useIsWorkspaceAdmin } from '@/hooks/use-workspace-admin'
import type { Task, TaskChecklistItem, TaskRecurrenceRule } from '@/lib/api/tasks'
import type { DocLinkSummary } from '@/lib/api/docs'
import { extractMentionedDocIds } from '@/lib/doc-mentions'
import { DocLinkerField } from '@/components/docs/doc-linker-field'
import { RichDescriptionEditor, RichDescriptionText } from '@/components/docs/rich-description'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Dialog } from '@/components/ui/dialog'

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
  /** Return route passed when opening linked docs. */
  returnTo?: string
  /** Called after destructive delete or drawer dismissal. */
  onClose?: () => void
  /** Notifies parent Sheet whether unsaved draft text exists. */
  onDirtyChange?: (dirty: boolean) => void
}

export function TaskDetail({
  taskId,
  projectId,
  showFullLink,
  returnTo,
  onClose,
  onDirtyChange,
}: TaskDetailProps) {
  const { data: task, isLoading } = useTask(taskId)
  const { data: subtasks } = useSubtasks(taskId)
  const { data: comments } = useComments(taskId)
  const { data: members } = useMembers()
  const { data: project } = useProject(projectId)
  const { data: workflow } = useWorkflow(project?.workflowId ?? '', {
    enabled: !!project?.workflowId,
  })
  const { data: me } = useMe()
  const { isAdmin } = useIsWorkspaceAdmin()
  const updateTask = useUpdateTask(taskId, projectId)
  const moveTask = useMoveTask(projectId)
  const deleteTask = useDeleteTask(projectId)
  const createComment = useCreateComment(taskId)
  const deleteComment = useDeleteComment(taskId)

  const [commentText, setCommentText] = useState('')
  const [checkLabel, setCheckLabel] = useState('')
  const [editingDesc, setEditingDesc] = useState(false)
  const [draftDesc, setDraftDesc] = useState('')
  const [titleValue, setTitleValue] = useState('')
  const [pendingDocIds, setPendingDocIds] = useState<string[]>([])
  const [pendingDocsMeta, setPendingDocsMeta] = useState<DocLinkSummary[]>([])
  const [dateError, setDateError] = useState<string | null>(null)
  const [actionsMenuOpen, setActionsMenuOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)

  useEffect(() => {
    if (task?.title !== undefined) setTitleValue(task.title)
  }, [task?.id, task?.title])

  const titleDirty = !!task && titleValue.trim().length > 0 && titleValue !== task.title
  const isDirty = editingDesc || titleDirty || commentText.trim().length > 0 || checkLabel.trim().length > 0

  useEffect(() => {
    onDirtyChange?.(isDirty)
    return () => onDirtyChange?.(false)
  }, [isDirty, onDirtyChange])

  if (isLoading) return <div className="flex justify-center py-16"><Spinner size="lg" /></div>
  if (!task) return <div className="py-16 text-center text-muted-foreground">Task not found</div>

  const docReturnPath = returnTo ?? `/projects/${projectId}`
  const canDeleteTask = isAdmin || (!!task.createdBy && !!me?.id && task.createdBy === me.id)
  const isSaving = updateTask.isPending || moveTask.isPending

  const memberName = (id: string | null) => {
    if (!id) return 'Unassigned'
    const m = members?.find((x) => x.id === id)
    return m?.profile?.name ?? 'Member'
  }

  const handleMove = (val: string) => {
    if (workflow?.states?.length) {
      const targetState = workflow.states.find((s) => s.id === val)
      if (targetState) {
        const mappedStatus =
          targetState.statusCategory ??
          (targetState.isFinal ? 'done' : targetState.isInitial ? 'todo' : 'in_progress')
        moveTask.mutate({ id: task.id, status: mappedStatus, workflowStateId: targetState.id })
        return
      }
    }
    moveTask.mutate({ id: task.id, status: val })
  }

  const workflowStatusOptions =
    workflow?.states?.length
      ? [...workflow.states]
          .sort((a, b) => a.position - b.position)
          .map((s) => ({ value: s.id, label: s.name }))
      : statusOptions

  const activeStatusValue =
    workflow?.states?.length
      ? (task.workflowStateId ??
        workflow.states.find(
          (s) =>
            (s.statusCategory ?? (s.isFinal ? 'done' : s.isInitial ? 'todo' : 'in_progress')) ===
            task.status,
        )?.id ??
        workflow.states[0].id)
      : task.status

  const confirmDeleteTask = () => {
    deleteTask.mutate(task.id, {
      onSuccess: () => {
        setDeleteDialogOpen(false)
        onClose?.()
      },
    })
  }

  const commitTitle = () => {
    const trimmed = titleValue.trim()
    if (!trimmed) {
      setTitleValue(task.title)
      return
    }
    if (trimmed !== task.title) {
      updateTask.mutate({ title: trimmed })
    }
  }

  const handleDateChange = (field: 'startDate' | 'dueDate', nextVal: string) => {
    const startVal = field === 'startDate' ? nextVal : (task.startDate?.slice(0, 10) ?? '')
    const dueVal = field === 'dueDate' ? nextVal : (task.dueDate?.slice(0, 10) ?? '')
    if (startVal && dueVal && dueVal < startVal) {
      setDateError('Tenggat tidak boleh lebih awal dari tanggal mulai.')
      return
    }
    setDateError(null)
    updateTask.mutate({ [field]: nextVal || null })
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {project && (
            <Badge variant="outline" className="text-xs font-normal">
              {project.name}
            </Badge>
          )}
          {isSaving ? (
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <Loader2 className="h-3 w-3 animate-spin" /> Menyimpan...
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-3 w-3" /> Tersimpan
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {task.updatedAt && (
            <span className="hidden sm:inline text-xs text-muted-foreground mr-1">
              Diperbarui {formatDate(task.updatedAt)}
            </span>
          )}
          {showFullLink && project && (
            <Link href={`/projects/${project.id}/tasks/${task.id}`}>
              <Button variant="outline" size="sm" className="h-8 text-xs">
                Halaman penuh <ArrowRight className="ml-1 h-3 w-3" />
              </Button>
            </Link>
          )}
          {canDeleteTask && (
            <div className="relative">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                aria-label="Opsi tugas lainnya"
                onClick={() => setActionsMenuOpen((v) => !v)}
              >
                <MoreVertical className="h-4 w-4" />
              </Button>
              {actionsMenuOpen && (
                <div className="absolute right-0 top-full z-20 mt-1 w-44 rounded-md border bg-background p-1 shadow-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setActionsMenuOpen(false)
                      setDeleteDialogOpen(true)
                    }}
                    className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-xs font-medium text-destructive hover:bg-destructive/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Hapus Tugas
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Title */}
      <div className="space-y-2">
        <p className="text-sm font-medium text-muted-foreground">Title</p>
        <input
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-base font-medium focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          value={titleValue}
          onChange={(e) => setTitleValue(e.target.value)}
          onBlur={commitTitle}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              commitTitle()
            }
          }}
        />
      </div>

      {/* Description */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-muted-foreground">Description</p>
          {!editingDesc && (
            <button
              type="button"
              onClick={() => {
                setDraftDesc(task.description ?? '')
                setPendingDocIds(task.relatedDocIds ?? [])
                setPendingDocsMeta(task.relatedDocs ?? [])
                setEditingDesc(true)
              }}
              className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <Pencil className="h-3 w-3" /> Edit
            </button>
          )}
        </div>
        {!editingDesc ? (
          <div className="rounded-md border bg-muted/20 p-3 min-h-[60px]">
            {task.description ? (
              <RichDescriptionText
                text={task.description}
                relatedDocs={task.relatedDocs}
                returnTo={docReturnPath}
              />
            ) : (
              <button
                type="button"
                onClick={() => {
                  setDraftDesc('')
                  setPendingDocIds(task.relatedDocIds ?? [])
                  setPendingDocsMeta(task.relatedDocs ?? [])
                  setEditingDesc(true)
                }}
                className="w-full text-left text-xs text-muted-foreground hover:text-foreground"
              >
                Klik Edit untuk menulis deskripsi atau menghubungkan dokumen dengan @...
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <RichDescriptionEditor
              projectId={projectId}
              value={draftDesc}
              onChange={setDraftDesc}
              onDocLinked={(doc) => {
                setPendingDocIds((prev) => (prev.includes(doc.id) ? prev : [...prev, doc.id]))
                setPendingDocsMeta((prev) =>
                  prev.some((d) => d.id === doc.id) ? prev : [...prev, doc],
                )
              }}
              rows={4}
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setEditingDesc(false)}
              >
                <X className="mr-1 h-3.5 w-3.5" /> Batal
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  const mergedDocIds = Array.from(
                    new Set([
                      ...(task.relatedDocIds ?? []),
                      ...pendingDocIds,
                      ...extractMentionedDocIds(draftDesc),
                    ]),
                  )
                  updateTask.mutate(
                    {
                      description: draftDesc.trim() || null,
                      relatedDocIds: mergedDocIds,
                      relatedDocs: pendingDocsMeta,
                    },
                    { onSuccess: () => setEditingDesc(false) },
                  )
                }}
              >
                <Check className="mr-1 h-3.5 w-3.5" /> Simpan
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Dokumen Terkait (Related Docs) */}
      <div className="space-y-2">
        <p className="text-sm font-medium text-muted-foreground">
          Dokumen Terkait ({task.relatedDocs?.length ?? task.relatedDocIds?.length ?? 0})
        </p>
        <DocLinkerField
          projectId={projectId}
          selectedDocIds={task.relatedDocIds ?? []}
          linkedDocsMeta={task.relatedDocs}
          returnTo={docReturnPath}
          compact
          onChange={(nextIds, nextDocs) => {
            updateTask.mutate({
              relatedDocIds: nextIds,
              ...(nextDocs ? { relatedDocs: nextDocs } : {}),
            })
          }}
        />
      </div>

      {/* Properties */}
      <div className="grid grid-cols-2 gap-4 rounded-lg border p-4">
        <Property label="Status">
          <Select
            value={activeStatusValue}
            onValueChange={handleMove}
            options={workflowStatusOptions}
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
            value={task.startDate ? task.startDate.slice(0, 10) : ''}
            onChange={(e) => handleDateChange('startDate', e.target.value)}
          />
        </Property>
        <Property label="Due date">
          <Input
            type="date"
            value={task.dueDate ? task.dueDate.slice(0, 10) : ''}
            onChange={(e) => handleDateChange('dueDate', e.target.value)}
          />
        </Property>
        {dateError && (
          <div className="col-span-2 flex items-center gap-1.5 rounded bg-destructive/10 px-2.5 py-1.5 text-xs text-destructive">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>{dateError}</span>
          </div>
        )}
        <Property label="Jadwal Berulang">
          <Select
            value={task.recurrenceRule ?? 'none'}
            onValueChange={(val) =>
              updateTask.mutate({ recurrenceRule: val as TaskRecurrenceRule })
            }
            options={[
              { value: 'none', label: 'Tidak berulang' },
              { value: 'monthly', label: 'Bulanan (SPT Masa / Rutin)' },
              { value: 'quarterly', label: 'Triwulan' },
              { value: 'yearly', label: 'Tahunan (SPT Tahunan)' },
            ]}
          />
        </Property>
      </div>

      {/* Checklist Dokumen / Tugas */}
      <div className="space-y-2">
        <p className="text-sm font-medium text-muted-foreground">
          Checklist Dokumen ({(task.checklist ?? []).filter((c) => c.done).length}/
          {(task.checklist ?? []).length})
        </p>
        <div className="space-y-1.5">
          {(task.checklist ?? []).map((item: TaskChecklistItem) => (
            <div key={item.id} className="flex items-center justify-between gap-2 rounded-md border px-3 py-1.5">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={item.done}
                  onChange={() => {
                    const next = (task.checklist ?? []).map((c) =>
                      c.id === item.id ? { ...c, done: !c.done } : c,
                    )
                    updateTask.mutate({ checklist: next })
                  }}
                />
                <span className={item.done ? 'line-through text-muted-foreground' : ''}>
                  {item.label}
                </span>
              </label>
              <button
                type="button"
                className="text-xs text-muted-foreground hover:text-destructive"
                onClick={() => {
                  const next = (task.checklist ?? []).filter((c) => c.id !== item.id)
                  updateTask.mutate({ checklist: next })
                }}
              >
                Hapus
              </button>
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          <Input
            placeholder="Tambah item checklist (mis. Faktur Pajak / NPWP)"
            value={checkLabel}
            onChange={(e) => setCheckLabel(e.target.value)}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!checkLabel.trim()}
            onClick={() => {
              const next: TaskChecklistItem[] = [
                ...(task.checklist ?? []),
                { id: `${Date.now()}`, label: checkLabel.trim(), done: false },
              ]
              updateTask.mutate({ checklist: next })
              setCheckLabel('')
            }}
          >
            Tambah
          </Button>
        </div>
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

      {canDeleteTask && (
        <div className="flex items-center justify-between rounded-md border border-destructive/20 bg-destructive/5 px-3 py-2">
          <div className="text-xs">
            <p className="font-medium text-destructive">Zona Berbahaya</p>
            <p className="text-muted-foreground">Hanya pemilik/admin/pembuat tugas yang dapat menghapus.</p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 text-xs border-destructive/30 text-destructive hover:bg-destructive hover:text-destructive-foreground"
            onClick={() => setDeleteDialogOpen(true)}
          >
            <Trash2 className="mr-1 h-3 w-3" /> Hapus Tugas
          </Button>
        </div>
      )}

      <DeleteTaskConfirmDialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        title={task.title}
        subtaskCount={subtasks?.length ?? 0}
        commentCount={comments?.length ?? 0}
        isPending={deleteTask.isPending}
        onConfirm={confirmDeleteTask}
      />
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

function DeleteTaskConfirmDialog({
  open,
  onClose,
  title,
  subtaskCount,
  commentCount,
  isPending,
  onConfirm,
}: {
  open: boolean
  onClose: () => void
  title: string
  subtaskCount: number
  commentCount: number
  isPending: boolean
  onConfirm: () => void
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="sm"
      title={
        <span className="flex items-center gap-2 text-destructive">
          <AlertTriangle className="h-4 w-4" /> Hapus Tugas
        </span>
      }
      description="Tindakan ini memindahkan tugas beserta seluruh aktivitasnya dari papan proyek."
    >
      <div className="space-y-4">
        <div className="rounded-md border bg-muted/40 p-3 text-xs space-y-1">
          <p className="font-semibold text-foreground">{title}</p>
          <p className="text-muted-foreground">
            {subtaskCount} subtugas · {commentCount} komentar akan ikut terarsip.
          </p>
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
            Batal
          </Button>
          <Button
            type="button"
            variant="destructive"
            isLoading={isPending}
            onClick={onConfirm}
          >
            Ya, Hapus Tugas
          </Button>
        </div>
      </div>
    </Dialog>
  )
}