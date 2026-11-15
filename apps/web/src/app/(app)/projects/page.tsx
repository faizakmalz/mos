'use client'
import { useState } from 'react'
import Link from 'next/link'
import { Plus, FolderKanban, Calendar, MoreHorizontal } from 'lucide-react'
import { useProjects, useCreateProject, useUpdateProjectStatus, useArchiveProject } from '@/hooks/use-projects'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { FormField } from '@/components/ui/form-field'
import { EmptyState } from '@/components/shared/empty-state'
import { Spinner } from '@/components/ui/spinner'
import { formatDate } from '@/lib/utils'
import type { Project } from '@/lib/api/projects'

const statusVariant: Record<string, 'default' | 'secondary' | 'success' | 'warning' | 'destructive' | 'outline'> = {
  active: 'success', planned: 'info', draft: 'secondary', on_hold: 'warning',
  completed: 'default', archived: 'outline', cancelled: 'destructive',
} as any

const schema = z.object({
  name: z.string().min(2, 'Name required'),
  description: z.string().optional(),
  priority: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
  dueDate: z.string().optional(),
})
type FormValues = z.infer<typeof schema>

function CreateProjectModal({ onClose }: { onClose: () => void }) {
  const create = useCreateProject()
  const { register, handleSubmit, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { priority: 'medium' },
  })

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <Card className="w-full max-w-md mx-4">
        <CardHeader>
          <CardTitle>New Project</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit((d) => create.mutate(d, { onSuccess: onClose }))} className="space-y-4">
            <FormField label="Project name" error={errors.name?.message} required>
              <Input placeholder="Website Redesign" {...register('name')} />
            </FormField>
            <FormField label="Description">
              <Input placeholder="What is this project about?" {...register('description')} />
            </FormField>
            <FormField label="Priority">
              <select {...register('priority')} className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm">
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </FormField>
            <FormField label="Due date">
              <Input type="date" {...register('dueDate')} />
            </FormField>
            <div className="flex gap-2 justify-end">
              <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
              <Button type="submit" isLoading={create.isPending}>Create Project</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

function ProjectCard({ project }: { project: Project }) {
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
              {project.description && (
                <p className="mt-1 text-xs text-muted-foreground truncate">{project.description}</p>
              )}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <Badge variant={statusVariant[project.status] ?? 'secondary'} className="shrink-0 capitalize text-xs">
                {project.status.replace('_', ' ')}
              </Badge>
              <div className="relative">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={stopCardNavigation}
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
        <Button onClick={() => setShowCreate(true)}>
          <Plus className="h-4 w-4 mr-1" /> New Project
        </Button>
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
          description="Create your first project to get started"
          action={<Button onClick={() => setShowCreate(true)}><Plus className="h-4 w-4 mr-1" />New Project</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered?.map((p) => <ProjectCard key={p.id} project={p} />)}
        </div>
      )}

      {showCreate && <CreateProjectModal onClose={() => setShowCreate(false)} />}
    </div>
  )
}
