'use client'
import { useParams } from 'next/navigation'
import { ArrowLeft, FolderKanban } from 'lucide-react'
import Link from 'next/link'
import { useProject } from '@/hooks/use-projects'
import { DocsPage } from '@/components/docs/docs-page'

export default function ProjectDocsPage() {
  const { id } = useParams<{ id: string }>()
  const { data: project } = useProject(id)
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href={`/projects/${id}`} className="text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 className="flex items-center gap-2 text-xl font-semibold">
          <FolderKanban className="h-5 w-5" /> {project?.name ?? 'Project'} · Docs
        </h1>
      </div>
      <DocsPage
        scope="project"
        projectId={id}
        heading="Project Docs"
        description={`Documents scoped to ${project?.name ?? 'this project'}.`}
      />
    </div>
  )
}