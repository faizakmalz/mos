'use client'
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { FileText, FileSpreadsheet, Plus, Search, X, Check, Link2 } from 'lucide-react'
import type { Doc, DocLinkSummary } from '@/lib/api/docs'
import { useDocs, useCreateDoc, useUploadDoc } from '@/hooks/use-docs'
import { DOC_TEMPLATES, buildTemplateXlsxFile, type DocTemplateItem } from '@/lib/doc-templates'
import { cn } from '@/lib/utils'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'

export function DocBadgeIcon({ type, className }: { type?: 'docx' | 'xlsx'; className?: string }) {
  if (type === 'xlsx') {
    return <FileSpreadsheet className={cn('h-3.5 w-3.5 text-emerald-600 shrink-0', className)} />
  }
  return <FileText className={cn('h-3.5 w-3.5 text-blue-600 shrink-0', className)} />
}

export function DocLinkChipList({
  docs,
  returnTo,
  onRemove,
  emptyLabel,
}: {
  docs: DocLinkSummary[]
  returnTo?: string
  onRemove?: (docId: string) => void
  emptyLabel?: string
}) {
  if (docs.length === 0) {
    return emptyLabel ? <p className="text-xs text-muted-foreground">{emptyLabel}</p> : null
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {docs.map((doc) => {
        const href = returnTo
          ? `/docs/${doc.id}?returnTo=${encodeURIComponent(returnTo)}`
          : `/docs/${doc.id}`
        return (
          <span
            key={doc.id}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium transition-colors',
              doc.type === 'xlsx'
                ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900 hover:bg-emerald-100/80 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200'
                : 'border-blue-200 bg-blue-50/70 text-blue-900 hover:bg-blue-100/80 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200',
            )}
          >
            <Link href={href} className="inline-flex items-center gap-1.5 hover:underline">
              <DocBadgeIcon type={doc.type} />
              <span className="max-w-[200px] truncate">{doc.title}</span>
              <span className="rounded bg-background/70 px-1 py-0.5 text-[10px] uppercase opacity-75">
                {doc.type}
              </span>
            </Link>
            {onRemove && (
              <button
                type="button"
                aria-label={`Lepas dokumen ${doc.title}`}
                onClick={() => onRemove(doc.id)}
                className="ml-0.5 rounded p-0.5 text-muted-foreground hover:bg-background/80 hover:text-destructive"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </span>
        )
      })}
    </div>
  )
}

export function useAvailableSharedDocs(projectId?: string) {
  const { data: workspaceDocs } = useDocs({ scope: 'workspace', archived: false })
  const { data: projectDocs } = useDocs(
    projectId ? { scope: 'project', projectId, archived: false } : { scope: 'project', archived: false },
  )

  return useMemo(() => {
    const map = new Map<string, Doc>()
    // Project-specific docs first when a projectId is given
    for (const d of projectDocs ?? []) {
      if (!projectId || d.projectId === projectId) map.set(d.id, d)
    }
    for (const d of workspaceDocs ?? []) {
      if (!map.has(d.id)) map.set(d.id, d)
    }
    return Array.from(map.values())
  }, [projectDocs, workspaceDocs, projectId])
}

interface DocLinkerFieldProps {
  projectId?: string
  selectedDocIds: string[]
  onChange: (nextIds: string[], resolvedDocs?: DocLinkSummary[]) => void
  linkedDocsMeta?: DocLinkSummary[]
  returnTo?: string
  allowQuickCreate?: boolean
  compact?: boolean
}

