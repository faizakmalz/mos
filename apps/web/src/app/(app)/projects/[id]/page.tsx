'use client'
import { useMemo, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import {
  Plus,
  NotebookPen,
  FileText,
  Pencil,
  Check,
  X,
  Zap,
  CalendarDays,
  Columns3,
  ListChecks,
  Wallet,
  Globe,
  Clock,
  ArrowUpRight,
  FileSpreadsheet,
  Target,
} from 'lucide-react'
import { useProject, useUpdateProject } from '@/hooks/use-projects'
import { useProjectMetrics, useSchedule } from '@/hooks/use-dashboard'
import { useGoals } from '@/hooks/use-goals'
import { useProjectInsight } from '@/hooks/use-ai'
import { useMembers, useMyPermissions } from '@/hooks/use-members'
import { useDocs } from '@/hooks/use-docs'
import { useNotes } from '@/hooks/use-notes'
import type { DocLinkSummary } from '@/lib/api/docs'
import { extractMentionedDocIds } from '@/lib/doc-mentions'
import { cn, formatDate } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Spinner } from '@/components/ui/spinner'
import { Sheet } from '@/components/ui/sheet'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { DocLinkChipList, DocLinkerField } from '@/components/docs/doc-linker-field'
import { RichDescriptionEditor, RichDescriptionText } from '@/components/docs/rich-description'
import { DocsPage } from '@/components/docs/docs-page'
import { ScheduleCalendar } from '@/components/schedule/schedule-calendar'
import { TaskBoard, BoardFilters, CreateTaskDialog } from '@/components/tasks/task-board'
import { TaskList } from '@/components/tasks/task-list'
import { TaskDetail } from '@/components/tasks/task-detail'
import { ProjectActivity } from '@/components/project/project-activity'
import { ProjectPortalCard } from '@/components/portal/project-portal-card'
import { ProjectBudgetCard } from '@/components/projects/project-budget-card'
import { ProjectShortcutsPanel } from '@/components/projects/project-shortcuts-panel'
import { ProjectWorkflowDialog } from '@/components/projects/project-workflow-dialog'
import { ProjectNotesTab } from '@/components/projects/project-notes-tab'

type ProjectTab = 'overview' | 'calendar' | 'docs' | 'notes' | 'finance' | 'portal'
type OperationalView = 'board' | 'list'

