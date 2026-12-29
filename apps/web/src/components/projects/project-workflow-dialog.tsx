'use client'
import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, BellRing, Plus, ShieldCheck, Trash2, Zap, Sparkles } from 'lucide-react'
import type { Project } from '@/lib/api/projects'
import type {
  WorkflowAutoReviewer,
  WorkflowNotifyTarget,
  WorkflowState,
} from '@/lib/api/workflows'
import { useUpdateProject } from '@/hooks/use-projects'
import { useMembers, useRoles } from '@/hooks/use-members'
import {
  useAddWorkflowState,
  useCreateWorkflow,
  useRemoveWorkflowState,
  useUpdateWorkflowState,
  useWorkflow,
  useWorkflows,
} from '@/hooks/use-workflow'
import { Dialog } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Spinner } from '@/components/ui/spinner'

const CATEGORY_OPTIONS = [
  { value: 'backlog', label: 'Backlog (Antrean)' },
  { value: 'todo', label: 'To Do (Awal)' },
  { value: 'in_progress', label: 'In Progress (Berjalan)' },
  { value: 'review', label: 'Review / Persetujuan' },
  { value: 'done', label: 'Done (Selesai → 100%)' },
] as const

const NOTIFY_TARGET_OPTIONS: Array<{ value: WorkflowNotifyTarget; label: string }> = [
  { value: 'none', label: 'Tidak kirim notifikasi' },
  { value: 'team_lead', label: 'Notify Lead Divisi / PIC Proyek' },
  { value: 'role', label: 'Notify Role Workspace (mis. Finance)' },
  { value: 'assignee', label: 'Notify Pemilik Tugas (Assignee)' },
  { value: 'reviewer', label: 'Notify Reviewer' },
  { value: 'member', label: 'Notify Member Tertentu' },
]

const AUTO_REVIEWER_OPTIONS: Array<{ value: WorkflowAutoReviewer; label: string }> = [
  { value: 'none', label: 'Reviewer manual' },
  { value: 'team_lead', label: 'Auto-assign Lead Divisi / PIC' },
  { value: 'project_owner', label: 'Auto-assign Project Owner' },
]

const COLOR_OPTIONS = [
  { value: '', label: 'Otomatis' },
  { value: 'bg-gray-100 dark:bg-gray-800', label: 'Abu-abu' },
  { value: 'bg-blue-50 dark:bg-blue-950', label: 'Biru' },
  { value: 'bg-yellow-50 dark:bg-yellow-950', label: 'Kuning' },
  { value: 'bg-purple-50 dark:bg-purple-950', label: 'Ungu' },
  { value: 'bg-green-50 dark:bg-green-950', label: 'Hijau' },
  { value: 'bg-orange-50 dark:bg-orange-950', label: 'Oranye' },
]

const DEFAULT_CUSTOM_STATES = [
  { name: 'Backlog', statusCategory: 'backlog', position: 0, isInitial: false, isFinal: false, color: COLOR_OPTIONS[1].value },
  { name: 'To Do', statusCategory: 'todo', position: 1, isInitial: true, isFinal: false, color: COLOR_OPTIONS[2].value },
  { name: 'In Progress', statusCategory: 'in_progress', position: 2, isInitial: false, isFinal: false, color: COLOR_OPTIONS[3].value },
  {
    name: 'Review',
    statusCategory: 'review',
    position: 3,
    isInitial: false,
    isFinal: false,
    color: COLOR_OPTIONS[4].value,
    notifyTargetType: 'team_lead' as WorkflowNotifyTarget,
    autoAssignReviewer: 'team_lead' as WorkflowAutoReviewer,
  },
  { name: 'Done', statusCategory: 'done', position: 4, isInitial: false, isFinal: true, color: COLOR_OPTIONS[5].value },
]

