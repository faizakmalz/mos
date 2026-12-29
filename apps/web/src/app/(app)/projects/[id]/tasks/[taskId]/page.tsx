'use client'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, LayoutGrid } from 'lucide-react'
import { useProject } from '@/hooks/use-projects'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { TaskDetail } from '@/components/tasks/task-detail'

export default function TaskDetailPage() {
  const params = useParams<{ id: string; taskId: string }>()
  const router = useRouter()
  const projectId = params.id
  const taskId = params.taskId

  const { data: project, isLoading } = useProject(projectId)

  if (isLoading) return <div className="flex justify-center py-20"><Spinner size="lg" /></div>

  return (
    <div className="mx-auto max-w-4xl space-y-6 py-6">
      <div className="flex items-center justify-between">
        <Link href={`/projects/${projectId}`} className="text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <LayoutGrid className="h-4 w-4" />
          <span>{project?.name ?? 'Project'}</span>
        </div>
      </div>

      <TaskDetail
        taskId={taskId}
        projectId={projectId}
        onClose={() => router.push(`/projects/${projectId}`)}
      />

      <div className="flex justify-center">
        <Link href={`/projects/${projectId}`}>
          <Button variant="outline">
            <ArrowLeft className="h-4 w-4 mr-1" /> Back to board
          </Button>
        </Link>
      </div>
    </div>
  )
}