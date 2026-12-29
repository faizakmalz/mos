'use client'
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronDown, ChevronRight, Sparkles, CheckSquare } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useWorkspaceStore } from '@/stores/workspace.store'
import { resolveVerticalMode } from '@/lib/vertical-presets'
import { useMe } from '@/hooks/use-auth'
import { useMembers, useTeams } from '@/hooks/use-members'
import { useWorkflows } from '@/hooks/use-workflow'
import { projectKeys, useCreateProject } from '@/hooks/use-projects'
import { docKeys, useUploadDoc } from '@/hooks/use-docs'
import { projectsApi } from '@/lib/api/projects'
import { tasksApi } from '@/lib/api/tasks'
import { portalApi } from '@/lib/api/portal'
import type { DocLinkSummary } from '@/lib/api/docs'
import { extractMentionedDocIds } from '@/lib/doc-mentions'
import {
  getTemplatesForMode,
  formatIdr,
  computeDatePlusDays,
  type ProjectTemplatePreset,
} from '@/lib/project-templates'
import { DOC_TEMPLATES, buildTemplateXlsxFile } from '@/lib/doc-templates'
import { Dialog } from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { DocLinkerField } from '@/components/docs/doc-linker-field'
import { RichDescriptionEditor } from '@/components/docs/rich-description'
import { cn } from '@/lib/utils'

interface CreateProjectModalProps {
  open: boolean
  onClose: () => void
}

