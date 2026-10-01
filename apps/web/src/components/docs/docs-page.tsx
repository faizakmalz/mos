'use client'
import { useState } from 'react'
import { FileText, Plus } from 'lucide-react'
import { useDocs, useCreateDoc, useCreatePersonalDoc, useUploadDoc, useUploadPersonalDoc } from '@/hooks/use-docs'
import type { DocType } from '@/lib/api/docs'
import { DocsList, DocsToolbar } from '@/components/docs/docs-list'
import { DocEditorSheet } from '@/components/docs/doc-editor-sheet'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Spinner } from '@/components/ui/spinner'
import { EmptyState } from '@/components/shared/empty-state'
import { Dialog } from '@/components/ui/dialog'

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
  const params =
    scope === 'project'
      ? { scope: 'project' as const, projectId, archived: false }
      : { scope, archived: false }
  const { data: docs, isLoading } = useDocs(params)
  const create = scope === 'personal' ? useCreatePersonalDoc() : useCreateDoc()
  const upload = scope === 'personal' ? useUploadPersonalDoc() : useUploadDoc()
  const [openId, setOpenId] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [createType, setCreateType] = useState<DocType>('docx')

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
    const type: DocType = file.name.endsWith('.xlsx') ? 'xlsx' : 'docx'
    const input = { title: file.name.replace(/\.[^.]+$/, ''), type, ...(projectId ? { projectId } : {}) }
    upload.mutate({ data: input, file })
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
      />

      {isLoading ? (
        <div className="flex justify-center py-12"><Spinner size="lg" /></div>
      ) : docs && docs.length ? (
        <Card>
          <CardContent className="pt-4">
            <DocsList docs={docs} onOpen={setOpenId} />
          </CardContent>
        </Card>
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