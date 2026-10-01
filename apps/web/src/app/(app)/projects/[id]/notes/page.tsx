'use client'
import { useState } from 'react'
import { useParams } from 'next/navigation'
import { FolderKanban, Plus, ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { useNotes, useCreateNote } from '@/hooks/use-notes'
import { useProject } from '@/hooks/use-projects'
import { NotesList, NotesToolbar } from '@/components/notes/notes-list'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Spinner } from '@/components/ui/spinner'
import { EmptyState } from '@/components/shared/empty-state'
import { NoteEditorSheet } from '@/components/notes/note-editor-sheet'

export default function ProjectNotesPage() {
  const { id } = useParams<{ id: string }>()
  const { data: project } = useProject(id)
  const { data: notes, isLoading } = useNotes({ scope: 'project', projectId: id, archived: false })
  const create = useCreateNote()
  const [openId, setOpenId] = useState<string | null>(null)

  const handleNew = () => {
    create.mutate(
      { title: 'Untitled note', projectId: id },
      { onSuccess: (note) => setOpenId(note.id) },
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href={`/projects/${id}`} className="text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 className="flex items-center gap-2 text-xl font-semibold">
          <FolderKanban className="h-5 w-5" /> {project?.name ?? 'Project'} · Notes
        </h1>
      </div>
      <p className="text-sm text-muted-foreground">Project-scoped notes for {project?.name ?? 'this project'}.</p>

      <NotesToolbar onNew={handleNew} />

      {isLoading ? (
        <div className="flex justify-center py-12"><Spinner size="lg" /></div>
      ) : notes && notes.length ? (
        <Card>
          <CardContent className="pt-4">
            <NotesList notes={notes} onOpen={setOpenId} />
          </CardContent>
        </Card>
      ) : (
        <EmptyState
          icon={FolderKanban}
          title="No project notes"
          description="Create notes scoped to this project."
          action={<Button onClick={handleNew}><Plus className="h-4 w-4 mr-1" />New Note</Button>}
        />
      )}

      <NoteEditorSheet id={openId} onClose={() => setOpenId(null)} />
    </div>
  )
}