export function DocLinkerField({
  projectId,
  selectedDocIds,
  onChange,
  linkedDocsMeta,
  returnTo,
  allowQuickCreate = true,
  compact = false,
}: DocLinkerFieldProps) {
  const availableDocs = useAvailableSharedDocs(projectId)
  const createDoc = useCreateDoc()
  const uploadDoc = useUploadDoc()

  const [pickerOpen, setPickerOpen] = useState(false)
  const [creatingOpen, setCreatingOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [newTitle, setNewTitle] = useState('')
  const [templateId, setTemplateId] = useState<string>(DOC_TEMPLATES[0].id)
  const [createdExtras, setCreatedExtras] = useState<DocLinkSummary[]>([])

  const docLookup = useMemo(() => {
    const map = new Map<string, DocLinkSummary>()
    for (const d of linkedDocsMeta ?? []) map.set(d.id, d)
    for (const d of createdExtras) map.set(d.id, d)
    for (const d of availableDocs) {
      map.set(d.id, { id: d.id, title: d.title, type: d.type, projectId: d.projectId })
    }
    return map
  }, [linkedDocsMeta, createdExtras, availableDocs])

  const selectedDocs: DocLinkSummary[] = useMemo(
    () =>
      selectedDocIds.map(
        (id) =>
          docLookup.get(id) ?? {
            id,
            title: 'Dokumen terhubung',
            type: 'docx',
            projectId: projectId ?? null,
          },
      ),
    [selectedDocIds, docLookup, projectId],
  )

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase()
    return availableDocs.filter((d) => !q || d.title.toLowerCase().includes(q))
  }, [availableDocs, search])

  const toggleDoc = (doc: Doc) => {
    const summary: DocLinkSummary = {
      id: doc.id,
      title: doc.title,
      type: doc.type,
      projectId: doc.projectId,
    }
    const exists = selectedDocIds.includes(doc.id)
    const nextIds = exists
      ? selectedDocIds.filter((id) => id !== doc.id)
      : [...selectedDocIds, doc.id]
    const nextDocs = nextIds
      .map((id) => (id === doc.id ? summary : docLookup.get(id)))
      .filter((d): d is DocLinkSummary => !!d)
    onChange(nextIds, nextDocs)
  }

  const handleQuickCreate = async () => {
    const tpl: DocTemplateItem =
      DOC_TEMPLATES.find((t) => t.id === templateId) ?? DOC_TEMPLATES[0]
    const title = (newTitle.trim() || tpl.defaultTitle).slice(0, 120)
    let created: Doc
    if (tpl.type === 'xlsx' && tpl.sheetKey && tpl.sheetKey !== 'blank') {
      const file = await buildTemplateXlsxFile({ ...tpl, defaultTitle: title })
      if (file) {
        created = await uploadDoc.mutateAsync({
          data: { title, type: 'xlsx', projectId },
          file,
        })
      } else {
        created = await createDoc.mutateAsync({ title, type: 'xlsx', projectId })
      }
    } else {
      created = await createDoc.mutateAsync({
        title,
        type: tpl.type,
        projectId,
        content: tpl.content ?? null,
      })
    }
    const summary: DocLinkSummary = {
      id: created.id,
      title: created.title,
      type: created.type,
      projectId: created.projectId,
    }
    setCreatedExtras((prev) => [...prev, summary])
    if (!selectedDocIds.includes(created.id)) {
      onChange([...selectedDocIds, created.id], [...selectedDocs, summary])
    }
    setNewTitle('')
    setCreatingOpen(false)
  }

  const creating = createDoc.isPending || uploadDoc.isPending

  return (
    <div className="space-y-2">
      <DocLinkChipList
        docs={selectedDocs}
        returnTo={returnTo}
        onRemove={(docId) =>
          onChange(
            selectedDocIds.filter((id) => id !== docId),
            selectedDocs.filter((d) => d.id !== docId),
          )
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={compact ? 'h-7 text-xs' : 'h-8 text-xs'}
          onClick={() => {
            setPickerOpen((v) => !v)
            setCreatingOpen(false)
          }}
        >
          <Link2 className="mr-1.5 h-3.5 w-3.5" />
          {pickerOpen ? 'Tutup Pilihan Dokumen' : 'Hubungkan Dokumen'}
        </Button>

        {allowQuickCreate && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className={compact ? 'h-7 text-xs' : 'h-8 text-xs'}
            onClick={() => {
              setCreatingOpen((v) => !v)
              setPickerOpen(false)
            }}
          >
            <Plus className="mr-1 h-3.5 w-3.5" />
            Buat Dokumen Baru
          </Button>
        )}
      </div>

      {pickerOpen && (
        <div className="rounded-md border bg-background p-2.5 shadow-sm space-y-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari dokumen proyek atau workspace..."
              className="h-8 pl-8 text-xs"
            />
          </div>
          <div className="max-h-44 overflow-y-auto divide-y rounded border">
            {filteredDocs.length === 0 ? (
              <p className="p-3 text-center text-xs text-muted-foreground">
                Belum ada dokumen bersama yang cocok. Klik &quot;Buat Dokumen Baru&quot; untuk menambahkan.
              </p>
            ) : (
              filteredDocs.map((doc) => {
                const selected = selectedDocIds.includes(doc.id)
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => toggleDoc(doc)}
                    className={cn(
                      'flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-muted/60',
                      selected && 'bg-primary/5',
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <DocBadgeIcon type={doc.type} />
                      <span className="truncate font-medium">{doc.title}</span>
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                        {doc.projectId ? 'Proyek' : 'Workspace'}
                      </span>
                    </span>
                    {selected && <Check className="h-3.5 w-3.5 text-primary shrink-0" />}
                  </button>
                )
              })
            )}
          </div>
        </div>
      )}

      {creatingOpen && (
        <div className="rounded-md border bg-muted/30 p-3 space-y-2.5">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <p className="mb-1 text-[11px] font-medium text-muted-foreground">Template Dokumen</p>
              <select
                value={templateId}
                onChange={(e) => setTemplateId(e.target.value)}
                className="flex h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs"
              >
                {DOC_TEMPLATES.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    [{tpl.type.toUpperCase()}] {tpl.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <p className="mb-1 text-[11px] font-medium text-muted-foreground">Judul Dokumen</p>
              <Input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder={
                  DOC_TEMPLATES.find((t) => t.id === templateId)?.defaultTitle ?? 'Judul dokumen'
                }
                className="h-8 text-xs"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 text-xs"
              onClick={() => setCreatingOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              size="sm"
              className="h-7 text-xs"
              isLoading={creating}
              onClick={handleQuickCreate}
            >
              Buat & Hubungkan
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
