'use client'
import { useState } from 'react'
import { FileText, Plus, AlertTriangle, Archive } from 'lucide-react'
import { useDocs, useCreateDoc, useCreatePersonalDoc, useUploadDoc, useUploadPersonalDoc } from '@/hooks/use-docs'
import type { DocType } from '@/lib/api/docs'
import { DocsList, DocsToolbar } from '@/components/docs/docs-list'
import { DocEditorSheet } from '@/components/docs/doc-editor-sheet'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Spinner } from '@/components/ui/spinner'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { Dialog } from '@/components/ui/dialog'
import { getApiErrorMessage } from '@/lib/api/error'
import { validateDocUpload } from '@/lib/upload'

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
  const [showArchived, setShowArchived] = useState(false)
  const params =
    scope === 'project'
      ? { scope: 'project' as const, projectId, archived: showArchived }
      : { scope, archived: showArchived }
  const { data: docs, isLoading, isError, error, refetch } = useDocs(params)
  const createWorkspaceDoc = useCreateDoc()
  const createPersonalDoc = useCreatePersonalDoc()
  const uploadWorkspaceDoc = useUploadDoc()
  const uploadPersonalDoc = useUploadPersonalDoc()
  const create = scope === 'personal' ? createPersonalDoc : createWorkspaceDoc
  const upload = scope === 'personal' ? uploadPersonalDoc : uploadWorkspaceDoc
  const [openId, setOpenId] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [createType, setCreateType] = useState<DocType>('docx')
  const [uploadError, setUploadError] = useState<string | null>(null)

  const handleCreate = (type: DocType) => {
    setCreateType(type)
    setCreateOpen(true)
  }

  const handleConfirmCreate = () => {
    const input = { title: 'Untitled document', type: createType, ...(projectId ? { projectId } : {}) }
    create.mutate(input, {
      onSuccess: (doc) => setOpenId(doc.id),
    })
    setCreateOpen(false)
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-semibold">
          <FileText className="h-5 w-5" /> {heading}
        </h1>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>

      <DocsToolbar
        onNew={() => handleCreate('docx')}
        onUpload={handleUpload}
        newLabel="New Document"
        showArchived={showArchived}
        onToggleArchived={() => setShowArchived((v) => !v)}
      />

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
            <DocsList docs={docs} onOpen={setOpenId} />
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
              <Button onClick={() => handleCreate('docx')}><Plus className="h-4 w-4 mr-1" />Blank Document</Button>
              <Button variant="outline" onClick={() => handleCreate('xlsx')}><Plus className="h-4 w-4 mr-1" />Blank Spreadsheet</Button>
            </div>
          }
        />
      )}

      <DocEditorSheet id={openId} onClose={() => setOpenId(null)} />

      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={`Create blank ${createType.toUpperCase()}`}
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={handleConfirmCreate}>Create</Button>
          </>
        }
      >
        <p className="text-sm text-muted-foreground">
          A blank {createType === 'docx' ? 'Word document' : 'spreadsheet'} will be created in{' '}
          {scope === 'personal' ? 'your personal space' : projectId ? 'this project' : 'the workspace'}.
        </p>
      </Dialog>
    </div>
  )
}