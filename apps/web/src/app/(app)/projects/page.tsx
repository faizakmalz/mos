'use client'
import { useState } from 'react'
import Link from 'next/link'
import { Plus, FolderKanban, Calendar, MoreHorizontal, FileText } from 'lucide-react'
import { useProjects, useUpdateProjectStatus, useArchiveProject } from '@/hooks/use-projects'
import { useMyPermissions } from '@/hooks/use-members'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { EmptyState } from '@/components/shared/empty-state'
import { Spinner } from '@/components/ui/spinner'
import { CreateProjectModal } from '@/components/projects/create-project-modal'
import { formatPlainDescriptionPreview } from '@/lib/doc-mentions'
import { formatDate } from '@/lib/utils'
import type { Project } from '@/lib/api/projects'

const statusVariant: Record<string, 'default' | 'secondary' | 'success' | 'warning' | 'destructive' | 'outline'> = {
  active: 'success', planned: 'info', draft: 'secondary', on_hold: 'warning',
  completed: 'default', archived: 'outline', cancelled: 'destructive',
} as any

function ProjectCard({
  project,
  canManage,
}: {
  project: Project
  canManage: boolean
}) {
  const [open, setOpen] = useState(false)
  const updateStatus = useUpdateProjectStatus(project.id)
  const archive = useArchiveProject()

  const statuses = ['draft', 'planned', 'active', 'on_hold', 'completed', 'cancelled']

  // The whole card is a <Link>, so any control inside it must suppress the
  // navigation or clicking a status also opens the project.
  const stopCardNavigation = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
  }

  return (
    <Link href={`/projects/${project.id}`}>
      <Card className="hover:border-primary/50 transition-colors cursor-pointer">
        <CardContent className="pt-4 pb-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="font-medium truncate">{project.name}</p>
              {project.clientName && (
                <p className="mt-0.5 text-xs font-medium text-primary truncate">
                  Klien: {project.clientName}
                </p>
              )}
              {project.description && (
                <p className="mt-1 text-xs text-muted-foreground truncate">
                  {formatPlainDescriptionPreview(project.description)}
                </p>
              )}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <Badge variant={statusVariant[project.status] ?? 'secondary'} className="shrink-0 capitalize text-xs">
                {project.status.replace('_', ' ')}
              </Badge>
              {canManage && (
                <div className="relative">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={(e) => { stopCardNavigation(e); setOpen((v) => !v) }}
                    aria-label="Project actions"
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                  {open && (
                    <div className="absolute right-0 top-full z-20 mt-1 w-44 rounded-md border bg-background p-1 shadow-lg">
                      <p className="px-2 py-1 text-xs font-medium text-muted-foreground uppercase tracking-wide">Set status</p>
                      {statuses.filter((s) => s !== project.status).map((s) => (
                        <button
                          key={s}
                          className="w-full rounded px-2 py-1.5 text-left text-sm capitalize hover:bg-accent"
                          onClick={(e) => { stopCardNavigation(e); updateStatus.mutate(s); setOpen(false) }}
                        >
                          {s.replace('_', ' ')}
                        </button>
                      ))}
                      <div className="my-1 border-t" />
                      <button
                        className="w-full rounded px-2 py-1.5 text-left text-sm text-destructive hover:bg-accent"
                        onClick={(e) => { stopCardNavigation(e); archive.mutate(project.id); setOpen(false) }}
                      >
                        Archive
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
          <div className="mt-3 flex items-center gap-4 text-xs text-muted-foreground">
            {project.dueDate && (
              <span className="flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {formatDate(project.dueDate)}
              </span>
            )}
            <span className="flex items-center gap-1">
              <FolderKanban className="h-3 w-3" />
              {project.progress}%
            </span>
            {(project.relatedDocs?.length ?? project.relatedDocIds?.length ?? 0) > 0 && (
              <span className="flex items-center gap-1">
                <FileText className="h-3 w-3" />
                {project.relatedDocs?.length ?? project.relatedDocIds?.length} dok
              </span>
            )}
          </div>
          {/* Progress bar */}
          <div className="mt-2 h-1.5 w-full rounded-full bg-muted overflow-hidden">
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${project.progress}%` }}
            />
          </div>
        </CardContent>
      </Card>
    </Link>
  )
}

export default function ProjectsPage() {
  const [showCreate, setShowCreate] = useState(false)
  const [search, setSearch] = useState('')
  const { data: projects, isLoading } = useProjects()
  const { hasPermission } = useMyPermissions()
  const canCreate = hasPermission('project.create')
  const canManage = hasPermission('project.update') || hasPermission('project.archive')

  const filtered = projects?.filter((p) =>
    !search || p.name.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Projects</h1>
          <p className="text-sm text-muted-foreground">{projects?.length ?? 0} total</p>
        </div>
        {canCreate && (
          <Button onClick={() => setShowCreate(true)}>
            <Plus className="h-4 w-4 mr-1" /> New Project
          </Button>
        )}
      </div>

      <Input
        placeholder="Search projects..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="max-w-sm"
      />

      {isLoading ? (
        <div className="flex justify-center py-12"><Spinner size="lg" /></div>
      ) : filtered?.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects yet"
          description={canCreate ? 'Create your first project to get started' : 'No projects assigned in this workspace yet'}
          action={
            canCreate ? (
              <Button onClick={() => setShowCreate(true)}><Plus className="h-4 w-4 mr-1" />New Project</Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered?.map((p) => <ProjectCard key={p.id} project={p} canManage={canManage} />)}
        </div>
      )}

      <CreateProjectModal open={showCreate} onClose={() => setShowCreate(false)} />
    </div>
  )
}
