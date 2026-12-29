'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { useRouter, useSearchParams } from 'next/navigation'
import mammoth from 'mammoth'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Pin,
  Printer,
  RotateCcw,
  Save,
} from 'lucide-react'
import { useDoc, useSaveDocFile, useToggleDocPin, useUpdateDoc } from '@/hooks/use-docs'
import { docsApi } from '@/lib/api/docs'
import { getApiErrorMessage } from '@/lib/api/error'
import {
  clearDocxDraft,
  clearXlsxDraft,
  DEFAULT_PAGE_SETUP,
  getDocxDraft,
  getPageSetupPref,
  getXlsxDraft,
  resolveDraftAlignment,
  saveDocxDraft,
  savePageSetupPref,
  saveXlsxDraft,
  type DocPageSetup,
  type DraftAlignmentStatus,
} from '@/lib/doc-drafts'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { ErrorState } from '@/components/shared/error-state'
import { DocxViewer } from '@/components/docs/docx-viewer'
import { XlsxEditor } from '@/components/docs/xlsx-editor'
import { extractDocxHeaderFooter, type DocHeaderFooterData } from '@/lib/docx-header-footer'
import { cn } from '@/lib/utils'

const DocxWorkspaceEditor = dynamic(
  () => import('@/components/docs/docx-workspace-editor').then((m) => m.DocxWorkspaceEditor),
  { ssr: false },
)

function resolveReturnUrl(raw: string | null, projectId: string | null, profileId: string | null): string {
  if (raw && raw.startsWith('/') && !raw.startsWith('//')) return raw
  if (projectId) return `/projects/${projectId}/docs`
  if (profileId) return '/docs/personal'
  return '/docs'
}

