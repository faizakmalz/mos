'use client'
import { Suspense, useEffect, useMemo, useState } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { Plus, Users, CalendarDays } from 'lucide-react'
import { useIsWorkspaceAdmin } from '@/hooks/use-workspace-admin'
import { useMembers } from '@/hooks/use-members'
import { useProjects } from '@/hooks/use-projects'
import { Button } from '@/components/ui/button'
import { Sheet } from '@/components/ui/sheet'
import { Spinner } from '@/components/ui/spinner'
import { TaskDetail } from '@/components/tasks/task-detail'
import { CreateTaskDialog } from '@/components/tasks/task-board'
import { TasksManagerView } from '@/components/tasks/tasks-manager-view'
import { TasksTeamView } from '@/components/tasks/tasks-team-view'
import { cn } from '@/lib/utils'

type TasksPov = 'team' | 'manager'

function TasksHubContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const { isAdmin, isLoading: adminLoading } = useIsWorkspaceAdmin()
  const { data: members } = useMembers()
  const { data: projects } = useProjects()

  const queryPov = searchParams.get('pov')
  const queryTaskId = searchParams.get('taskId')
  const queryProjectId = searchParams.get('projectId')
  const queryScope = searchParams.get('scope')
  const queryTeamId = searchParams.get('teamId')
  const queryAssigneeId = searchParams.get('assigneeId')
  const [pov, setPov] = useState<TasksPov>(queryPov === 'manager' ? 'manager' : 'team')
  const [povInitialized, setPovInitialized] = useState(Boolean(queryPov))

  const [openTask, setOpenTask] = useState<{ taskId: string; projectId: string } | null>(
    queryTaskId && queryProjectId ? { taskId: queryTaskId, projectId: queryProjectId } : null,
  )
  const [taskDirty, setTaskDirty] = useState(false)
  const [showCreate, setShowCreate] = useState(false)

  useEffect(() => {
    if (queryTaskId && queryProjectId) {
      setOpenTask({ taskId: queryTaskId, projectId: queryProjectId })
    }
  }, [queryTaskId, queryProjectId])

  useEffect(() => {
    if (queryPov === 'manager' || queryPov === 'team') {
      setPov(queryPov)
      setPovInitialized(true)
    } else if (!povInitialized && !adminLoading) {
      setPov(isAdmin ? 'manager' : 'team')
      setPovInitialized(true)
    }
  }, [queryPov, isAdmin, adminLoading, povInitialized])

  const switchPov = (next: TasksPov) => {
    setPov(next)
    setPovInitialized(true)
    router.replace(`/tasks?pov=${next}`, { scroll: false })
  }

  const memberOptions = useMemo(
    () => (members ?? []).map((m) => ({ id: m.id, name: m.profile?.name ?? 'Member' })),
    [members],
  )
  const projectOptions = useMemo(
    () => (projects ?? []).map((p) => ({ id: p.id, name: p.name })),
    [projects],
  )

  return (
    <div className="space-y-6">
      {/* Header + Tampilan */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
            Tugas
          </h1>
          <p className="text-sm text-muted-foreground">
            {pov === 'manager'
              ? 'Pantau beban kerja, penugasan, review, dan tenggat per tim.'
              : 'Daftar kerja, papan kanban, dan jadwal tim.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-lg border bg-muted/40 p-1 text-xs">
            <button
              type="button"
              onClick={() => switchPov('team')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors',
                pov === 'team'
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              Jadwal &amp; Papan
            </button>
            <button
              type="button"
              onClick={() => switchPov('manager')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors',
                pov === 'manager'
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Users className="h-3.5 w-3.5" />
              Per Tim
            </button>
          </div>

          <Button
            size="sm"
            disabled={projectOptions.length === 0}
            onClick={() => setShowCreate(true)}
          >
            <Plus className="mr-1 h-4 w-4" /> Tugas Baru
          </Button>
        </div>
      </div>

      {pov === 'manager' ? (
        <TasksManagerView
          initialTeamId={queryTeamId ?? undefined}
          initialAssigneeId={queryAssigneeId ?? undefined}
          onOpenTask={(taskId, projectId) => setOpenTask({ taskId, projectId })}
        />
      ) : (
        <TasksTeamView
          initialScope={queryScope === 'review' ? 'review' : undefined}
          onOpenTask={(taskId, projectId) => setOpenTask({ taskId, projectId })}
        />
      )}

      {/* Safe side-peek Task Detail drawer */}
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
            returnTo={`/tasks?pov=${pov}`}
            showFullLink
            onClose={() => setOpenTask(null)}
            onDirtyChange={setTaskDirty}
          />
        )}
      </Sheet>

      <CreateTaskDialog
        projects={projectOptions}
        members={memberOptions}
        open={showCreate}
        onClose={() => setShowCreate(false)}
      />
    </div>
  )
}

export default function TasksPage() {
  return (
    <Suspense fallback={<div className="flex justify-center py-16"><Spinner size="lg" /></div>}>
      <TasksHubContent />
    </Suspense>
  )
}
