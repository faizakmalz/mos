'use client'
import { useState } from 'react'
import { User, Plus } from 'lucide-react'
import { useNotes, useCreatePersonalNote } from '@/hooks/use-notes'
import { NotesList, NotesToolbar } from '@/components/notes/notes-list'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Spinner } from '@/components/ui/spinner'
import { EmptyState } from '@/components/shared/empty-state'
import { NoteEditorSheet } from '@/components/notes/note-editor-sheet'

export default function PersonalNotesPage() {
  const { data: notes, isLoading } = useNotes({ scope: 'personal', archived: false })
  const create = useCreatePersonalNote()
  const [openId, setOpenId] = useState<string | null>(null)

  const handleNew = () => {
    create.mutate(
      { title: 'My todo list' },
      { onSuccess: (note) => setOpenId(note.id) },
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-semibold">
          <User className="h-5 w-5" /> My Notes
        </h1>
        <p className="text-sm text-muted-foreground">Private notes and personal to-do lists.</p>
      </div>

      <NotesToolbar onNew={handleNew} newLabel="New List" />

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
          icon={User}
          title="No personal notes"
          description="Create a private to-do list just for you."
          action={<Button onClick={handleNew}><Plus className="h-4 w-4 mr-1" />New List</Button>}
        />
      )}

      <NoteEditorSheet id={openId} onClose={() => setOpenId(null)} />
    </div>
  )
}