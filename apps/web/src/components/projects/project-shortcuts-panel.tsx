'use client'
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { FileText, FileSpreadsheet, NotebookPen, Pin, Plus, ArrowRight } from 'lucide-react'
import type { Project } from '@/lib/api/projects'
import { useDocs, useToggleDocPin } from '@/hooks/use-docs'
import { useNotes, useCreateNote, useTogglePin } from '@/hooks/use-notes'
import { extractNotePreview } from '@/lib/note-preview'
import { NoteEditorSheet } from '@/components/notes/note-editor-sheet'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn, formatDate } from '@/lib/utils'

interface ProjectShortcutsPanelProps {
  project: Project
  onOpenDocsTab?: () => void
  onOpenNotesTab?: () => void
}

export function ProjectShortcutsPanel({
  project,
  onOpenDocsTab,
  onOpenNotesTab,
}: ProjectShortcutsPanelProps) {
  const { data: projectDocs } = useDocs({
    scope: 'project',
    projectId: project.id,
    archived: false,
  })
  const toggleDocPin = useToggleDocPin()

  const { data: pinnedNotes } = useNotes({
    scope: 'project',
    projectId: project.id,
    pinned: true,
    archived: false,
  })
  const createNote = useCreateNote()
  const toggleNotePin = useTogglePin()
  const [openNoteId, setOpenNoteId] = useState<string | null>(null)

  const returnTo = `/projects/${project.id}`

  // Combine pinned docs + explicitly linked project docs + latest project docs
  const shortcutDocs = useMemo(() => {
    const map = new Map<
      string,
      { id: string; title: string; type: 'docx' | 'xlsx'; isPinned: boolean; isLinked: boolean }
    >()
    for (const d of projectDocs ?? []) {
      map.set(d.id, {
        id: d.id,
        title: d.title,
        type: d.type,
        isPinned: d.isPinned,
        isLinked: false,
      })
    }
    for (const rd of project.relatedDocs ?? []) {
      const existing = map.get(rd.id)
      map.set(rd.id, {
        id: rd.id,
        title: rd.title,
        type: rd.type,
        isPinned: existing?.isPinned ?? false,
        isLinked: true,
      })
    }
    return Array.from(map.values())
      .sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1
        if (a.isLinked !== b.isLinked) return a.isLinked ? -1 : 1
        return a.title.localeCompare(b.title)
      })
      .slice(0, 6)
  }, [projectDocs, project.relatedDocs])

  const handleQuickCreatePinnedNote = () => {
    createNote.mutate(
      {
        title: `Catatan ${project.name}`,
        projectId: project.id,
        isPinned: true,
      },
      { onSuccess: (note) => setOpenNoteId(note.id) },
    )
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {/* Shortcut Docs Penting */}
      <Card className="shadow-xs">
        <CardHeader className="pb-2.5">
          <CardTitle className="text-sm flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5">
              <FileText className="h-4 w-4 text-primary" />
              Shortcut Docs Penting
            </span>
            {onOpenDocsTab ? (
              <button
                type="button"
                onClick={onOpenDocsTab}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                Kelola di Tab Dokumen <ArrowRight className="h-3 w-3" />
              </button>
            ) : (
              <Link
                href={`/projects/${project.id}/docs`}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                Kelola Docs <ArrowRight className="h-3 w-3" />
              </Link>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {shortcutDocs.length === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-dashed px-3 py-3 text-xs text-muted-foreground">
              <span>Belum ada dokumen yang di-pin atau dihubungkan ke proyek ini.</span>
              {onOpenDocsTab ? (
                <Button type="button" size="sm" variant="outline" className="h-7 text-xs" onClick={onOpenDocsTab}>
                  <Plus className="mr-1 h-3 w-3" /> Buka Tab Dokumen
                </Button>
              ) : (
                <Link href={`/projects/${project.id}/docs`}>
                  <Button type="button" size="sm" variant="outline" className="h-7 text-xs">
                    <Plus className="mr-1 h-3 w-3" /> Buat Docs / RAB
                  </Button>
                </Link>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {shortcutDocs.map((doc) => (
                <div
                  key={doc.id}
                  className={cn(
                    'flex items-center justify-between gap-1.5 rounded-md border px-2.5 py-2 text-xs transition-colors hover:border-primary/50',
                    doc.type === 'xlsx'
                      ? 'bg-emerald-50/40 dark:bg-emerald-950/20'
                      : 'bg-blue-50/40 dark:bg-blue-950/20',
                  )}
                >
                  <Link
                    href={`/docs/${doc.id}?returnTo=${encodeURIComponent(returnTo)}`}
                    className="flex min-w-0 flex-1 items-center gap-1.5 font-medium hover:underline"
                  >
                    {doc.type === 'xlsx' ? (
                      <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    ) : (
                      <FileText className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                    )}
                    <span className="truncate">{doc.title}</span>
                    {doc.isPinned && (
                      <Badge variant="secondary" className="text-[9px] px-1 py-0 shrink-0">
                        Pin
                      </Badge>
                    )}
                  </Link>
                  {projectDocs?.some((pd) => pd.id === doc.id) && (
                    <button
                      type="button"
                      title={doc.isPinned ? 'Lepas Pin Docs' : 'Pin Docs ke Dashboard Proyek'}
                      onClick={() => toggleDocPin.mutate({ id: doc.id, pinned: !doc.isPinned })}
                      className="rounded p-1 text-muted-foreground hover:bg-background hover:text-primary"
                    >
                      <Pin className={cn('h-3 w-3', doc.isPinned && 'fill-primary text-primary')} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Catatan Penting (Pinned Notes) dengan Cuplikan Konten */}
      <Card className="shadow-xs">
        <CardHeader className="pb-2.5">
          <CardTitle className="text-sm flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5">
              <NotebookPen className="h-4 w-4 text-primary" />
              Catatan Penting (Pinned Notes)
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-6 px-2 text-xs text-primary"
                isLoading={createNote.isPending}
                onClick={handleQuickCreatePinnedNote}
              >
                <Plus className="mr-1 h-3 w-3" /> Catatan Baru
              </Button>
              {onOpenNotesTab ? (
                <button
                  type="button"
                  onClick={onOpenNotesTab}
                  className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  Semua <ArrowRight className="h-3 w-3" />
                </button>
              ) : (
                <Link
                  href={`/projects/${project.id}/notes`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  Semua <ArrowRight className="h-3 w-3" />
                </Link>
              )}
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {!pinnedNotes || pinnedNotes.length === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-dashed px-3 py-3 text-xs text-muted-foreground">
              <span>Pin catatan proyek di tab Catatan agar ringkasannya tampil di sini.</span>
              {onOpenNotesTab ? (
                <Button type="button" size="sm" variant="outline" className="h-7 text-xs" onClick={onOpenNotesTab}>
                  Buka Tab Catatan
                </Button>
              ) : (
                <Link href={`/projects/${project.id}/notes`}>
                  <Button type="button" size="sm" variant="outline" className="h-7 text-xs">
                    Buka Notes
                  </Button>
                </Link>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {pinnedNotes.slice(0, 4).map((note) => {
                const snippet = extractNotePreview(note.content, 160)
                return (
                  <div
                    key={note.id}
                    className="rounded-md border bg-background p-2.5 text-xs hover:border-primary/50 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setOpenNoteId(note.id)}
                        className="flex min-w-0 flex-1 items-start gap-2 text-left"
                      >
                        <span className="text-sm leading-none mt-0.5">{note.icon ?? '📝'}</span>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate font-semibold text-foreground hover:text-primary">
                              {note.title || 'Untitled note'}
                            </span>
                            <span className="text-[11px] text-muted-foreground shrink-0">
                              {formatDate(note.updatedAt)}
                            </span>
                          </div>
                          <p className="line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
                            {snippet || 'Catatan kosong — klik untuk menulis ringkasan.'}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        title="Lepas pin dari dashboard proyek"
                        onClick={() => toggleNotePin.mutate({ id: note.id, pinned: false })}
                        className="rounded p-1 text-primary hover:bg-muted shrink-0"
                      >
                        <Pin className="h-3 w-3 fill-primary" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <NoteEditorSheet id={openNoteId} onClose={() => setOpenNoteId(null)} />
    </div>
  )
}
