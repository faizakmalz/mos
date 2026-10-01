'use client'
import { useEffect, useRef, useState } from 'react'
import { Download, FileText, FileSpreadsheet } from 'lucide-react'
import mammoth from 'mammoth'
import { useDoc, useUpdateDoc, useSaveDocFile } from '@/hooks/use-docs'
import { docsApi } from '@/lib/api/docs'
import { Sheet } from '@/components/ui/sheet'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { DocxEditor } from '@/components/docs/docx-editor'
import { DocxViewer } from '@/components/docs/docx-viewer'
import { XlsxEditor } from '@/components/docs/xlsx-editor'
import { getApiErrorMessage } from '@/lib/api/error'

export function DocEditorSheet({ id, onClose, editable = true }: { id: string | null; onClose: () => void; editable?: boolean }) {
  const { data: doc, isLoading } = useDoc(id ?? '')
  const update = useUpdateDoc(id ?? '')
  const saveFile = useSaveDocFile(id ?? '')
  const [title, setTitle] = useState('')
  const [fileBuffer, setFileBuffer] = useState<ArrayBuffer | null>(null)
  const [docxHtml, setDocxHtml] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Load the binary once per doc.
  // Only run mammoth for docx docs without editable content yet —
  // running it on xlsx buffers is wasted work and can confuse the UI.
  const docType = doc?.type
  const docContent = doc?.content
  useEffect(() => {
    if (!id) return
    let cancelled = false
    setFileBuffer(null)
    setDocxHtml(null)
    setError(null)
    docsApi
      .download(id)
      .then((res) => {
        if (cancelled) return
        res.data.arrayBuffer().then((buf) => {
          if (cancelled) return
          setFileBuffer(buf)
          // If a docx has no editable content yet, convert its HTML for editing.
          if (docType === 'docx' && !docContent) {
            mammoth
              .convertToHtml({ arrayBuffer: buf })
              .then((r) => {
                if (!cancelled && r.value) setDocxHtml(r.value)
              })
              .catch(() => {
                if (!cancelled) setError('Could not preview this document for editing.')
              })
          }
        })
      })
      .catch(() => {
        if (!cancelled) setError('Could not load the document file.')
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, docType])

  // titleDirty ensures a late-arriving server value never clobbers typing.
  const titleDirty = useRef(false)
  useEffect(() => {
    // Switching docs: adopt server state, clear dirty.
    titleDirty.current = false
    setTitle(doc?.title ?? '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc?.id])

  useEffect(() => {
    // Background refetch of the SAME doc: adopt only if the user hasn't edited.
    if (doc && !titleDirty.current && doc.title !== title) setTitle(doc.title)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc?.title])

  // Debounced title save.
  const titleTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    if (!doc || title === doc.title) return
    if (titleTimer.current) clearTimeout(titleTimer.current)
    titleTimer.current = setTimeout(() => {
      update.mutate({ title })
    }, 400)
    return () => {
      if (titleTimer.current) clearTimeout(titleTimer.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title])

  // Debounced content save with flush on unmount/close.
  const contentRef = useRef<Record<string, unknown>[] | null>(null)
  const contentTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const flushContent = () => {
    if (contentTimer.current) clearTimeout(contentTimer.current)
    if (contentRef.current) {
      update.mutate({ content: contentRef.current })
      contentRef.current = null
    }
  }
  useEffect(() => {
    return () => {
      flushContent()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])
  const handleContentChange = (blocks: Record<string, unknown>[]) => {
    contentRef.current = blocks
    if (contentTimer.current) clearTimeout(contentTimer.current)
    contentTimer.current = setTimeout(() => {
      flushContent()
    }, 600)
  }

  const handleDownload = async () => {
    if (!doc) return
    const res = await docsApi.download(doc.id)
    const url = URL.createObjectURL(res.data)
    const a = document.createElement('a')
    a.href = url
    a.download = doc.fileName ?? `${doc.title}.${doc.type}`
    a.click()
    URL.revokeObjectURL(url)
  }

  const icon = doc?.type === 'xlsx' ? FileSpreadsheet : FileText

  return (
    <Sheet
      open={!!id}
      onClose={onClose}
      title={doc?.title ?? 'Document'}
      subtitle={doc ? `${doc.type.toUpperCase()} · v${doc.version}` : undefined}
      size="xl"
      headerExtra={
        doc ? (
          <Button variant="outline" size="sm" onClick={handleDownload}>
            <Download className="h-4 w-4 mr-1" /> Download
          </Button>
        ) : undefined
      }
    >
      {isLoading || !doc ? (
        <div className="flex justify-center py-16"><Spinner size="lg" /></div>
      ) : (
        <div className="space-y-3">
          <Input
            value={title}
            onChange={(e) => {
              titleDirty.current = true
              setTitle(e.target.value)
            }}
            className="text-lg font-semibold"
            placeholder="Document title"
            disabled={!editable}
          />

          {error ? (
            <p className="text-sm text-destructive">{error}</p>
          ) : !fileBuffer ? (
            <div className="flex justify-center py-16"><Spinner size="lg" /></div>
          ) : doc.type === 'docx' ? (
            editable ? (
              <DocxEditor
                value={doc.content}
                onChange={handleContentChange}
                initialHtml={docxHtml}
              />
            ) : (
              <DocxViewer buffer={fileBuffer} />
            )
          ) : (
            <XlsxEditor buffer={fileBuffer} onSave={(file) => saveFile.mutate(file)} editable={editable} />
          )}
          {saveFile.isError && <p className="text-sm text-destructive">{getApiErrorMessage(saveFile.error)}</p>}
        </div>
      )}
    </Sheet>
  )
}