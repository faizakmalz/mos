'use client'
import { useMemo, useState } from 'react'
import { Pin, Archive, ArchiveRestore, Trash2, Pencil } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Note } from '@/lib/api/notes'
import { useTogglePin, useToggleArchive, useDeleteNote } from '@/hooks/use-notes'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/shared/empty-state'

export function NotesList({ notes, onOpen }: { notes: Note[]; onOpen: (id: string) => void }) {
  const pin = useTogglePin()
  const archive = useToggleArchive()
  const remove = useDeleteNote()

  const sorted = useMemo(
    () =>
      [...notes].sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      }),
    [notes],
  )

  if (sorted.length === 0) {
    return (
      <EmptyState title="No notes yet" description="Create a note to start brainstorming." />
    )
  }

  return (
    <div className="space-y-2">
      {sorted.map((note) => (
        <div
          key={note.id}
          className="group flex items-center justify-between gap-3 rounded-md border bg-background px-3 py-2.5 transition-colors hover:border-primary/50"
        >
          <button onClick={() => onOpen(note.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
            <span
              className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-sm', note.color ?? 'bg-accent text-foreground')}
            >
              {note.icon ?? '📝'}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{note.title || 'Untitled'}</p>
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                Updated {new Date(note.updatedAt).toLocaleDateString()}
                {note.isPinned && <Badge variant="secondary" className="text-[10px]">Pinned</Badge>}
              </p>
            </div>
          </button>
          <div className="flex shrink-0 items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8"
              title={note.isPinned ? 'Unpin' : 'Pin'}
              onClick={() => pin.mutate({ id: note.id, pinned: !note.isPinned })}
            >
              <Pin className={cn('h-4 w-4', note.isPinned && 'fill-primary text-primary')} />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8"
              title={note.isArchived ? 'Restore' : 'Archive'}
              onClick={() => archive.mutate({ id: note.id, archived: !note.isArchived })}
            >
              {note.isArchived ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-destructive"
              title="Delete"
              onClick={() => remove.mutate(note.id)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      ))}
    </div>
  )
}

export function NotesToolbar({ onNew, newLabel = 'New Note' }: { onNew: () => void; newLabel?: string }) {
  return (
    <div className="flex items-center justify-between">
      <p className="text-sm text-muted-foreground">Shared notes across your workspace.</p>
      <Button onClick={onNew}><Pencil className="h-4 w-4 mr-1" />{newLabel}</Button>
    </div>
  )
}