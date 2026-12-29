'use client'
import { useMemo, useState } from 'react'
import { FileText, FileSpreadsheet, Pin, Archive, ArchiveRestore, Trash2, Upload, Plus } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Doc } from '@/lib/api/docs'
import { useToggleDocPin, useToggleDocArchive, useDeleteDoc } from '@/hooks/use-docs'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/shared/empty-state'
import { Dialog } from '@/components/ui/dialog'
import { ErrorState } from '@/components/shared/error-state'

/**
 * Row actions are revealed on hover, but hover alone is unreachable by keyboard
 * and does not exist on touch. `focus-within` covers keyboard and `md:opacity-0`
 * keeps them permanently visible on small/touch screens.
 */
const ACTION_REVEAL =
  'flex shrink-0 items-center gap-1 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100'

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
  const [pendingDelete, setPendingDelete] = useState<Doc | null>(null)

  const sorted = useMemo(
    () =>
      [...docs].sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      }),
    [docs],
  )

  function confirmDelete() {
    if (!pendingDelete) return
    const id = pendingDelete.id
    setPendingDelete(null)
    remove.mutate(id)
  }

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
                {doc.isArchived && <Badge variant="secondary" className="text-[10px]">Archived</Badge>}
              </p>
            </div>
          </button>
          <div className={ACTION_REVEAL}>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8"
              title={doc.isPinned ? 'Unpin' : 'Pin'}
              aria-label={doc.isPinned ? `Unpin ${doc.title}` : `Pin ${doc.title}`}
              onClick={() => pin.mutate({ id: doc.id, pinned: !doc.isPinned })}
            >
              <Pin className={cn('h-4 w-4', doc.isPinned && 'fill-primary text-primary')} />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8"
              title={doc.isArchived ? 'Restore' : 'Archive'}
              aria-label={doc.isArchived ? `Restore ${doc.title}` : `Archive ${doc.title}`}
              onClick={() => archive.mutate({ id: doc.id, archived: !doc.isArchived })}
            >
              {doc.isArchived ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-destructive"
              title="Delete"
              aria-label={`Delete ${doc.title}`}
              onClick={() => setPendingDelete(doc)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      ))}

      {remove.isError && (
        <ErrorState
          error={remove.error}
          title="Could not delete document"
          onRetry={() => remove.reset()}
        />
      )}

      <Dialog
        open={!!pendingDelete}
        onClose={() => setPendingDelete(null)}
        title="Delete this document?"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setPendingDelete(null)}>Cancel</Button>
            <Button
              variant="destructive"
              disabled={remove.isPending}
              onClick={confirmDelete}
            >
              {remove.isPending ? 'Deleting…' : 'Delete'}
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted-foreground">
          &quot;{pendingDelete?.title}&quot; will be removed from the list. Its stored
          file is retained on the server and the document can be recovered by an
          administrator.
        </p>
      </Dialog>
    </div>
  )
}

export function DocsToolbar({
  onNew,
  onNewSpreadsheet,
  onUpload,
  newLabel = 'New Document',
  showArchived,
  onToggleArchived,
}: {
  onNew: () => void
  onNewSpreadsheet?: () => void
  onUpload: (file: File) => void
  newLabel?: string
  showArchived?: boolean
  onToggleArchived?: () => void
}) {
  const [uploadKey, setUploadKey] = useState(0)
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground">Documents in this workspace.</p>
      <div className="flex items-center gap-2">
        {onToggleArchived && (
          <Button
            variant={showArchived ? 'default' : 'outline'}
            size="sm"
            onClick={onToggleArchived}
            aria-pressed={!!showArchived}
          >
            <Archive className="mr-1 h-4 w-4" />
            {showArchived ? 'Viewing archived' : 'Archived'}
          </Button>
        )}
        <label className="cursor-pointer">
          <span className="inline-flex items-center gap-1 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-accent">
            <Upload className="h-4 w-4" /> Upload
          </span>
          <input
            key={uploadKey}
            type="file"
            accept=".docx,.xlsx,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) onUpload(f)
              e.target.value = ''
              setUploadKey((k) => k + 1)
            }}
          />
        </label>
        {onNewSpreadsheet && (
          <Button variant="outline" onClick={onNewSpreadsheet}>
            <FileSpreadsheet className="h-4 w-4 mr-1 text-emerald-600" />New Spreadsheet
          </Button>
        )}
        <Button onClick={onNew}><Plus className="h-4 w-4 mr-1" />{newLabel}</Button>
      </div>
    </div>
  )
}