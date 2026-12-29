'use client'
import { useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { FileText, FileSpreadsheet, Plus, AlertTriangle, Archive } from 'lucide-react'
import { useDocs, useCreateDoc, useCreatePersonalDoc, useUploadDoc, useUploadPersonalDoc } from '@/hooks/use-docs'
import type { DocType } from '@/lib/api/docs'
import { DocsList, DocsToolbar } from '@/components/docs/docs-list'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { Dialog } from '@/components/ui/dialog'
import { getApiErrorMessage } from '@/lib/api/error'
import { validateDocUpload } from '@/lib/upload'
import { DOC_TEMPLATES, buildTemplateXlsxFile, type DocTemplateItem } from '@/lib/doc-templates'
import { cn } from '@/lib/utils'

export type DocsScope = 'workspace' | 'personal' | 'project'

export function DocsPage({
  scope,
  projectId,
  heading,
  description,
}: {
  scope: DocsScope
  projectId?: string
  heading: string
  description: string
}) {
  const router = useRouter()
  const pathname = usePathname()
  const [showArchived, setShowArchived] = useState(false)
  const [typeFilter, setTypeFilter] = useState<'all' | DocType>('all')
  const params =
    scope === 'project'
      ? { scope: 'project' as const, projectId, archived: showArchived, ...(typeFilter !== 'all' ? { type: typeFilter } : {}) }
      : { scope, archived: showArchived, ...(typeFilter !== 'all' ? { type: typeFilter } : {}) }

  const { data: docs, isLoading, isError, error, refetch } = useDocs(params)
  const createWorkspaceDoc = useCreateDoc()
  const createPersonalDoc = useCreatePersonalDoc()
  const uploadWorkspaceDoc = useUploadDoc()
  const uploadPersonalDoc = useUploadPersonalDoc()
  const create = scope === 'personal' ? createPersonalDoc : createWorkspaceDoc
  const upload = scope === 'personal' ? uploadPersonalDoc : uploadWorkspaceDoc

  const [createOpen, setCreateOpen] = useState(false)
  const [createType, setCreateType] = useState<DocType>('docx')
  const [selectedTemplate, setSelectedTemplate] = useState<DocTemplateItem>(DOC_TEMPLATES[0])
  const [docTitleInput, setDocTitleInput] = useState(DOC_TEMPLATES[0].defaultTitle)
  const [creating, setCreating] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)

  const openDocWorkspace = (docId: string) => {
    const returnTo = encodeURIComponent(pathname || '/docs')
    router.push(`/docs/${docId}?returnTo=${returnTo}`)
  }

  const handleOpenCreate = (type: DocType) => {
    const first = DOC_TEMPLATES.find((t) => t.type === type) ?? DOC_TEMPLATES[0]
    setCreateType(type)
    setSelectedTemplate(first)
    setDocTitleInput(first.defaultTitle)
    setCreateOpen(true)
  }

  const handleSelectTemplate = (tpl: DocTemplateItem) => {
    setSelectedTemplate(tpl)
    setDocTitleInput(tpl.defaultTitle)
  }

  const handleConfirmCreate = async () => {
    if (creating) return
    setCreating(true)
    const cleanTitle = docTitleInput.trim() || selectedTemplate.defaultTitle || 'Untitled document'
    try {
      if (createType === 'xlsx' && selectedTemplate.sheetKey && selectedTemplate.sheetKey !== 'blank') {
        const file = await buildTemplateXlsxFile(selectedTemplate)
        if (file) {
          const doc = await upload.mutateAsync({
            data: { title: cleanTitle, type: 'xlsx', ...(projectId ? { projectId } : {}) },
            file,
          })
          setCreateOpen(false)
          openDocWorkspace(doc.id)
          return
        }
      }

      const doc = await create.mutateAsync({
        title: cleanTitle,
        type: createType,
        ...(projectId ? { projectId } : {}),
        ...(createType === 'docx' && selectedTemplate.content ? { content: selectedTemplate.content } : {}),
      })
      setCreateOpen(false)
      openDocWorkspace(doc.id)
    } catch (e) {
      setUploadError(getApiErrorMessage(e))
      setCreateOpen(false)
    } finally {
      setCreating(false)
    }
  }

  const handleUpload = (file: File) => {
    const check = validateDocUpload(file)
    if (!check.ok) {
      setUploadError(check.error ?? 'That file could not be uploaded.')
      return
    }
    setUploadError(null)
    const input = {
      title: check.title,
      type: check.kind,
      ...(projectId ? { projectId } : {}),
    }
    upload.mutate(
      { data: input, file },
      {
        onError: (e) => setUploadError(getApiErrorMessage(e)),
        onSuccess: () => setUploadError(null),
      },
    )
  }

  const templatesForType = DOC_TEMPLATES.filter((t) => t.type === createType)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-semibold">
          <FileText className="h-5 w-5" /> {heading}
        </h1>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>

      <DocsToolbar
        onNew={() => handleOpenCreate('docx')}
        onNewSpreadsheet={() => handleOpenCreate('xlsx')}
        onUpload={handleUpload}
        newLabel="New Document"
        showArchived={showArchived}
        onToggleArchived={() => setShowArchived((v) => !v)}
      />

      <div className="flex items-center gap-1.5">
        {([
          { id: 'all', label: 'Semua' },
          { id: 'docx', label: 'Dokumen (.docx)' },
          { id: 'xlsx', label: 'Spreadsheet (.xlsx)' },
        ] as const).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setTypeFilter(tab.id)}
            className={cn(
              'rounded-md px-3 py-1 text-xs font-medium transition-colors',
              typeFilter === tab.id ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground',
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {uploadError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="flex-1">{uploadError}</div>
          <button
            className="text-xs underline underline-offset-2"
            onClick={() => setUploadError(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="flex justify-center py-12"><Spinner size="lg" /></div>
      ) : isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} title="Could not load documents" />
      ) : docs && docs.length ? (
        <Card>
          <CardContent className="pt-4">
            <DocsList docs={docs} onOpen={openDocWorkspace} />
          </CardContent>
        </Card>
      ) : showArchived ? (
        <EmptyState
          icon={Archive}
          title="Nothing archived"
          description="Archived documents will appear here, where you can restore them."
        />
      ) : (
        <EmptyState
          icon={FileText}
          title="No documents yet"
          description="Upload a .docx or .xlsx file, or create a blank document."
          action={
            <div className="flex gap-2">
              <Button onClick={() => handleOpenCreate('docx')}><Plus className="h-4 w-4 mr-1" />Blank Document</Button>
              <Button variant="outline" onClick={() => handleOpenCreate('xlsx')}><Plus className="h-4 w-4 mr-1" />Blank Spreadsheet</Button>
            </div>
          }
        />
      )}

      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={`Buat ${createType === 'docx' ? 'Dokumen Word (DOCX)' : 'Spreadsheet Excel (XLSX)'}`}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={() => void handleConfirmCreate()} isLoading={creating}>Create</Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant={createType === 'docx' ? 'default' : 'outline'}
              onClick={() => handleOpenCreate('docx')}
            >
              <FileText className="mr-1.5 h-3.5 w-3.5" /> Dokumen (.docx)
            </Button>
            <Button
              type="button"
              size="sm"
              variant={createType === 'xlsx' ? 'default' : 'outline'}
              onClick={() => handleOpenCreate('xlsx')}
            >
              <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" /> Spreadsheet (.xlsx)
            </Button>
          </div>

          <div className="space-y-1">
            <label htmlFor="new-doc-title" className="text-xs font-medium text-muted-foreground">
              Judul Dokumen
            </label>
            <Input
              id="new-doc-title"
              value={docTitleInput}
              onChange={(e) => setDocTitleInput(e.target.value)}
              placeholder="Masukkan judul dokumen..."
            />
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground">Pilih Template</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {templatesForType.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleSelectTemplate(tpl)}
                  className={cn(
                    'rounded-md border p-3 text-left transition-colors',
                    selectedTemplate.id === tpl.id
                      ? 'border-primary bg-primary/5 ring-1 ring-primary'
                      : 'hover:bg-accent/50',
                  )}
                >
                  <p className="text-sm font-medium">{tpl.name}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{tpl.description}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </Dialog>
    </div>
  )
}