export function DocWorkspaceShell({ id, editable = true }: { id: string; editable?: boolean }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { data: doc, isLoading, isError, error, refetch } = useDoc(id)
  const updateDoc = useUpdateDoc(id)
  const saveFile = useSaveDocFile(id)
  const togglePin = useToggleDocPin()

  const [title, setTitle] = useState('')
  const [pageSetup, setPageSetup] = useState<DocPageSetup>(DEFAULT_PAGE_SETUP)
  const [isDirty, setIsDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null)

  // Hydration state
  const [ready, setReady] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [fileBuffer, setFileBuffer] = useState<ArrayBuffer | null>(null)
  const [initialDocxContent, setInitialDocxContent] = useState<Record<string, unknown>[] | null>(null)
  const [initialDocxHtml, setInitialDocxHtml] = useState<string | null>(null)
  const [initialHeaderFooter, setInitialHeaderFooter] = useState<DocHeaderFooterData | null>(null)
  const [initialXlsxSnapshot, setInitialXlsxSnapshot] = useState<Record<string, unknown> | null>(null)
  const [hydrationSeq, setHydrationSeq] = useState(0)

  // Draft conflict / recovery banner
  const [draftState, setDraftState] = useState<DraftAlignmentStatus>('none')
  const [draftUpdatedAt, setDraftUpdatedAt] = useState<string | null>(null)
  const [conflictBaseVersion, setConflictBaseVersion] = useState<number | null>(null)

  const latestBlocksRef = useRef<Record<string, unknown>[] | null>(null)
  const latestSnapshotRef = useRef<Record<string, unknown> | null>(null)
  const hydratedDocIdRef = useRef<string>('')
  const titleRef = useRef('')
  const isDirtyRef = useRef(false)
  titleRef.current = title
  isDirtyRef.current = isDirty

  const persistLocalDocx = useCallback(
    (nextTitle: string, nextBlocks: Record<string, unknown>[] | null, nextSetup: DocPageSetup) => {
      if (!doc || doc.type !== 'docx') return
      const now = new Date().toISOString()
      saveDocxDraft({
        docId: doc.id,
        type: 'docx',
        baseVersion: doc.version,
        title: nextTitle,
        content: nextBlocks ?? [],
        pageSetup: nextSetup,
        updatedAt: now,
      })
      setDraftUpdatedAt(now)
    },
    [doc],
  )

  const persistLocalXlsx = useCallback(
    async (nextTitle: string, snapshot: Record<string, unknown> | null) => {
      if (!doc || doc.type !== 'xlsx' || !snapshot) return
      const now = new Date().toISOString()
      await saveXlsxDraft({
        docId: doc.id,
        type: 'xlsx',
        baseVersion: doc.version,
        title: nextTitle,
        snapshot,
        updatedAt: now,
      })
      setDraftUpdatedAt(now)
    },
    [doc],
  )

  // Initial load per doc ID
  useEffect(() => {
    if (!doc || hydratedDocIdRef.current === doc.id) return
    hydratedDocIdRef.current = doc.id
    let cancelled = false

    const init = async () => {
      setReady(false)
      setLoadError(null)
      setSaveError(null)
      setPageSetup(getPageSetupPref(doc.id))

      if (doc.type === 'docx') {
        const local = getDocxDraft(doc.id)
        const alignment = resolveDraftAlignment(local, doc.version)
        setDraftState(alignment)

        if (alignment === 'aligned' && local) {
          setTitle(local.title)
          setPageSetup(local.pageSetup ?? getPageSetupPref(doc.id))
          setInitialDocxContent(local.content)
          setInitialHeaderFooter(null)
          latestBlocksRef.current = local.content
          setInitialDocxHtml(null)
          setDraftUpdatedAt(local.updatedAt)
          setIsDirty(true)
          setHydrationSeq((s) => s + 1)
          setReady(true)
          return
        }

        if (alignment === 'conflict' && local) {
          setConflictBaseVersion(local.baseVersion)
          setDraftUpdatedAt(local.updatedAt)
        }

        setTitle(doc.title)
        setIsDirty(false)

        if (doc.content && doc.content.length) {
          setInitialDocxContent(doc.content)
          setInitialHeaderFooter(null)
          latestBlocksRef.current = doc.content
          setInitialDocxHtml(null)
          setHydrationSeq((s) => s + 1)
          setReady(true)
          return
        }

        try {
          const res = await docsApi.download(doc.id)
          if (cancelled) return
          const buf = await res.data.arrayBuffer()
          if (cancelled) return
          setFileBuffer(buf)
          if (editable) {
            const converted = await mammoth.convertToHtml({ arrayBuffer: buf })
            const hf = extractDocxHeaderFooter(buf)
            if (!cancelled) {
              setInitialDocxContent(null)
              setInitialHeaderFooter(hf.headerText || hf.footerText ? hf : null)
              setInitialDocxHtml(converted.value || '')
            }
          }
          if (!cancelled) {
            setHydrationSeq((s) => s + 1)
            setReady(true)
          }
        } catch {
          if (!cancelled) {
            setLoadError('Gagal memuat file dokumen dari server.')
            setReady(true)
          }
        }
      } else {
        // XLSX
        const local = await getXlsxDraft(doc.id)
        if (cancelled) return
        const alignment = resolveDraftAlignment(local, doc.version)
        setDraftState(alignment)

        if (alignment === 'aligned' && local) {
          setTitle(local.title)
          setInitialXlsxSnapshot(local.snapshot)
          latestSnapshotRef.current = local.snapshot
          setDraftUpdatedAt(local.updatedAt)
          setIsDirty(true)
          setHydrationSeq((s) => s + 1)
          setReady(true)
          return
        }

        if (alignment === 'conflict' && local) {
          setConflictBaseVersion(local.baseVersion)
          setDraftUpdatedAt(local.updatedAt)
        }

        setTitle(doc.title)
        setIsDirty(false)
        setInitialXlsxSnapshot(null)

        try {
          const res = await docsApi.download(doc.id)
          if (cancelled) return
          const buf = await res.data.arrayBuffer()
          if (cancelled) return
          setFileBuffer(buf)
          setHydrationSeq((s) => s + 1)
          setReady(true)
        } catch {
          if (!cancelled) {
            setLoadError('Gagal memuat workbook Excel dari server.')
            setReady(true)
          }
        }
      }
    }

    void init()
    return () => {
      cancelled = true
    }
  }, [doc, editable])

  // Browser tab close guard while dirty
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!isDirtyRef.current) return
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [])

  const handleManualSave = useCallback(async () => {
    if (!doc || !editable || saving) return
    setSaving(true)
    setSaveError(null)
    try {
      const cleanTitle = titleRef.current.trim() || 'Untitled document'
      if (doc.type === 'docx') {
        const blocks = latestBlocksRef.current ?? doc.content ?? []
        await updateDoc.mutateAsync({ title: cleanTitle, content: blocks })
        clearDocxDraft(doc.id)
      } else {
        const { saveCurrentWorkbook } = await import('@/components/docs/xlsx-univer')
        const file = await saveCurrentWorkbook()
        await saveFile.mutateAsync(file)
        if (cleanTitle !== doc.title) {
          await updateDoc.mutateAsync({ title: cleanTitle })
        }
        await clearXlsxDraft(doc.id)
      }
      setIsDirty(false)
      setDraftState('none')
      setDraftUpdatedAt(null)
      setConflictBaseVersion(null)
      setLastSavedAt(new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }))
    } catch (e) {
      setSaveError(getApiErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }, [doc, editable, saving, updateDoc, saveFile])

  // Global Ctrl+S / Cmd+S shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault()
        void handleManualSave()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleManualSave])

  const handleDiscardDraft = async () => {
    if (!doc) return
    if (doc.type === 'docx') {
      clearDocxDraft(doc.id)
      setTitle(doc.title)
      setInitialDocxContent(doc.content)
      latestBlocksRef.current = doc.content
      if (!doc.content?.length && fileBuffer) {
        const converted = await mammoth.convertToHtml({ arrayBuffer: fileBuffer })
        setInitialDocxHtml(converted.value || '')
      } else {
        setInitialDocxHtml(null)
      }
    } else {
      await clearXlsxDraft(doc.id)
      setTitle(doc.title)
      setInitialXlsxSnapshot(null)
      latestSnapshotRef.current = null
      const res = await docsApi.download(doc.id)
      setFileBuffer(await res.data.arrayBuffer())
    }
    setIsDirty(false)
    setDraftState('none')
    setDraftUpdatedAt(null)
    setConflictBaseVersion(null)
    setHydrationSeq((s) => s + 1)
  }

  const handleRestoreConflictDraft = async () => {
    if (!doc) return
    if (doc.type === 'docx') {
      const local = getDocxDraft(doc.id)
      if (!local) return
      setTitle(local.title)
      setPageSetup(local.pageSetup)
      setInitialDocxContent(local.content)
      latestBlocksRef.current = local.content
      setDraftState('aligned')
      setIsDirty(true)
      setHydrationSeq((s) => s + 1)
    } else {
      const local = await getXlsxDraft(doc.id)
      if (!local) return
      setTitle(local.title)
      setInitialXlsxSnapshot(local.snapshot)
      latestSnapshotRef.current = local.snapshot
      setDraftState('aligned')
      setIsDirty(true)
      setHydrationSeq((s) => s + 1)
    }
  }

  const handleDownload = async () => {
    if (!doc) return
    const res = await docsApi.download(doc.id)
    const url = URL.createObjectURL(res.data)
    const a = document.createElement('a')
    a.href = url
    a.download = doc.fileName ?? `${title || doc.title}.${doc.type}`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (isLoading || !doc) {
    return (
      <div className="flex h-full items-center justify-center">
        <Spinner size="lg" />
      </div>
    )
  }

  if (isError) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <ErrorState error={error} onRetry={() => void refetch()} title="Dokumen tidak dapat dibuka" />
      </div>
    )
  }

  const returnUrl = resolveReturnUrl(searchParams.get('returnTo'), doc.projectId, doc.profileId)

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-background">
      {/* ─── Native Full-Screen Top Document Bar ───────────────────────────── */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-card px-3 py-2 print:hidden">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            title="Kembali ke daftar dokumen"
            aria-label="Kembali ke daftar dokumen"
            onClick={() => router.push(returnUrl)}
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>

          <span
            className={cn(
              'flex h-8 w-8 shrink-0 items-center justify-center rounded-md',
              doc.type === 'xlsx' ? 'bg-emerald-500/15 text-emerald-600' : 'bg-sky-500/15 text-sky-600',
            )}
          >
            {doc.type === 'xlsx' ? <FileSpreadsheet className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
          </span>

          <div className="min-w-0 flex-1 max-w-md">
            <input
              type="text"
              value={title}
              disabled={!editable}
              placeholder="Document title"
              aria-label="Document title"
              onChange={(e) => {
                const next = e.target.value
                setTitle(next)
                setIsDirty(true)
                if (doc.type === 'docx') {
                  persistLocalDocx(next, latestBlocksRef.current, pageSetup)
                } else {
                  void persistLocalXlsx(next, latestSnapshotRef.current)
                }
              }}
              className="w-full truncate rounded border border-transparent bg-transparent px-1.5 py-0.5 text-sm font-semibold hover:border-border focus:border-primary focus:bg-background focus:outline-none"
            />
            <div className="flex items-center gap-2 px-1.5 text-[11px] text-muted-foreground">
              <span className="uppercase">{doc.type} · v{doc.version}</span>
              {saving ? (
                <span className="text-primary">Menyimpan ke server…</span>
              ) : isDirty ? (
                <span className="font-medium text-amber-600 dark:text-amber-400">
                  ● Draft lokal tersimpan di browser · Belum di-upload
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-3 w-3" />
                  {lastSavedAt ? `Tersimpan ke server (${lastSavedAt})` : 'Sinkron dengan server'}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            title={doc.isPinned ? 'Unpin' : 'Pin'}
            onClick={() => togglePin.mutate({ id: doc.id, pinned: !doc.isPinned })}
          >
            <Pin className={cn('h-4 w-4', doc.isPinned && 'fill-primary text-primary')} />
          </Button>
          {doc.type === 'docx' && (
            <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="mr-1.5 h-3.5 w-3.5" /> Print / PDF
            </Button>
          )}
          <Button type="button" variant="outline" size="sm" onClick={handleDownload}>
            <Download className="mr-1.5 h-3.5 w-3.5" /> Download
          </Button>
          {editable && (
            <Button
              type="button"
              size="sm"
              aria-label="Simpan dokumen"
              disabled={saving}
              onClick={() => void handleManualSave()}
              variant={isDirty ? 'default' : 'secondary'}
            >
              <Save className="mr-1.5 h-3.5 w-3.5" />
              {saving ? 'Menyimpan…' : isDirty ? 'Simpan (Ctrl+S)' : 'Tersimpan'}
            </Button>
          )}
        </div>
      </header>

      {/* ─── Local Draft / Conflict / Error Banners ────────────────────────── */}
      {saveError && (
        <div className="flex items-center justify-between border-b bg-destructive/10 px-4 py-1.5 text-xs text-destructive print:hidden">
          <span>Gagal menyimpan ke server: {saveError}</span>
          <Button type="button" size="sm" variant="outline" className="h-6 text-xs" onClick={() => void handleManualSave()}>
            Coba Lagi
          </Button>
        </div>
      )}

      {draftState === 'aligned' && isDirty && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-amber-50 px-4 py-1.5 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200 print:hidden">
          <span>
            Draft lokal belum disimpan ke server{draftUpdatedAt ? ` (${new Date(draftUpdatedAt).toLocaleTimeString('id-ID')})` : ''}. Tekan <strong>Simpan (Ctrl+S)</strong> untuk mengunggah ke API.
          </span>
          <button
            type="button"
            onClick={() => void handleDiscardDraft()}
            className="inline-flex items-center gap-1 rounded border border-amber-400/50 bg-background px-2 py-0.5 font-medium hover:bg-accent"
          >
            <RotateCcw className="h-3 w-3" /> Buang Draft Lokal
          </button>
        </div>
      )}

      {draftState === 'conflict' && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-destructive/10 px-4 py-2 text-xs text-destructive print:hidden">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            Konflik versi: Dokumen di server sudah di versi v{doc.version}, sedangkan draft lokal Anda berasal dari v{conflictBaseVersion}.
          </span>
          <div className="flex items-center gap-2">
            <Button type="button" size="sm" variant="outline" className="h-7 text-xs" onClick={() => void handleRestoreConflictDraft()}>
              Pulihkan Draft Lokal
            </Button>
            <Button type="button" size="sm" variant="destructive" className="h-7 text-xs" onClick={() => void handleDiscardDraft()}>
              Pakai Versi Server
            </Button>
          </div>
        </div>
      )}

      {/* ─── Editor Canvas Body ────────────────────────────────────────────── */}
      {!ready ? (
        <div className="flex flex-1 items-center justify-center">
          <Spinner size="lg" />
        </div>
      ) : loadError ? (
        <div className="flex flex-1 items-center justify-center p-6">
          <p className="text-sm text-destructive">{loadError}</p>
        </div>
      ) : doc.type === 'docx' ? (
        editable ? (
          <DocxWorkspaceEditor
            hydrationKey={`${doc.id}-${hydrationSeq}`}
            initialContent={initialDocxContent}
            initialHtml={initialDocxHtml}
            initialHeaderFooter={initialHeaderFooter}
            editable={editable}
            pageSetup={pageSetup}
            onPageSetupChange={(next) => {
              setPageSetup(next)
              savePageSetupPref(doc.id, next)
              if (isDirtyRef.current) persistLocalDocx(titleRef.current, latestBlocksRef.current, next)
            }}
            onContentChange={(blocks) => {
              latestBlocksRef.current = blocks
              setIsDirty(true)
              persistLocalDocx(titleRef.current, blocks, pageSetup)
            }}
            onManualSave={() => void handleManualSave()}
            onDownloadDocx={() => void handleDownload()}
            saving={saving}
            isDirty={isDirty}
            draftInfoText={
              draftUpdatedAt
                ? `Draft browser diperbarui ${new Date(draftUpdatedAt).toLocaleTimeString('id-ID')}`
                : 'Edit tersimpan lokal otomatis hingga Anda menekan Ctrl+S'
            }
          />
        ) : fileBuffer ? (
          <div className="flex-1 overflow-auto p-6">
            <DocxViewer buffer={fileBuffer} />
          </div>
        ) : null
      ) : (
        <XlsxEditor
          loadKey={`${doc.id}-${hydrationSeq}`}
          buffer={fileBuffer}
          initialSnapshot={initialXlsxSnapshot}
          editable={editable}
          onSnapshotDirty={(snapshot) => {
            latestSnapshotRef.current = snapshot
            setIsDirty(true)
            void persistLocalXlsx(titleRef.current, snapshot)
          }}
        />
      )}
    </div>
  )
}