export function CreateProjectModal({ open, onClose }: CreateProjectModalProps) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const currentWorkspace = useWorkspaceStore((s) => s.currentWorkspace)
  const mode = resolveVerticalMode(currentWorkspace?.industry)
  const templates = useMemo(() => getTemplatesForMode(mode), [mode])

  const { data: me } = useMe()
  const { data: members } = useMembers()
  const { data: teams } = useTeams()
  const { data: workflows } = useWorkflows('project')
  const createProject = useCreateProject()
  const uploadDoc = useUploadDoc()

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), [])
  const currentMemberId = useMemo(
    () => (members ?? []).find((m) => m.profileId === me?.id)?.id ?? '',
    [members, me?.id],
  )

  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('blank')
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [description, setDescription] = useState('')
  const [status, setStatus] = useState<'active' | 'planned' | 'draft'>('active')
  const [priority, setPriority] = useState<'low' | 'medium' | 'high' | 'critical'>('medium')
  const [isClientProject, setIsClientProject] = useState(true)
  const [clientName, setClientName] = useState('')
  const [clientContact, setClientContact] = useState('')
  const [budgetAmount, setBudgetAmount] = useState('')
  const [billedAmount, setBilledAmount] = useState('')
  const [ownerMemberId, setOwnerMemberId] = useState('')
  const [teamId, setTeamId] = useState('')
  const [workflowId, setWorkflowId] = useState('')
  const [startDate, setStartDate] = useState(todayIso)
  const [dueDate, setDueDate] = useState('')
  const [relatedDocIds, setRelatedDocIds] = useState<string[]>([])
  const [linkedDocsMeta, setLinkedDocsMeta] = useState<DocLinkSummary[]>([])

  // Progressive disclosure toggles
  const [showCommercial, setShowCommercial] = useState(mode === 'construction')
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [createStarterTasks, setCreateStarterTasks] = useState(true)
  const [enablePortal, setEnablePortal] = useState(false)
  const [revisionLimit, setRevisionLimit] = useState(2)
  const [createStarterRabDoc, setCreateStarterRabDoc] = useState(mode === 'construction')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!ownerMemberId && currentMemberId) {
      setOwnerMemberId(currentMemberId)
    }
  }, [currentMemberId, ownerMemberId])

  useEffect(() => {
    setShowCommercial(mode === 'construction')
    setCreateStarterRabDoc(mode === 'construction')
  }, [mode])

  const selectedTemplate: ProjectTemplatePreset | undefined = useMemo(
    () => templates.find((t) => t.id === selectedTemplateId),
    [templates, selectedTemplateId],
  )

  const applyTemplate = (tpl: ProjectTemplatePreset) => {
    setSelectedTemplateId(tpl.id)
    setStatus(tpl.defaultStatus)
    setPriority(tpl.defaultPriority)
    setIsClientProject(tpl.isClientProject)
    setEnablePortal(Boolean(tpl.suggestPortal))
    setRevisionLimit(tpl.defaultRevisionLimit ?? 2)
    setCreateStarterRabDoc(Boolean(tpl.suggestStarterRabDoc))
    setCreateStarterTasks(tpl.starterTasks.length > 0)
  }

  const numericBudget = budgetAmount ? Number(budgetAmount) : undefined
  const numericBilled = billedAmount ? Number(billedAmount) : undefined
  const billedPercent =
    numericBudget && numericBudget > 0 && numericBilled !== undefined
      ? Math.min(100, Math.round((numericBilled / numericBudget) * 100))
      : null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      setErrorMsg('Nama proyek wajib diisi.')
      return
    }
    setErrorMsg(null)
    setSubmitting(true)

    try {
      const mergedDocIds = Array.from(
        new Set([...relatedDocIds, ...extractMentionedDocIds(description)]),
      )

      const created = await createProject.mutateAsync({
        name: name.trim(),
        code: code.trim() || undefined,
        description: description.trim() || undefined,
        status,
        priority,
        clientName: isClientProject ? clientName.trim() || undefined : undefined,
        clientContact: isClientProject ? clientContact.trim() || undefined : undefined,
        budgetAmount:
          numericBudget !== undefined && Number.isFinite(numericBudget) && numericBudget >= 0
            ? numericBudget
            : undefined,
        billedAmount:
          numericBilled !== undefined && Number.isFinite(numericBilled) && numericBilled >= 0
            ? numericBilled
            : undefined,
        ownerMemberId: ownerMemberId || undefined,
        teamId: teamId || undefined,
        workflowId: workflowId || undefined,
        startDate: startDate || undefined,
        dueDate: dueDate || undefined,
        relatedDocIds: mergedDocIds.length ? mergedDocIds : undefined,
      })

      // Optional starter tasks from chosen template
      if (createStarterTasks && selectedTemplate?.starterTasks.length) {
        const baseStart = startDate || todayIso
        await Promise.all(
          selectedTemplate.starterTasks.map((st, idx) =>
            tasksApi.create({
              projectId: created.id,
              title: st.title,
              description: st.description,
              priority: st.priority,
              status: 'todo',
              assigneeId: ownerMemberId || undefined,
              startDate: baseStart,
              dueDate: computeDatePlusDays(baseStart, st.dueOffsetDays) || undefined,
              position: idx,
              recurrenceRule: st.recurrenceRule,
              checklist: st.checklist?.map((label, cIdx) => ({
                id: `${Date.now()}-${idx}-${cIdx}`,
                label,
                done: false,
              })),
            }),
          ),
        )
      }

      // Optional Client Portal auto-enable
      if (isClientProject && enablePortal) {
        await portalApi.createOrRotateLink(created.id, { revisionLimit }).catch(() => null)
      }

      // Optional Starter RAB .xlsx in Mode 3 Construction
      if (createStarterRabDoc) {
        const rabTpl = DOC_TEMPLATES.find((t) => t.id === 'xlsx-rab')
        if (rabTpl) {
          const rabTitle = `RAB - ${created.name}`.slice(0, 120)
          const rabFile = await buildTemplateXlsxFile({ ...rabTpl, defaultTitle: rabTitle })
          if (rabFile) {
            const uploaded = await uploadDoc.mutateAsync({
              data: { title: rabTitle, type: 'xlsx', projectId: created.id },
              file: rabFile,
            })
            const nextDocIds = Array.from(new Set([...mergedDocIds, uploaded.id]))
            await projectsApi.update(created.id, { relatedDocIds: nextDocIds }).catch(() => null)
          }
        }
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: projectKeys.all }),
        queryClient.invalidateQueries({ queryKey: docKeys.all }),
      ])

      onClose()
      router.push(`/projects/${created.id}`)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat proyek.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      title="Buat Proyek Baru"
      description="Atur ringkasan, dokumen rujukan, tim pelaksana, atau mulai dari template."
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Template Starter Selector */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-primary" /> Mulai dari Template
            </span>
            {selectedTemplate && selectedTemplate.starterTasks.length > 0 && (
              <span className="text-[11px] text-primary font-medium">
                +{selectedTemplate.starterTasks.length} tugas awal otomatis
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {templates.map((tpl) => {
              const active = selectedTemplateId === tpl.id
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => applyTemplate(tpl)}
                  className={cn(
                    'rounded-lg border p-2.5 text-left transition-all',
                    active
                      ? 'border-primary bg-primary/5 ring-1 ring-primary'
                      : 'hover:border-primary/40 hover:bg-muted/40',
                  )}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-semibold leading-tight">{tpl.label}</span>
                    {tpl.badge && (
                      <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                        {tpl.badge}
                      </Badge>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground line-clamp-2">
                    {tpl.description}
                  </p>
                </button>
              )
            })}
          </div>
        </div>

        {/* 1. Informasi Utama */}
        <div className="space-y-3 rounded-lg border p-3.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            1. Informasi Utama
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <FormField
                label={mode === 'tax' ? 'Nama Penugasan / Wajib Pajak' : 'Nama Proyek'}
                required
              >
                <Input
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={
                    mode === 'tax'
                      ? 'Kepatuhan Pajak Bulanan PT Maju'
                      : mode === 'construction'
                        ? 'Renovasi Interior Kantor Sudirman'
                        : 'Social Media Management Q1'
                  }
                />
              </FormField>
            </div>
            <FormField label={mode === 'tax' ? 'Kode / NPWP' : 'Kode Proyek'}>
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder={mode === 'tax' ? 'WP-01' : 'PRJ-01'}
              />
            </FormField>
          </div>

          <FormField label="Deskripsi & Referensi Dokumen">
            <RichDescriptionEditor
              value={description}
              onChange={setDescription}
              onDocLinked={(doc) => {
                setRelatedDocIds((prev) => (prev.includes(doc.id) ? prev : [...prev, doc.id]))
                setLinkedDocsMeta((prev) =>
                  prev.some((d) => d.id === doc.id) ? prev : [...prev, doc],
                )
              }}
              placeholder="Jelaskan ruang lingkup, deliverable, atau ketik @ untuk menyematkan dokumen brief/SOP/RAB..."
              rows={3}
            />
          </FormField>

          <FormField label="Dokumen Terkait (Related Docs)">
            <DocLinkerField
              selectedDocIds={relatedDocIds}
              linkedDocsMeta={linkedDocsMeta}
              onChange={(ids, docs) => {
                setRelatedDocIds(ids)
                if (docs) setLinkedDocsMeta(docs)
              }}
            />
          </FormField>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Status Awal">
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'active' | 'planned' | 'draft')}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
              >
                <option value="active">Aktif (Berjalan)</option>
                <option value="planned">Direncanakan</option>
                <option value="draft">Draft</option>
              </select>
            </FormField>
            <FormField label="Prioritas">
              <select
                value={priority}
                onChange={(e) =>
                  setPriority(e.target.value as 'low' | 'medium' | 'high' | 'critical')
                }
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
              >
                <option value="low">Rendah</option>
                <option value="medium">Sedang</option>
                <option value="high">Tinggi</option>
                <option value="critical">Kritis</option>
              </select>
            </FormField>
          </div>
        </div>

        {/* 2. Klien & Komersial */}
        <div className="space-y-3 rounded-lg border p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              2. Klien & Komersial
            </p>
            <div className="inline-flex rounded-md border p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setIsClientProject(true)}
                className={cn(
                  'rounded px-2.5 py-1 font-medium transition-colors',
                  isClientProject
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                Proyek Klien
              </button>
              <button
                type="button"
                onClick={() => setIsClientProject(false)}
                className={cn(
                  'rounded px-2.5 py-1 font-medium transition-colors',
                  !isClientProject
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                Proyek Internal
              </button>
            </div>
          </div>

          {isClientProject ? (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FormField label={mode === 'tax' ? 'Nama Klien / Entitas' : 'Nama Klien'}>
                  <Input
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="PT Maju Jaya"
                  />
                </FormField>
                <FormField label="Kontak PIC Klien (WA / Email)">
                  <Input
                    value={clientContact}
                    onChange={(e) => setClientContact(e.target.value)}
                    placeholder="62812... / pic@perusahaan.co.id"
                  />
                </FormField>
              </div>

              <button
                type="button"
                onClick={() => setShowCommercial((v) => !v)}
                className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                {showCommercial ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
                {mode === 'construction'
                  ? 'Nilai RAB & Termin Penagihan (Rp)'
                  : mode === 'tax'
                    ? 'Fee Jasa & Penagihan (opsional)'
                    : 'Nilai Kontrak / Anggaran (opsional)'}
              </button>

              {showCommercial && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-md bg-muted/30 p-3">
                  <FormField
                    label={
                      mode === 'construction'
                        ? 'Nilai RAB / Kontrak (Rp)'
                        : mode === 'tax'
                          ? 'Nilai Jasa / Retainer (Rp)'
                          : 'Nilai Kontrak (Rp)'
                    }
                  >
                    <Input
                      type="number"
                      min={0}
                      step={1000}
                      value={budgetAmount}
                      onChange={(e) => setBudgetAmount(e.target.value)}
                      placeholder="250000000"
                    />
                    {numericBudget !== undefined && Number.isFinite(numericBudget) && (
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        Preview: {formatIdr(numericBudget)}
                      </p>
                    )}
                  </FormField>
                  <FormField label="Sudah Ditagihkan / Termin Awal (Rp)">
                    <Input
                      type="number"
                      min={0}
                      step={1000}
                      value={billedAmount}
                      onChange={(e) => setBilledAmount(e.target.value)}
                      placeholder="75000000"
                    />
                    {numericBilled !== undefined && Number.isFinite(numericBilled) && (
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {formatIdr(numericBilled)}
                        {billedPercent !== null ? ` (${billedPercent}% dari nilai)` : ''}
                      </p>
                    )}
                  </FormField>
                </div>
              )}
            </>
          ) : (
            <p className="text-xs text-muted-foreground">
              Proyek internal untuk operasional, SOP, atau inisiatif tim — kolom klien dan Client Portal disembunyikan.
            </p>
          )}
        </div>

        {/* 3. Tim & Jadwal */}
        <div className="space-y-3 rounded-lg border p-3.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            3. Tim & Jadwal
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Penanggung Jawab (PIC)">
              <select
                value={ownerMemberId}
                onChange={(e) => setOwnerMemberId(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
              >
                <option value="">Belum ditentukan</option>
                {(members ?? []).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.profile?.name ?? 'Member'}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Tim Pelaksana">
              <select
                value={teamId}
                onChange={(e) => setTeamId(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
              >
                <option value="">Semua Tim / Umum</option>
                {(teams ?? []).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </FormField>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Tanggal Mulai">
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </FormField>
            <FormField label="Target Selesai (Due Date)">
              <Input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </FormField>
          </div>
        </div>

        {/* 4. Pengaturan Lanjutan & Otomatisasi */}
        <div className="rounded-lg border p-3.5 space-y-3">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="flex w-full items-center justify-between text-xs font-semibold uppercase tracking-wide text-muted-foreground hover:text-foreground"
          >
            <span className="flex items-center gap-1.5">
              {showAdvanced ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
              Pengaturan Lanjutan & Otomatisasi Starter
            </span>
            <span className="text-[11px] font-normal normal-case text-muted-foreground">
              {[
                enablePortal && isClientProject ? 'Portal Aktif' : null,
                createStarterRabDoc ? 'Auto RAB .xlsx' : null,
                createStarterTasks && selectedTemplate?.starterTasks.length
                  ? `${selectedTemplate.starterTasks.length} tugas awal`
                  : null,
              ]
                .filter(Boolean)
                .join(' · ') || 'Opsional'}
            </span>
          </button>

          {showAdvanced && (
            <div className="space-y-3 pt-1">
              {(workflows?.length ?? 0) > 0 && (
                <FormField label="Workflow Board">
                  <select
                    value={workflowId}
                    onChange={(e) => setWorkflowId(e.target.value)}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                  >
                    <option value="">Workflow Default Workspace</option>
                    {(workflows ?? []).map((wf) => (
                      <option key={wf.id} value={wf.id}>
                        {wf.name}
                      </option>
                    ))}
                  </select>
                </FormField>
              )}

              {isClientProject && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border px-3 py-2">
                  <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={enablePortal}
                      onChange={(e) => setEnablePortal(e.target.checked)}
                    />
                    Aktifkan link Client Portal otomatis
                  </label>
                  {enablePortal && (
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-muted-foreground">Kuota revisi:</span>
                      <Input
                        type="number"
                        min={1}
                        max={20}
                        value={revisionLimit}
                        onChange={(e) => setRevisionLimit(Number(e.target.value) || 2)}
                        className="h-7 w-16 text-xs"
                      />
                    </div>
                  )}
                </div>
              )}

              <label className="flex items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={createStarterRabDoc}
                  onChange={(e) => setCreateStarterRabDoc(e.target.checked)}
                />
                Buat file Template RAB (.xlsx) otomatis & tautkan ke proyek ini
              </label>

              {selectedTemplate && selectedTemplate.starterTasks.length > 0 && (
                <div className="space-y-2 rounded-md bg-muted/30 p-3">
                  <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={createStarterTasks}
                      onChange={(e) => setCreateStarterTasks(e.target.checked)}
                    />
                    Buat {selectedTemplate.starterTasks.length} Tugas Awal dari Template
                  </label>
                  {createStarterTasks && (
                    <ul className="space-y-1 pl-5 text-xs text-muted-foreground">
                      {selectedTemplate.starterTasks.map((st, idx) => (
                        <li key={idx} className="flex items-center gap-1.5">
                          <CheckSquare className="h-3 w-3 text-primary shrink-0" />
                          <span className="text-foreground font-medium">{st.title}</span>
                          {st.recurrenceRule && (
                            <Badge variant="outline" className="text-[10px] py-0 px-1">
                              {st.recurrenceRule}
                            </Badge>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {errorMsg && (
          <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {errorMsg}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 border-t pt-3">
          <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
            Batal
          </Button>
          <Button type="submit" isLoading={submitting}>
            Buat Proyek
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
