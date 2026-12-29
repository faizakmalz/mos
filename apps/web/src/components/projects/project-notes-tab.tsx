'use client'
import { useState } from 'react'
import Link from 'next/link'
import { FolderKanban, Plus, ArrowUpRight } from 'lucide-react'
import type { Project } from '@/lib/api/projects'
import { useNotes, useCreateNote } from '@/hooks/use-notes'
import { NotesList, NotesToolbar } from '@/components/notes/notes-list'
import { NoteEditorSheet } from '@/components/notes/note-editor-sheet'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { EmptyState } from '@/components/shared/empty-state'

export function ProjectNotesTab({ project }: { project: Project }) {
  const { data: notes, isLoading } = useNotes({
    scope: 'project',
    projectId: project.id,
    archived: false,
  })
  const create = useCreateNote()
  const [openId, setOpenId] = useState<string | null>(null)

  const handleNew = (pinned = false) => {
    create.mutate(
      { title: 'Catatan Baru', projectId: project.id, isPinned: pinned },
      { onSuccess: (note) => setOpenId(note.id) },
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold">Catatan Proyek</h2>
          <p className="text-xs text-muted-foreground">
            Klik ikon pin pada catatan agar ringkasan isinya tampil langsung di tab Operasional.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={`/projects/${project.id}/notes`}
            className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            Halaman Penuh <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
          <Button size="sm" variant="outline" onClick={() => handleNew(true)} isLoading={create.isPending}>
            <Plus className="mr-1 h-3.5 w-3.5" /> Catatan &amp; Pin
          </Button>
        </div>
      </div>

      <NotesToolbar onNew={() => handleNew(false)} />

      {isLoading ? (
        <div className="flex justify-center py-10">
          <Spinner size="lg" />
        </div>
      ) : notes && notes.length ? (
        <Card>
          <CardContent className="pt-4">
            <NotesList notes={notes} onOpen={setOpenId} />
          </CardContent>
        </Card>
      ) : (
        <EmptyState
          icon={FolderKanban}
          title="Belum ada catatan proyek"
          description="Buat catatan untuk menyimpan MoM, keputusan klien, atau brief teknis."
          action={
            <Button onClick={() => handleNew(true)}>
              <Plus className="h-4 w-4 mr-1" /> Buat Catatan Pertama
            </Button>
          }
        />
      )}

      <NoteEditorSheet id={openId} onClose={() => setOpenId(null)} />
    </div>
  )
}