export function ProjectWorkflowDialog({
  project,
  open,
  onClose,
}: {
  project: Project
  open: boolean
  onClose: () => void
}) {
  const updateProject = useUpdateProject(project.id)
  const createWorkflow = useCreateWorkflow()
  const { data: workspaceWorkflows } = useWorkflows('task')
  const { data: members } = useMembers()
  const { data: roles } = useRoles()
  const activeWfId = project.workflowId ?? ''
  const { data: workflow, isLoading } = useWorkflow(activeWfId, { enabled: !!activeWfId })
  const addState = useAddWorkflowState(activeWfId)
  const updateState = useUpdateWorkflowState(activeWfId)
  const removeState = useRemoveWorkflowState(activeWfId)

  const [newName, setNewName] = useState('')
  const [newCategory, setNewCategory] = useState<string>('in_progress')
  const [newColor, setNewColor] = useState<string>(COLOR_OPTIONS[2].value)
  const [creatingCustom, setCreatingCustom] = useState(false)

  const orderedStates = useMemo(
    () => [...(workflow?.states ?? [])].sort((a, b) => a.position - b.position),
    [workflow?.states],
  )

  const enableCustomForProject = async () => {
    setCreatingCustom(true)
    try {
      const res = await createWorkflow.mutateAsync({
        name: `Board: ${project.name}`.slice(0, 80),
        entityType: 'task',
        states: DEFAULT_CUSTOM_STATES,
      })
      const created = res.data.data
      await updateProject.mutateAsync({ workflowId: created.id })
    } finally {
      setCreatingCustom(false)
    }
  }

  const handleBindExisting = (workflowId: string) => {
    updateProject.mutate({ workflowId: workflowId || null })
  }

  const handleAddColumn = async () => {
    if (!newName.trim() || !activeWfId) return
    await addState.mutateAsync({
      name: newName.trim(),
      statusCategory: newCategory,
      color: newColor || undefined,
      position: orderedStates.length,
      isInitial: newCategory === 'todo' && !orderedStates.some((s) => s.isInitial),
      isFinal: newCategory === 'done',
    })
    setNewName('')
  }

  const handleSwapPosition = async (idx: number, delta: -1 | 1) => {
    const targetIdx = idx + delta
    if (targetIdx < 0 || targetIdx >= orderedStates.length) return
    const current = orderedStates[idx]
    const sibling = orderedStates[targetIdx]
    await Promise.all([
      updateState.mutateAsync({ stateId: current.id, data: { position: sibling.position } }),
      updateState.mutateAsync({ stateId: sibling.id, data: { position: current.position } }),
    ])
  }

  const stateCat = (s: WorkflowState) =>
    s.statusCategory ?? (s.isFinal ? 'done' : s.isInitial ? 'todo' : 'in_progress')

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      title={
        <span className="flex items-center gap-2">
          <Zap className="h-4 w-4 text-primary" /> Kustomisasi Status Workflow Board
        </span>
      }
      description="Atur nama kolom status, warna, dan pemetaan progres (%) khusus untuk proyek ini."
    >
      <div className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
        {(workspaceWorkflows?.length ?? 0) > 0 && (
          <div className="rounded-md border bg-muted/30 p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs">
              <p className="font-medium">Workflow Terpasang</p>
              <p className="text-muted-foreground">Pilih preset workspace atau gunakan default 5 kolom</p>
            </div>
            <select
              value={activeWfId}
              onChange={(e) => handleBindExisting(e.target.value)}
              className="h-8 rounded-md border border-input bg-background px-2.5 text-xs"
            >
              <option value="">Default Sistem (Backlog → Done)</option>
              {(workspaceWorkflows ?? []).map((wf) => (
                <option key={wf.id} value={wf.id}>
                  {wf.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {!activeWfId ? (
          <div className="rounded-lg border border-dashed p-5 text-center space-y-3">
            <p className="text-sm font-medium">
              Proyek ini masih memakai 5 kolom standar (Backlog, To Do, In Progress, Review, Done).
            </p>
            <p className="text-xs text-muted-foreground">
              Klik tombol di bawah untuk membuat workflow khusus proyek ini agar Anda bebas mengubah nama, menambah, atau mengatur urutan kolom tanpa memengaruhi proyek lain.
            </p>
            <Button
              type="button"
              isLoading={creatingCustom || updateProject.isPending}
              onClick={enableCustomForProject}
            >
              <Sparkles className="mr-1.5 h-4 w-4" /> Kustomisasi Status Proyek Ini
            </Button>
          </div>
        ) : isLoading ? (
          <div className="flex justify-center py-8">
            <Spinner />
          </div>
        ) : (
          <>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Kolom Status ({orderedStates.length})
                </span>
                {workflow && (
                  <Badge variant="outline" className="text-[11px]">
                    {workflow.name}
                  </Badge>
                )}
              </div>

              <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                {orderedStates.map((st, idx) => (
                  <div
                    key={st.id}
                    className="rounded-md border bg-background p-2.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          disabled={idx === 0 || updateState.isPending}
                          onClick={() => handleSwapPosition(idx, -1)}
                          aria-label="Geser naik"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          disabled={idx === orderedStates.length - 1 || updateState.isPending}
                          onClick={() => handleSwapPosition(idx, 1)}
                          aria-label="Geser turun"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </Button>
                      </div>

                      <Input
                        defaultValue={st.name}
                        className="h-8 flex-1 min-w-[140px] text-xs font-medium"
                        onBlur={(e) => {
                          const val = e.target.value.trim()
                          if (val && val !== st.name) {
                            updateState.mutate({ stateId: st.id, data: { name: val } })
                          }
                        }}
                      />

                      <select
                        value={stateCat(st)}
                        onChange={(e) => {
                          const nextCat = e.target.value
                          updateState.mutate({
                            stateId: st.id,
                            data: {
                              statusCategory: nextCat,
                              isFinal: nextCat === 'done',
                            },
                          })
                        }}
                        className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                      >
                        {CATEGORY_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>

                      <select
                        value={st.color ?? ''}
                        onChange={(e) =>
                          updateState.mutate({ stateId: st.id, data: { color: e.target.value } })
                        }
                        className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                      >
                        {COLOR_OPTIONS.map((opt) => (
                          <option key={opt.label} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        disabled={orderedStates.length <= 1 || removeState.isPending}
                        onClick={() => removeState.mutate(st.id)}
                        aria-label={`Hapus kolom ${st.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>

                    {/* Aturan Notifikasi & Auto-Review Team Lead */}
                    <div className="flex flex-wrap items-center gap-2 border-t pt-2 text-[11px] text-muted-foreground">
                      <label className="inline-flex items-center gap-1.5">
                        <BellRing className="h-3 w-3 text-primary" />
                        <select
                          aria-label={`Notifikasi saat masuk ${st.name}`}
                          value={st.notifyTargetType === 'project_owner' ? 'team_lead' : st.notifyTargetType ?? 'none'}
                          onChange={(e) => {
                            const nextTarget = e.target.value as WorkflowNotifyTarget
                            updateState.mutate({
                              stateId: st.id,
                              data: {
                                notifyTargetType: nextTarget,
                                notifyMemberId:
                                  nextTarget === 'member' ? st.notifyMemberId ?? null : null,
                                notifyRoleId:
                                  nextTarget === 'role' ? st.notifyRoleId ?? null : null,
                              },
                            })
                          }}
                          className="h-7 rounded border border-input bg-background px-2 text-[11px] text-foreground"
                        >
                          {NOTIFY_TARGET_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </label>

                      {st.notifyTargetType === 'role' && (
                        <select
                          aria-label={`Pilih role penerima notifikasi ${st.name}`}
                          value={st.notifyRoleId ?? ''}
                          onChange={(e) =>
                            updateState.mutate({
                              stateId: st.id,
                              data: { notifyRoleId: e.target.value || null },
                            })
                          }
                          className="h-7 rounded border border-input bg-background px-2 text-[11px] text-foreground"
                        >
                          <option value="">-- Pilih Role Workspace --</option>
                          {(roles ?? []).map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name}
                            </option>
                          ))}
                        </select>
                      )}

                      {st.notifyTargetType === 'member' && (
                        <select
                          aria-label={`Pilih member penerima notifikasi ${st.name}`}
                          value={st.notifyMemberId ?? ''}
                          onChange={(e) =>
                            updateState.mutate({
                              stateId: st.id,
                              data: { notifyMemberId: e.target.value || null },
                            })
                          }
                          className="h-7 rounded border border-input bg-background px-2 text-[11px] text-foreground"
                        >
                          <option value="">-- Pilih Member --</option>
                          {(members ?? []).map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.profile?.name ?? m.profileId}
                            </option>
                          ))}
                        </select>
                      )}

                      <label className="inline-flex items-center gap-1.5">
                        <ShieldCheck className="h-3 w-3 text-emerald-600" />
                        <select
                          aria-label={`Auto reviewer saat masuk ${st.name}`}
                          value={st.autoAssignReviewer ?? 'none'}
                          onChange={(e) =>
                            updateState.mutate({
                              stateId: st.id,
                              data: {
                                autoAssignReviewer: e.target.value as WorkflowAutoReviewer,
                              },
                            })
                          }
                          className="h-7 rounded border border-input bg-background px-2 text-[11px] text-foreground"
                        >
                          {AUTO_REVIEWER_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-md border bg-muted/30 p-3 space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Tambah Kolom Status Baru</p>
              <div className="flex flex-wrap gap-2">
                <Input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Mis. Survei Site / Revisi Klien / BAST"
                  className="h-8 flex-1 min-w-[160px] text-xs"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      handleAddColumn()
                    }
                  }}
                />
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                >
                  {CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <select
                  value={newColor}
                  onChange={(e) => setNewColor(e.target.value)}
                  className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                >
                  {COLOR_OPTIONS.map((opt) => (
                    <option key={opt.label} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  size="sm"
                  className="h-8 text-xs"
                  disabled={!newName.trim()}
                  isLoading={addState.isPending}
                  onClick={handleAddColumn}
                >
                  <Plus className="mr-1 h-3.5 w-3.5" /> Tambah
                </Button>
              </div>
            </div>
          </>
        )}

        <div className="flex justify-end border-t pt-3">
          <Button type="button" onClick={onClose}>
            Selesai
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
