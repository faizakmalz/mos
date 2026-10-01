'use client'
import { useState } from 'react'
import { useParams } from 'next/navigation'
import { ArrowLeft, Plus, NotebookPen, FileText } from 'lucide-react'
import Link from 'next/link'
import { useProject } from '@/hooks/use-projects'
import { useProjectMetrics } from '@/hooks/use-dashboard'
import { useProjectInsight } from '@/hooks/use-ai'
import { useMembers } from '@/hooks/use-members'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Spinner } from '@/components/ui/spinner'
import { Sheet } from '@/components/ui/sheet'
import { TaskBoard, BoardFilters, CreateTaskDialog } from '@/components/tasks/task-board'
import { TaskList } from '@/components/tasks/task-list'
import { TaskDetail } from '@/components/tasks/task-detail'
import { ProjectActivity } from '@/components/project/project-activity'

export default function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { data: project, isLoading } = useProject(id)
  const { data: metrics } = useProjectMetrics(id)
  const { data: insight } = useProjectInsight(id)
  const { data: members } = useMembers()

  const [filters, setFilters] = useState<{ assigneeId?: string; search?: string }>({})
  const [openTaskId, setOpenTaskId] = useState<string | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const [view, setView] = useState<'board' | 'list'>('board')

  if (isLoading) return <div className="flex justify-center py-20"><Spinner size="lg" /></div>
  if (!project) return <div className="text-center py-20 text-muted-foreground">Project not found</div>

  const memberOptions = (members ?? []).map((m) => ({
    id: m.id,
    name: m.profile?.name ?? 'Member',
  }))

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start gap-4">
        <Link href="/projects" className="mt-1 text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="flex-1">
          <h1 className="text-xl font-semibold">{project.name}</h1>
          {project.description && <p className="text-sm text-muted-foreground mt-1">{project.description}</p>}
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="capitalize">{project.status.replace('_', ' ')}</Badge>
          <Link
            href={`/projects/${id}/notes`}
            className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
          >
            <NotebookPen className="h-3.5 w-3.5" /> Notes
          </Link>
          <Link
            href={`/projects/${id}/docs`}
            className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
          >
            <FileText className="h-3.5 w-3.5" /> Docs
          </Link>
        </div>
      </div>
      {metrics && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Progress', value: `${metrics.progress}%` },
            { label: 'Total Tasks', value: metrics.totalTasks },
            { label: 'Completed', value: metrics.completedTasks },
            { label: 'Overdue', value: metrics.overdueCount },
          ].map(({ label, value }) => (
            <Card key={label}>
              <CardContent className="pt-4 pb-3">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="text-2xl font-bold">{value}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BoardFilters value={filters} onChange={setFilters} members={memberOptions} />
        <div className="flex items-center gap-3">
          <div className="flex rounded-md border p-0.5">
            {(['board', 'list'] as const).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={cn(
                  'rounded px-3 py-1 text-sm capitalize transition-colors',
                  view === v ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {v}
              </button>
            ))}
          </div>
          <Button onClick={() => setShowCreate(true)}>
            <Plus className="h-4 w-4 mr-1" /> New Task
          </Button>
        </div>
      </div>

      {/* Tasks: Board or List */}
      {view === 'board' ? (
        <TaskBoard projectId={id} filters={filters} onOpenTask={setOpenTaskId} />
      ) : (
        <TaskList projectId={id} filters={filters} onOpenTask={setOpenTaskId} />
      )}

      {/* AI Insight */}
      {insight && (
        <Card>
          <CardHeader><CardTitle className="text-base">AI Project Insight</CardTitle></CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{insight.insight}</p>
          </CardContent>
        </Card>
      )}

      {/* Project updates / activity */}
      <ProjectActivity projectId={id} />

      {/* Task detail drawer */}
      <Sheet
        open={!!openTaskId}
        onClose={() => setOpenTaskId(null)}
        title="Task Detail"
        size="lg"
      >
        {openTaskId && (
          <TaskDetail taskId={openTaskId} projectId={id} showFullLink />
        )}
      </Sheet>

      {/* Create dialog */}
      <CreateTaskDialog
        projectId={id}
        members={memberOptions}
        open={showCreate}
        onClose={() => setShowCreate(false)}
      />
    </div>
  )
}