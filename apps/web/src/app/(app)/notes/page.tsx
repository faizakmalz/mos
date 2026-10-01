'use client'
import { useState } from 'react'
import { NotebookPen, Plus } from 'lucide-react'
import { useNotes, useCreateNote } from '@/hooks/use-notes'
import { NotesList, NotesToolbar } from '@/components/notes/notes-list'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Spinner } from '@/components/ui/spinner'
import { EmptyState } from '@/components/shared/empty-state'
import { NoteEditorSheet } from '@/components/notes/note-editor-sheet'

export default function NotesPage() {
  const { data: notes, isLoading } = useNotes({ scope: 'workspace', archived: false })
  const create = useCreateNote()
  const [openId, setOpenId] = useState<string | null>(null)

  const handleNew = () => {
    create.mutate(
      { title: 'Untitled note' },
      { onSuccess: (note) => setOpenId(note.id) },
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-semibold">
          <NotebookPen className="h-5 w-5" /> Notes
        </h1>
        <p className="text-sm text-muted-foreground">Brainstorm and collaborate with your workspace.</p>
      </div>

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
          icon={NotebookPen}
          title="No notes yet"
          description="Create your first workspace note to start brainstorming."
          action={<Button onClick={handleNew}><Plus className="h-4 w-4 mr-1" />New Note</Button>}
        />
      )}

      <NoteEditorSheet id={openId} onClose={() => setOpenId(null)} />
    </div>
  )
}