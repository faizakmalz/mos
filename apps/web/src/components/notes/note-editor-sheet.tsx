'use client'
import { useEffect, useRef, useState } from 'react'
import { useNote, useUpdateNote } from '@/hooks/use-notes'
import type { NoteBlock } from '@/lib/api/notes'
import { Sheet } from '@/components/ui/sheet'
import { Input } from '@/components/ui/input'
import { NoteEditor } from '@/components/notes/note-editor'

function useDebouncedValue<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(t)
  }, [value, delay])
  return debounced
}

export function NoteEditorSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { data: note } = useNote(id ?? '')
  const update = useUpdateNote(id ?? '')
  const [title, setTitle] = useState('')

  // Local title state so typing feels instant; debounce the API save.
  // titleDirty ensures a late-arriving server value never clobbers typing.
  const titleDirty = useRef(false)
  const debouncedTitle = useDebouncedValue(title, 400)

  useEffect(() => {
    // A newly opened note starts with a clean slate: allow the server title to be
    // adopted once it arrives.
    titleDirty.current = false
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  useEffect(() => {
    // Opening a new note makes the editor typeable straight away, while the
    // GET for that note is still in flight. If the user starts typing before it
    // lands, adopting the server title here would wipe what they typed -- the
    // note would be saved as "Untitled note". Only adopt when untouched.
    if (titleDirty.current) return
    titleDirty.current = false
    setTitle(note?.title ?? '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note?.id])

  useEffect(() => {
    // Background refetch of the SAME note: adopt only if the user hasn't edited.
    if (note && !titleDirty.current && note.title !== title) setTitle(note.title)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note?.title])

  useEffect(() => {
    // Skip the initial empty value so mount never blanks the server title.
    if (!debouncedTitle) return
    if (debouncedTitle !== note?.title) {
      update.mutate({ title: debouncedTitle })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedTitle])

  const handleTitleChange = (v: string) => {
    titleDirty.current = true
    setTitle(v)
  }

  // Content save: debounce with flush on close/unmount.
  // (A ref alone never re-renders, so the old useDebouncedValue(contentRef.current)
  // stayed null forever and content edits were silently lost.)
  //
  // The pending draft must live in a REF, not state. Holding it in state made
  // flushContent close over the pre-update value: the debounce timer was
  // scheduled during a render where setContentDraft had not yet applied, so it
  // always saved the content one keystroke behind and then cleared the state,
  // leaving the later close-flush a no-op. The final character typed before
  // closing was permanently lost. Mirrors doc-editor-sheet.tsx.
  const contentRef = useRef<NoteBlock[] | null>(null)
  const contentTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const contentState = useRef<{ noteId: string | undefined; snapshot: string | undefined }>({
    noteId: undefined,
    snapshot: undefined,
  })
  const flushContent = () => {
    if (contentTimer.current) clearTimeout(contentTimer.current)
    contentTimer.current = null
    if (contentRef.current) {
      update.mutate({ content: contentRef.current })
      contentRef.current = null
    }
  }
  useEffect(() => {
    if (!id) return
    return () => {
      flushContent()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])
  const handleContentChange = (blocks: NoteBlock[]) => {
    const snapshot = JSON.stringify(blocks)
    if (snapshot === contentState.current.snapshot && note?.id === contentState.current.noteId) return
    contentState.current = { noteId: note?.id, snapshot }
    contentRef.current = blocks
    if (contentTimer.current) clearTimeout(contentTimer.current)
    contentTimer.current = setTimeout(() => {
      flushContent()
    }, 600)
  }
  const handleClose = () => {
    flushContent()
    onClose()
  }

  return (
    <Sheet open={!!id} onClose={handleClose} title={title || 'Note'} size="lg">
      {note && (
        <div className="space-y-3">
          <Input
            value={title}
            onChange={(e) => handleTitleChange(e.target.value)}
            className="text-lg font-semibold"
            placeholder="Note title"
          />
          <NoteEditor
            key={note.id}
            value={note.content}
            onChange={handleContentChange}
          />
        </div>
      )}
    </Sheet>
  )
}