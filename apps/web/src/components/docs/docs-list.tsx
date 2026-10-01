'use client'
import { useMemo, useState } from 'react'
import { FileText, FileSpreadsheet, Pin, Archive, ArchiveRestore, Trash2, Upload, Plus } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Doc } from '@/lib/api/docs'
import { useToggleDocPin, useToggleDocArchive, useDeleteDoc } from '@/hooks/use-docs'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/shared/empty-state'

function DocIcon({ type }: { type: Doc['type'] }) {
  return type === 'xlsx' ? (
    <FileSpreadsheet className="h-4 w-4 text-emerald-500" />
  ) : (
    <FileText className="h-4 w-4 text-sky-500" />
  )
}

export function DocsList({ docs, onOpen }: { docs: Doc[]; onOpen: (id: string) => void }) {
  const pin = useToggleDocPin()
  const archive = useToggleDocArchive()
  const remove = useDeleteDoc()

  const sorted = useMemo(
    () =>
      [...docs].sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      }),
    [docs],
  )

  if (sorted.length === 0) {
    return (
      <EmptyState title="No documents yet" description="Upload a file or create a blank document." />
    )
  }

  return (
    <div className="space-y-2">
      {sorted.map((doc) => (
        <div
          key={doc.id}
          className="group flex items-center justify-between gap-3 rounded-md border bg-background px-3 py-2.5 transition-colors hover:border-primary/50"
        >
          <button onClick={() => onOpen(doc.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-accent">
              <DocIcon type={doc.type} />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{doc.title || 'Untitled'}</p>
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                {doc.type.toUpperCase()} · v{doc.version} ·{' '}
                {doc.fileSize ? `${(doc.fileSize / 1024).toFixed(1)} KB` : '—'} · Updated{' '}
                {new Date(doc.updatedAt).toLocaleDateString()}
                {doc.isPinned && <Badge variant="secondary" className="text-[10px]">Pinned</Badge>}
              </p>
            </div>
          </button>
          <div className="flex shrink-0 items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8"
              title={doc.isPinned ? 'Unpin' : 'Pin'}
              onClick={() => pin.mutate({ id: doc.id, pinned: !doc.isPinned })}
            >
              <Pin className={cn('h-4 w-4', doc.isPinned && 'fill-primary text-primary')} />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8"
              title={doc.isArchived ? 'Restore' : 'Archive'}
              onClick={() => archive.mutate({ id: doc.id, archived: !doc.isArchived })}
            >
              {doc.isArchived ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-destructive"
              title="Delete"
              onClick={() => remove.mutate(doc.id)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      ))}
    </div>
  )
}

export function DocsToolbar({
  onNew,
  onUpload,
  newLabel = 'New Document',
}: {
  onNew: () => void
  onUpload: (file: File) => void
  newLabel?: string
}) {
  const [uploadKey, setUploadKey] = useState(0)
  return (
    <div className="flex items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground">Documents in this workspace.</p>
      <div className="flex items-center gap-2">
        <label className="cursor-pointer">
          <span className="inline-flex items-center gap-1 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-accent">
            <Upload className="h-4 w-4" /> Upload
          </span>
          <input
            key={uploadKey}
            type="file"
            accept=".docx,.xlsx"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) onUpload(f)
              e.target.value = ''
              setUploadKey((k) => k + 1)
            }}
          />
        </label>
        <Button onClick={onNew}><Plus className="h-4 w-4 mr-1" />{newLabel}</Button>
      </div>
    </div>
  )
}