export default function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { data: project, isLoading } = useProject(id)
  const updateProject = useUpdateProject(id)
  const { data: metrics } = useProjectMetrics(id)
  const { data: schedule } = useSchedule({ projectId: id })
  const { data: insight } = useProjectInsight(id)
  const { data: members } = useMembers()
  const { data: projectDocs } = useDocs({ scope: 'project', projectId: id, archived: false })
  const { data: projectNotes } = useNotes({ scope: 'project', projectId: id, archived: false })
  const { hasPermission } = useMyPermissions()
  const canEditProject = hasPermission('project.update')
  const canCreateTask = hasPermission('task.create')
  const canManageWorkflow =
    hasPermission('workflow.create') || hasPermission('workflow.update') || canEditProject

  const [activeTab, setActiveTab] = useState<ProjectTab>('overview')
  const [filters, setFilters] = useState<{ assigneeId?: string; search?: string }>({})
  const [openTaskId, setOpenTaskId] = useState<string | null>(null)
  const [taskDirty, setTaskDirty] = useState(false)
  const [showCreate, setShowCreate] = useState(false)
  const [showWorkflowConfig, setShowWorkflowConfig] = useState(false)
  const [opView, setOpView] = useState<OperationalView>('board')
  const [editingBrief, setEditingBrief] = useState(false)
  const [draftDesc, setDraftDesc] = useState('')
  const [draftDocIds, setDraftDocIds] = useState<string[]>([])
  const [draftDocsMeta, setDraftDocsMeta] = useState<DocLinkSummary[]>([])

  const upcomingSchedule = useMemo(
    () =>
      (schedule ?? [])
        .filter((item) => item.end || item.start)
        .filter((item) => item.status !== 'done' && item.status !== 'completed')
        .sort(
          (a, b) =>
            new Date(a.end ?? a.start ?? 0).getTime() -
            new Date(b.end ?? b.start ?? 0).getTime(),
        )
        .slice(0, 6),
    [schedule],
  )

  const xlsxDocs = useMemo(
    () => (projectDocs ?? []).filter((d) => d.type === 'xlsx'),
    [projectDocs],
  )

  if (isLoading) return <div className="flex justify-center py-20"><Spinner size="lg" /></div>
  if (!project) return <div className="text-center py-20 text-muted-foreground">Project not found</div>

  const memberOptions = (members ?? []).map((m) => ({
    id: m.id,
    name: m.profile?.name ?? 'Member',
  }))

  const returnTo = `/projects/${id}`
  const progressPct = Math.max(
    0,
    Math.min(100, Math.round(Number(metrics?.progress ?? project.progress) || 0)),
  )

  const startEditBrief = () => {
    setDraftDesc(project.description ?? '')
    setDraftDocIds(project.relatedDocIds ?? [])
    setDraftDocsMeta(project.relatedDocs ?? [])
    setEditingBrief(true)
  }

  const saveBrief = () => {
    const mergedDocIds = Array.from(
      new Set([...draftDocIds, ...extractMentionedDocIds(draftDesc)]),
    )
    updateProject.mutate(
      {
        description: draftDesc.trim() || null,
        relatedDocIds: mergedDocIds,
      },
      { onSuccess: () => setEditingBrief(false) },
    )
  }

  const renderCalendarShortcut = () => (
    <Card className="shadow-xs">
      <CardHeader className="pb-2.5">
        <CardTitle className="text-sm flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5">
            <CalendarDays className="h-4 w-4 text-primary" /> Shortcut Kalender &amp; Tenggat Terdekat
          </span>
          <button
            type="button"
            onClick={() => setActiveTab('calendar')}
            className="text-xs font-medium text-primary hover:underline shrink-0"
          >
            Buka Kalender Penuh →
          </button>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {upcomingSchedule.length === 0 ? (
          <div className="flex items-center justify-between gap-2 py-1 text-xs text-muted-foreground">
            <span>Belum ada tenggat tugas atau milestone terjadwal.</span>
            <button
              type="button"
              onClick={() => setActiveTab('calendar')}
              className="text-primary hover:underline shrink-0"
            >
              Lihat Kalender
            </button>
          </div>
        ) : (
          <ul className="divide-y">
            {upcomingSchedule.slice(0, 5).map((item) => {
              const targetDate = item.end ?? item.start
              const overdue = targetDate && new Date(targetDate).getTime() < Date.now()
              return (
                <li
                  key={`${item.kind}-${item.id}`}
                  className="flex items-center justify-between gap-2 py-2 text-xs"
                >
                  {item.kind === 'task' ? (
                    <button
                      type="button"
                      onClick={() => setOpenTaskId(item.id)}
                      className="truncate font-medium text-left hover:text-primary hover:underline"
                    >
                      {item.title}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setActiveTab('calendar')}
                      className="truncate font-medium text-left hover:text-primary hover:underline"
                    >
                      {item.title}
                    </button>
                  )}
                  <Badge
                    variant={overdue ? 'destructive' : 'secondary'}
                    className="shrink-0 text-[10px]"
                  >
                    {targetDate ? formatDate(targetDate) : '—'}
                    {overdue ? ' · Telat' : ''}
                  </Badge>
                </li>
              )
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  )

  const renderCalendarPanel = (showUpcomingAgenda: boolean) => (
    <div className={cn('grid grid-cols-1 gap-5', showUpcomingAgenda && 'xl:grid-cols-12')}>
      <Card className={cn('shadow-xs', showUpcomingAgenda && 'xl:col-span-8')}>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-primary" /> Kalender Operasional Proyek
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ScheduleCalendar
            items={schedule ?? []}
            onSelectItem={(item) => {
              if (item.kind === 'task') setOpenTaskId(item.id)
            }}
          />
        </CardContent>
      </Card>

      {showUpcomingAgenda && (
        <Card className="shadow-xs xl:col-span-4 h-fit">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary" /> Tenggat Terdekat Proyek
            </CardTitle>
          </CardHeader>
          <CardContent>
            {upcomingSchedule.length === 0 ? (
              <p className="text-xs text-muted-foreground py-2">
                Belum ada tenggat tugas atau milestone terjadwal.
              </p>
            ) : (
              <ul className="divide-y">
                {upcomingSchedule.map((item) => {
                  const targetDate = item.end ?? item.start
                  const overdue = targetDate && new Date(targetDate).getTime() < Date.now()
                  return (
                    <li
                      key={`${item.kind}-${item.id}`}
                      className="flex items-center justify-between gap-2 py-2 text-xs"
                    >
                      {item.kind === 'task' ? (
                        <button
                          type="button"
                          onClick={() => setOpenTaskId(item.id)}
                          className="truncate font-medium text-left hover:text-primary hover:underline"
                        >
                          {item.title}
                        </button>
                      ) : (
                        <span className="truncate font-medium">{item.title}</span>
                      )}
                      <Badge
                        variant={overdue ? 'destructive' : 'secondary'}
                        className="shrink-0 text-[10px]"
                      >
                        {targetDate ? formatDate(targetDate) : '—'}
                      </Badge>
                    </li>
                  )
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )

  return (
    <div className="space-y-5">
      {/* Project Header (No Back button — Birdview Operational Entrypoint) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">{project.name}</h1>
              {project.code && (
                <Badge variant="outline" className="text-[11px] font-mono">
                  {project.code}
                </Badge>
              )}
              <Badge variant="secondary" className="capitalize text-xs">
                {project.status.replace('_', ' ')}
              </Badge>
              <Badge variant="outline" className="capitalize text-xs">
                {project.priority}
              </Badge>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              {project.clientName && (
                <span className="font-medium text-primary">
                  Klien: {project.clientName}
                  {project.clientContact ? ` (${project.clientContact})` : ''}
                </span>
              )}
              {(project.startDate || project.dueDate) && (
                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="h-3.5 w-3.5" />
                  {project.startDate ? formatDate(project.startDate) : 'Mulai fleksibel'} →{' '}
                  {project.dueDate ? formatDate(project.dueDate) : 'Tanpa tenggat'}
                </span>
              )}
              <span className="inline-flex items-center gap-2">
                <span>Progres: {progressPct}%</span>
                <span className="inline-block h-1.5 w-24 overflow-hidden rounded-full bg-muted align-middle">
                  <span
                    className="block h-full rounded-full bg-primary transition-all"
                    style={{ width: `${progressPct}%` }}
                  />
                </span>
              </span>
              {metrics && (
                <span className="inline-flex flex-wrap items-center gap-2 tabular-nums">
                  <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-foreground">
                    {metrics.completedTasks}/{metrics.totalTasks} tugas selesai
                  </span>
                  {metrics.overdueCount > 0 && (
                    <span className="rounded bg-destructive/10 px-1.5 py-0.5 text-[11px] font-semibold text-destructive">
                      {metrics.overdueCount} terlambat
                    </span>
                  )}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canCreateTask && (
              <Button size="sm" onClick={() => setShowCreate(true)}>
                <Plus className="h-4 w-4 mr-1" /> New Task
              </Button>
            )}
          </div>
        </div>

        {/* Brief & Dokumen Terhubung */}
        {!editingBrief ? (
          <div className="space-y-1.5">
            <div className="flex items-start gap-2">
              {project.description ? (
                <RichDescriptionText
                  text={project.description}
                  relatedDocs={project.relatedDocs}
                  returnTo={returnTo}
                  className="text-muted-foreground"
                />
              ) : (
                <p className="text-xs text-muted-foreground italic">
                  Belum ada deskripsi / brief proyek.
                </p>
              )}
              {canEditProject && (
                <button
                  type="button"
                  onClick={startEditBrief}
                  className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
                  title="Edit deskripsi & dokumen proyek"
                >
                  <Pencil className="h-3 w-3" /> Edit Brief
                </button>
              )}
            </div>
            {(project.relatedDocs?.length ?? 0) > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <span className="text-[11px] font-medium text-muted-foreground">
                  Dokumen Brief:
                </span>
                <DocLinkChipList docs={project.relatedDocs ?? []} returnTo={returnTo} />
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-lg border bg-card p-3.5 space-y-3">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground">
                Deskripsi Proyek (ketik @ untuk menautkan dokumen)
              </p>
              <RichDescriptionEditor
                projectId={id}
                value={draftDesc}
                onChange={setDraftDesc}
                onDocLinked={(doc) => {
                  setDraftDocIds((prev) => (prev.includes(doc.id) ? prev : [...prev, doc.id]))
                  setDraftDocsMeta((prev) =>
                    prev.some((d) => d.id === doc.id) ? prev : [...prev, doc],
                  )
                }}
                rows={3}
              />
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground">Dokumen Terhubung</p>
              <DocLinkerField
                projectId={id}
                selectedDocIds={draftDocIds}
                linkedDocsMeta={draftDocsMeta}
                returnTo={returnTo}
                onChange={(ids, docs) => {
                  setDraftDocIds(ids)
                  if (docs) setDraftDocsMeta(docs)
                }}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setEditingBrief(false)}
                disabled={updateProject.isPending}
              >
                <X className="mr-1 h-3.5 w-3.5" /> Batal
              </Button>
              <Button
                type="button"
                size="sm"
                isLoading={updateProject.isPending}
                onClick={saveBrief}
              >
                <Check className="mr-1 h-3.5 w-3.5" /> Simpan Brief
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Project Tab Bar (Slim Underline Tabs) */}
      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as ProjectTab)}
        className="space-y-5"
      >
        <TabsList variant="underline" className="w-full justify-start overflow-x-auto flex-nowrap">
          <TabsTrigger value="overview" className="gap-1.5">
            <Columns3 className="h-3.5 w-3.5" /> Operasional
          </TabsTrigger>
          <TabsTrigger value="calendar" className="gap-1.5">
            <CalendarDays className="h-3.5 w-3.5" /> Kalender ({upcomingSchedule.length})
          </TabsTrigger>
          <TabsTrigger value="docs" className="gap-1.5">
            <FileText className="h-3.5 w-3.5" /> Dokumen ({projectDocs?.length ?? 0})
          </TabsTrigger>
          <TabsTrigger value="notes" className="gap-1.5">
            <NotebookPen className="h-3.5 w-3.5" /> Catatan ({projectNotes?.length ?? 0})
          </TabsTrigger>
          {canEditProject && (
            <TabsTrigger value="finance" className="gap-1.5">
              <Wallet className="h-3.5 w-3.5" /> RAB &amp; Termin
            </TabsTrigger>
          )}
          <TabsTrigger value="portal" className="gap-1.5">
            <Globe className="h-3.5 w-3.5" /> Portal &amp; Aktivitas
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: OPERASIONAL BIRDVIEW (Board / List Full Focus + Shortcut Kalender, Docs & Notes) */}
        <TabsContent value="overview" className="space-y-5">
          {/* Toolbar Tasks (langsung di fold pertama) */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <BoardFilters value={filters} onChange={setFilters} members={memberOptions} />
            <div className="flex flex-wrap items-center gap-2">
              {canManageWorkflow && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowWorkflowConfig(true)}
                >
                  <Zap className="h-3.5 w-3.5 mr-1.5" /> Atur Status Board
                </Button>
              )}
              <div className="inline-flex rounded-md border bg-muted/30 p-0.5 text-xs">
                {[
                  { id: 'board' as const, label: 'Board', icon: Columns3 },
                  { id: 'list' as const, label: 'List', icon: ListChecks },
                ].map((opt) => {
                  const Icon = opt.icon
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setOpView(opt.id)}
                      className={cn(
                        'inline-flex items-center gap-1 rounded px-2.5 py-1.5 font-medium transition-colors',
                        opView === opt.id
                          ? 'bg-background text-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{opt.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          {opView === 'board' ? (
            <>
              <TaskBoard projectId={id} filters={filters} onOpenTask={setOpenTaskId} />
              {renderCalendarShortcut()}
            </>
          ) : (
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
              <div className="xl:col-span-8 min-w-0">
                <TaskList projectId={id} filters={filters} onOpenTask={setOpenTaskId} />
              </div>
              <div className="xl:col-span-4 space-y-4">{renderCalendarShortcut()}</div>
            </div>
          )}

          {/* Shortcut Docs Penting & Pinned Notes dengan cuplikan isi */}
          <ProjectShortcutsPanel
            project={project}
            onOpenDocsTab={() => setActiveTab('docs')}
            onOpenNotesTab={() => setActiveTab('notes')}
          />

          {/* Target Proyek (Goals Alignment) */}
          <ProjectGoalsStrip projectId={id} />
        </TabsContent>

        {/* TAB 2: KALENDER OPERASIONAL PENUH */}
        <TabsContent value="calendar" className="space-y-4">
          {renderCalendarPanel(true)}
        </TabsContent>

        {/* TAB 2: DOKUMEN PROYEK */}
        <TabsContent value="docs" className="space-y-4">
          <div className="flex justify-end">
            <Link
              href={`/projects/${id}/docs`}
              className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              Buka Halaman Penuh Docs <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <DocsPage
            scope="project"
            projectId={id}
            heading="Dokumen Proyek"
            description={`Kelola dokumen Word/Excel proyek ${project.name}. Pin dokumen penting agar tampil di tab Operasional.`}
          />
        </TabsContent>

        {/* TAB 3: CATATAN PROYEK */}
        <TabsContent value="notes" className="space-y-4">
          <ProjectNotesTab project={project} />
        </TabsContent>

        {/* TAB 4: RAB & TERMIN */}
        <TabsContent value="finance" className="space-y-4">
          <ProjectBudgetCard project={project} />

          <Card>
            <CardHeader className="pb-2.5">
              <CardTitle className="text-sm flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5">
                  <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                  Dokumen Spreadsheet RAB &amp; Cashflow (.xlsx)
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('docs')}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Buat / Upload di Tab Dokumen
                </button>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {xlsxDocs.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Belum ada file `.xlsx` RAB atau Cashflow di proyek ini.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {xlsxDocs.map((doc) => (
                    <Link
                      key={doc.id}
                      href={`/docs/${doc.id}?returnTo=${encodeURIComponent(returnTo)}`}
                      className="flex items-center justify-between rounded-md border px-3 py-2 text-xs hover:border-primary/50"
                    >
                      <span className="flex items-center gap-2 font-medium truncate">
                        <FileSpreadsheet className="h-4 w-4 text-emerald-600 shrink-0" />
                        <span className="truncate">{doc.title}</span>
                      </span>
                      <Badge variant="outline" className="text-[10px] shrink-0">
                        v{doc.version}
                      </Badge>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 5: CLIENT PORTAL, AI INSIGHT & AKTIVITAS */}
        <TabsContent value="portal" className="space-y-5">
          <ProjectPortalCard projectId={id} />

          {insight && (
            <Card>
              <CardHeader><CardTitle className="text-base">AI Project Insight</CardTitle></CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{insight.insight}</p>
              </CardContent>
            </Card>
          )}

          <ProjectActivity projectId={id} />
        </TabsContent>
      </Tabs>

      {/* Task detail drawer */}
      <Sheet
        open={!!openTaskId}
        onClose={() => setOpenTaskId(null)}
        title="Detail Tugas"
        size="lg"
        hasUnsavedChanges={taskDirty}
      >
        {openTaskId && (
          <TaskDetail
            taskId={openTaskId}
            projectId={id}
            returnTo={returnTo}
            showFullLink
            onClose={() => setOpenTaskId(null)}
            onDirtyChange={setTaskDirty}
          />
        )}
      </Sheet>

      {/* Create dialog */}
      <CreateTaskDialog
        projectId={id}
        members={memberOptions}
        open={showCreate}
        onClose={() => setShowCreate(false)}
      />

      {/* Workflow board customizer dialog */}
      <ProjectWorkflowDialog
        project={project}
        open={showWorkflowConfig}
        onClose={() => setShowWorkflowConfig(false)}
      />
    </div>
  )
}

function ProjectGoalsStrip({ projectId }: { projectId: string }) {
  const { data: projectGoals } = useGoals({ ownerType: 'project', ownerId: projectId })
  const { data: allGoals } = useGoals()

  if (!projectGoals || projectGoals.length === 0) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed bg-muted/20 px-4 py-2.5 text-xs">
        <span className="flex items-center gap-2 text-muted-foreground">
          <Target className="h-3.5 w-3.5 text-primary" />
          Belum ada Target / OKR yang dihubungkan ke proyek ini.
        </span>
        <Link
          href={`/goals?ownerType=project&ownerId=${projectId}`}
          className="font-medium text-primary hover:underline"
        >
          + Tambah Target Proyek
        </Link>
      </div>
    )
  }

  const byId = new Map((allGoals ?? []).map((g) => [g.id, g]))

  return (
    <Card className="shadow-xs">
      <CardHeader className="pb-2.5">
        <CardTitle className="text-sm flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <Target className="h-4 w-4 text-primary" />
            Target &amp; OKR Proyek ({projectGoals.length})
          </span>
          <Link href="/goals" className="text-xs font-medium text-primary hover:underline">
            Kelola di Goals
          </Link>
        </CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
        {projectGoals.map((goal) => {
          const pct = goal.target
            ? Math.min(100, Math.round((Number(goal.current) / Number(goal.target)) * 100))
            : goal.status === 'completed'
              ? 100
              : 0
          const parent = goal.parentGoalId ? byId.get(goal.parentGoalId) : null
          return (
            <div key={goal.id} className="rounded-md border bg-background p-3 space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-semibold leading-snug line-clamp-1">{goal.title}</p>
                <Badge variant="secondary" className="text-[10px] capitalize shrink-0">
                  {goal.status}
                </Badge>
              </div>
              {parent && (
                <p className="text-[11px] text-muted-foreground truncate">
                  Selaras dgn: <span className="font-medium text-foreground">{parent.title}</span>
                </p>
              )}
              {goal.target ? (
                <div className="space-y-1 pt-0.5">
                  <div className="flex justify-between text-[11px] text-muted-foreground tabular-nums">
                    <span>
                      {goal.current} / {goal.target}
                    </span>
                    <span className="font-semibold text-foreground">{pct}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              ) : null}
            </div>
          )
        })}
      </CardContent>
    </Card>
  )
}
