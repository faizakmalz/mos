'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useEditor, EditorContent, type Editor } from '@tiptap/react'
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  CheckSquare,
  Code2,
  Download,
  Eraser,
  Highlighter,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  PaintBucket,
  Palette,
  PanelLeft,
  PenTool,
  Printer,
  Quote,
  Redo2,
  Ruler,
  Save,
  Search,
  SeparatorHorizontal,
  Settings2,
  Sparkles,
  Strikethrough,
  Subscript as SubIcon,
  Superscript as SupIcon,
  Table as TableIcon,
  Trash2,
  Underline as UnderlineIcon,
  Undo2,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import type { DocPageSetup } from '@/lib/doc-drafts'
import type { DocHeaderFooterData } from '@/lib/docx-header-footer'
import { buildDocExtensions, type PaginationConfig } from './tiptap-extensions'
import { DocxFindReplace } from './docx-find-replace'
import { DocxPageSetupDialog } from './docx-page-setup-dialog'

interface OutlineHeading {
  id: string
  level: number
  text: string
  pos: number
}

interface DocxWorkspaceEditorProps {
  /** Changes only when opening a new doc or explicitly restoring/discarding a draft. */
  hydrationKey: string
  initialContent: Record<string, unknown>[] | null
  initialHtml?: string | null
  initialHeaderFooter?: DocHeaderFooterData | null
  editable?: boolean
  pageSetup: DocPageSetup
  onPageSetupChange: (next: DocPageSetup) => void
  onContentChange: (blocks: Record<string, unknown>[]) => void
  onManualSave?: () => void
  onDownloadDocx?: () => void
  onPrint?: () => void
  saving?: boolean
  isDirty?: boolean
  draftInfoText?: string | null
}

const FONT_FAMILIES = [
  { label: 'Inter (Default)', value: '' },
  { label: 'Arial', value: 'Arial, sans-serif' },
  { label: 'Times New Roman', value: '"Times New Roman", serif' },
  { label: 'Georgia', value: 'Georgia, serif' },
  { label: 'Verdana', value: 'Verdana, sans-serif' },
  { label: 'Courier New', value: '"Courier New", monospace' },
]

const TEXT_COLORS = [
  { label: 'Hitam', value: '#1E293B' },
  { label: 'Abu Gelap', value: '#64748B' },
  { label: 'Merah', value: '#DC2626' },
  { label: 'Oranye', value: '#D97706' },
  { label: 'Hijau', value: '#16A34A' },
  { label: 'Biru', value: '#2563EB' },
  { label: 'Indigo', value: '#4F46E5' },
  { label: 'Ungu', value: '#7C3AED' },
]

const HIGHLIGHT_COLORS = [
  { label: 'Tanpa Highlight', value: '' },
  { label: 'Kuning', value: '#FEF08A' },
  { label: 'Hijau', value: '#BBF7D0' },
  { label: 'Biru', value: '#BFDBFE' },
  { label: 'Merah Muda', value: '#FBCFE8' },
  { label: 'Abu Muda', value: '#E5E7EB' },
]

const CELL_COLORS = [
  { label: 'Bening', value: '' },
  { label: 'Header Abu', value: '#F1F5F9' },
  { label: 'Biru Lembut', value: '#EFF6FF' },
  { label: 'Hijau Lembut', value: '#ECFDF5' },
  { label: 'Kuning Lembut', value: '#FEFCE8' },
  { label: 'Merah Lembut', value: '#FEF2F2' },
]

const LINE_HEIGHTS = ['1.0', '1.15', '1.5', '1.75', '2.0']
const ZOOMS = [75, 90, 100, 115, 125, 150]

function extractOutline(editor: Editor): OutlineHeading[] {
  const items: OutlineHeading[] = []
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name === 'heading') {
      const text = node.textContent.trim()
      if (text) {
        items.push({
          id: `${pos}-${text.slice(0, 16)}`,
          level: Number(node.attrs.level ?? 1),
          text,
          pos,
        })
      }
    }
  })
  return items
}

function getCurrentFontSizeNum(editor: Editor): number {
  const raw = editor.getAttributes('textStyle')?.fontSize as string | undefined
  if (!raw) return 15
  const n = parseInt(raw, 10)
  return Number.isFinite(n) && n >= 8 && n <= 72 ? n : 15
}

export function DocxWorkspaceEditor({
  hydrationKey,
  initialContent,
  initialHtml,
  initialHeaderFooter,
  editable = true,
  pageSetup,
  onPageSetupChange,
  onContentChange,
  onManualSave,
  onDownloadDocx,
  onPrint,
  saving = false,
  isDirty = false,
  draftInfoText,
}: DocxWorkspaceEditorProps) {
  const isHydratingRef = useRef(false)
  const lastAppliedKeyRef = useRef<string>('')
  const imageInputRef = useRef<HTMLInputElement>(null)
  const toolbarMenuRef = useRef<HTMLDivElement>(null)
  const paperContainerRef = useRef<HTMLDivElement>(null)

  const [showOutline, setShowOutline] = useState(true)
  const [showRuler, setShowRuler] = useState(true)
  const [editingHeaderFooter, setEditingHeaderFooter] = useState(false)
  const [showFindReplace, setShowFindReplace] = useState(false)
  const [showPageSetup, setShowPageSetup] = useState(false)
  const [openMenu, setOpenMenu] = useState<string | null>(null)
  const [openPalette, setOpenPalette] = useState<'text' | 'highlight' | 'table' | 'cell' | 'link' | null>(null)
  const [tableHover, setTableHover] = useState<{ r: number; c: number }>({ r: 3, c: 3 })
  const [linkUrl, setLinkUrl] = useState('')
  const [outline, setOutline] = useState<OutlineHeading[]>([])
  const [pageCount, setPageCount] = useState(1)
  const [, setSelectionTick] = useState(0)

  const PAGE_GAP_PX = 24
  const pageHeightPx = pageSetup.paperSize === 'letter' ? 1056 : 1123
  const paperWidthPx = pageSetup.pageless ? 1040 : pageSetup.paperSize === 'letter' ? 816 : 794
  const paddingX = pageSetup.margins === 'narrow' ? 48 : pageSetup.margins === 'wide' ? 128 : 88
  const paddingY = pageSetup.margins === 'narrow' ? 48 : pageSetup.margins === 'wide' ? 96 : 72

  const paginationCfgRef = useRef<PaginationConfig>({
    enabled: !pageSetup.pageless,
    pageHeight: pageHeightPx,
    pageGap: PAGE_GAP_PX,
    marginY: paddingY,
    onPageCountChange: setPageCount,
  })
  paginationCfgRef.current = {
    enabled: !pageSetup.pageless,
    pageHeight: pageHeightPx,
    pageGap: PAGE_GAP_PX,
    marginY: paddingY,
    onPageCountChange: setPageCount,
  }

  const extensions = useMemo(
    () => buildDocExtensions(undefined, () => paginationCfgRef.current),
    [],
  )

  const editor = useEditor({
    extensions,
    immediatelyRender: false,
    editable,
    content:
      initialContent && initialContent.length
        ? ({ type: 'doc', content: initialContent } as Record<string, unknown>)
        : initialHtml || undefined,
    editorProps: {
      handlePaste: (_view, event) => {
        const files = Array.from(event.clipboardData?.files ?? []).filter((f) => f.type.startsWith('image/'))
        if (!files.length) return false
        event.preventDefault()
        for (const file of files) {
          const reader = new FileReader()
          reader.onload = () => {
            if (typeof reader.result === 'string') {
              editor?.chain().focus().setImage({ src: reader.result }).run()
            }
          }
          reader.readAsDataURL(file)
        }
        return true
      },
      handleDrop: (_view, event) => {
        const files = Array.from(event.dataTransfer?.files ?? []).filter((f) => f.type.startsWith('image/'))
        if (!files.length) return false
        event.preventDefault()
        for (const file of files) {
          const reader = new FileReader()
          reader.onload = () => {
            if (typeof reader.result === 'string') {
              editor?.chain().focus().setImage({ src: reader.result }).run()
            }
          }
          reader.readAsDataURL(file)
        }
        return true
      },
    },
    onUpdate: ({ editor: ed }) => {
      if (isHydratingRef.current) return
      setOutline(extractOutline(ed))
      onContentChange((ed.getJSON().content ?? []) as Record<string, unknown>[])
    },
    onSelectionUpdate: () => {
      setSelectionTick((t) => (t + 1) % 10000)
    },
    onCreate: ({ editor: ed }) => {
      lastAppliedKeyRef.current = hydrationKey
      if (initialHeaderFooter && (initialHeaderFooter.headerText || initialHeaderFooter.footerText)) {
        const hasHf = ed.state.doc.firstChild?.type.name === 'docHeaderFooter'
        const schemaNode = !hasHf ? ed.state.schema.nodes.docHeaderFooter?.create(initialHeaderFooter) : null
        if (schemaNode) {
          isHydratingRef.current = true
          try {
            ed.view.dispatch(ed.state.tr.insert(0, schemaNode).setMeta('addToHistory', false))
          } finally {
            isHydratingRef.current = false
          }
        }
      }
      setOutline(extractOutline(ed))
    },
  })

  // Hydrate ONLY when switching document or restoring/discarding a draft
  useEffect(() => {
    if (!editor) return
    if (lastAppliedKeyRef.current === hydrationKey) return
    lastAppliedKeyRef.current = hydrationKey
    isHydratingRef.current = true
    try {
      const nextContent =
        initialContent && initialContent.length
          ? ({ type: 'doc', content: initialContent } as Record<string, unknown>)
          : initialHtml || ''
      editor.commands.setContent(nextContent, { emitUpdate: false })
      if (initialHeaderFooter && (initialHeaderFooter.headerText || initialHeaderFooter.footerText)) {
        const hasHf = editor.state.doc.firstChild?.type.name === 'docHeaderFooter'
        const schemaNode = !hasHf ? editor.state.schema.nodes.docHeaderFooter?.create(initialHeaderFooter) : null
        if (schemaNode) {
          editor.view.dispatch(editor.state.tr.insert(0, schemaNode).setMeta('addToHistory', false))
        }
      }
      setOutline(extractOutline(editor))
    } finally {
      isHydratingRef.current = false
    }
  }, [editor, hydrationKey, initialContent, initialHtml, initialHeaderFooter])

  useEffect(() => {
    if (!editor) return
    editor.setEditable(editable)
  }, [editor, editable])

  // Trigger re-pagination whenever page setup (size, margins, pageless) changes
  useEffect(() => {
    if (!editor) return
    editor.view.dispatch(editor.state.tr)
  }, [editor, pageSetup.pageless, pageSetup.paperSize, pageSetup.margins])

  // Close menus on outside click
  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (toolbarMenuRef.current && !toolbarMenuRef.current.contains(e.target as Node)) {
        setOpenMenu(null)
        setOpenPalette(null)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  // Keyboard shortcuts: Ctrl+F / Ctrl+H / Ctrl+K
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'f' || e.key.toLowerCase() === 'h')) {
        e.preventDefault()
        setShowFindReplace(true)
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && editor?.isEditable) {
        e.preventDefault()
        const prev = (editor.getAttributes('link')?.href as string) ?? ''
        setLinkUrl(prev)
        setOpenPalette((p) => (p === 'link' ? null : 'link'))
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [editor])

  const triggerPrint = useCallback(() => {
    if (onPrint) onPrint()
    else window.print()
  }, [onPrint])

  const handleImageFile = (file: File) => {
    if (!editor) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        editor.chain().focus().setImage({ src: reader.result }).run()
      }
    }
    reader.readAsDataURL(file)
  }

  const applyLink = () => {
    if (!editor) return
    const trimmed = linkUrl.trim()
    if (!trimmed) {
      editor.chain().focus().unsetLink().run()
    } else {
      const normalized = /^https?:\/\//i.test(trimmed) || trimmed.startsWith('mailto:') ? trimmed : `https://${trimmed}`
    editor.chain().focus().extendMarkRange('link').setLink({ href: normalized }).run()
    }
    setOpenPalette(null)
  }

  const hfAttrs = useMemo(() => {
    const firstNode = initialContent?.find((n) => n.type === 'docHeaderFooter') as
      | { attrs?: { headerText?: string; footerText?: string; showPageNumbers?: boolean } }
      | undefined
    return {
      headerText: firstNode?.attrs?.headerText ?? initialHeaderFooter?.headerText ?? '',
      footerText: firstNode?.attrs?.footerText ?? initialHeaderFooter?.footerText ?? '',
      showPageNumbers: firstNode?.attrs?.showPageNumbers ?? initialHeaderFooter?.showPageNumbers ?? true,
    }
  }, [initialContent, initialHeaderFooter])

  const [headerText, setHeaderText] = useState(hfAttrs.headerText)
  const [footerText, setFooterText] = useState(hfAttrs.footerText)
  const [showPageNumbers, setShowPageNumbers] = useState(hfAttrs.showPageNumbers)

  useEffect(() => {
    setHeaderText(hfAttrs.headerText)
    setFooterText(hfAttrs.footerText)
    setShowPageNumbers(hfAttrs.showPageNumbers)
  }, [hfAttrs.headerText, hfAttrs.footerText, hfAttrs.showPageNumbers, hydrationKey])

  const updateHeaderFooterNode = useCallback(
    (next: { headerText: string; footerText: string; showPageNumbers: boolean }) => {
      if (!editor) return
      let existingPos: number | null = null
      editor.state.doc.descendants((node, pos) => {
        if (node.type.name === 'docHeaderFooter') {
          existingPos = pos
          return false
        }
        return true
      })

      if (existingPos !== null) {
        const tr = editor.state.tr.setNodeMarkup(existingPos, undefined, next)
        editor.view.dispatch(tr)
      } else {
        const schemaNode = editor.state.schema.nodes.docHeaderFooter?.create(next)
        if (schemaNode) {
          const tr = editor.state.tr.insert(0, schemaNode)
          editor.view.dispatch(tr)
        }
      }
    },
    [editor],
  )

  useEffect(() => {
    const paperEl = paperContainerRef.current
    if (!paperEl || !editor) return

    const onPaperMouseDown = (e: MouseEvent) => {
      if (!editor.isEditable) return
      const target = e.target as HTMLElement | null
      if (!target || target.closest('input, button, a, select, textarea')) return

      const proseEl = paperEl.querySelector('.ProseMirror') as HTMLElement | null
      const lastChild = proseEl?.lastElementChild as HTMLElement | null
      const lastBottom = lastChild?.getBoundingClientRect().bottom ?? 0

      if (e.detail === 2 && lastBottom > 0 && e.clientY > lastBottom + 28) {
        e.preventDefault()
        const linePx = 26 * (pageSetup.zoom / 100)
        const count = Math.max(1, Math.min(25, Math.floor((e.clientY - lastBottom) / Math.max(16, linePx))))
        const emptyParagraphs = Array.from({ length: count }, () => ({ type: 'paragraph' }))
        editor.chain().focus('end').insertContentAt(editor.state.doc.content.size, emptyParagraphs).focus('end').run()
        return
      }

      if (!target.closest('.ProseMirror')) {
        const coords = editor.view.posAtCoords({ left: e.clientX, top: e.clientY })
        window.requestAnimationFrame(() => {
          editor.chain().focus(coords ? coords.pos : 'end').run()
        })
      }
    }

    paperEl.addEventListener('mousedown', onPaperMouseDown)
    return () => paperEl.removeEventListener('mousedown', onPaperMouseDown)
  }, [editor, pageSetup.zoom])

  if (!editor) {
    return <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">Memuat editor dokumen…</div>
  }

  const words = editor.storage.characterCount?.words() ?? 0
  const chars = editor.storage.characterCount?.characters() ?? 0
  const fontSize = getCurrentFontSizeNum(editor)
  const currentFont = (editor.getAttributes('textStyle')?.fontFamily as string | undefined) ?? ''

  const headingLevelValue = editor.isActive('heading', { level: 1 })
    ? '1'
    : editor.isActive('heading', { level: 2 })
      ? '2'
      : editor.isActive('heading', { level: 3 })
        ? '3'
        : editor.isActive('heading', { level: 4 })
          ? '4'
          : '0'

  const totalPaperHeightPx = pageSetup.pageless
    ? 820
    : pageCount * pageHeightPx + Math.max(0, pageCount - 1) * PAGE_GAP_PX

  return (
    <div ref={toolbarMenuRef} className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {/* ─── Google Docs Menu Bar ─────────────────────────────────────────── */}
      {editable && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-card px-3 py-1 text-xs print:hidden">
          <div className="flex items-center gap-0.5">
            {[
              {
                id: 'file',
                label: 'File',
                items: [
                  { label: 'Simpan ke Server (Ctrl+S)', action: () => onManualSave?.() },
                  { label: 'Download .DOCX', action: () => onDownloadDocx?.() },
                  { label: 'Cetak / Simpan PDF (Ctrl+P)', action: triggerPrint },
                  { label: 'Pengaturan Halaman (Page Setup)', action: () => setShowPageSetup(true) },
                ],
              },
              {
                id: 'edit',
                label: 'Edit',
                items: [
                  { label: 'Undo (Ctrl+Z)', action: () => editor.chain().focus().undo().run() },
                  { label: 'Redo (Ctrl+Y)', action: () => editor.chain().focus().redo().run() },
                  { label: 'Cari & Ganti (Ctrl+F)', action: () => setShowFindReplace(true) },
                  { label: 'Pilih Semua (Ctrl+A)', action: () => editor.chain().focus().selectAll().run() },
                ],
              },
              {
                id: 'view',
                label: 'View',
                items: [
                  { label: `${showOutline ? '✓ ' : ''}Document Outline`, action: () => setShowOutline((v) => !v) },
                  { label: `${showRuler ? '✓ ' : ''}Tampilkan Penggaris (Ruler)`, action: () => setShowRuler((v) => !v) },
                  { label: `${editingHeaderFooter ? '✓ ' : ''}Edit Header & Footer`, action: () => setEditingHeaderFooter((v) => !v) },
                  {
                    label: `${pageSetup.pageless ? '✓ ' : ''}Mode Pageless`,
                    action: () => onPageSetupChange({ ...pageSetup, pageless: !pageSetup.pageless }),
                  },
                ],
              },
              {
                id: 'insert',
                label: 'Insert',
                items: [
                  { label: 'Tabel 3×3', action: () => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() },
                  { label: 'Gambar dari Perangkat…', action: () => imageInputRef.current?.click() },
                  { label: 'Tautan / Link (Ctrl+K)', action: () => setOpenPalette('link') },
                  { label: 'Kotak Catatan (Callout)', action: () => editor.chain().focus().insertContent({ type: 'callout', attrs: { variant: 'info' }, content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Catatan penting perusahaan.' }] }] }).run() },
                  { label: 'Blok Tanda Tangan (2 Pihak)', action: () => editor.chain().focus().insertContent({ type: 'signatureBlock' }).run() },
                  { label: 'Garis Pemisah', action: () => editor.chain().focus().setHorizontalRule().run() },
                  { label: 'Page Break (Ctrl+Enter)', action: () => editor.chain().focus().insertContent([{ type: 'pageBreak' }, { type: 'paragraph' }]).run() },
                ],
              },
              {
                id: 'format',
                label: 'Format',
                items: [
                  { label: 'Tebal (Ctrl+B)', action: () => editor.chain().focus().toggleBold().run() },
                  { label: 'Miring (Ctrl+I)', action: () => editor.chain().focus().toggleItalic().run() },
                  { label: 'Garis Bawah (Ctrl+U)', action: () => editor.chain().focus().toggleUnderline().run() },
                  { label: 'Coret (Strikethrough)', action: () => editor.chain().focus().toggleStrike().run() },
                  { label: 'Hapus Pemformatan', action: () => editor.chain().focus().unsetAllMarks().clearNodes().run() },
                ],
              },
              {
                id: 'tools',
                label: 'Tools',
                items: [
                  { label: `Jumlah Kata: ${words} kata (${chars} karakter)`, action: () => {} },
                  { label: 'Cari & Ganti (Ctrl+H)', action: () => setShowFindReplace(true) },
                ],
              },
            ].map((menu) => (
              <div key={menu.id} className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu((m) => (m === menu.id ? null : menu.id))}
                  className={cn(
                    'rounded px-2 py-1 font-medium transition-colors',
                    openMenu === menu.id ? 'bg-accent text-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                  )}
                >
                  {menu.label}
                </button>
                {openMenu === menu.id && (
                  <div className="absolute left-0 top-full z-50 mt-1 w-60 rounded-md border bg-popover p-1 shadow-lg">
                    {menu.items.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => {
                          setOpenMenu(null)
                          item.action()
                        }}
                        className="flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left text-xs text-popover-foreground hover:bg-accent"
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {draftInfoText && (
            <span className="text-[11px] text-muted-foreground">{draftInfoText}</span>
          )}
        </div>
      )}

      {/* ─── Ribbon Formatting Toolbar ─────────────────────────────────────── */}
      {editable && (
        <div className="flex flex-wrap items-center gap-1 border-b bg-card/95 px-3 py-1.5 print:hidden">
          <ToolbarBtn title="Undo (Ctrl+Z)" onClick={() => editor.chain().focus().undo().run()} disabled={!editor.can().undo()}>
            <Undo2 className="h-3.5 w-3.5" />
          </ToolbarBtn>
          <ToolbarBtn title="Redo (Ctrl+Y)" onClick={() => editor.chain().focus().redo().run()} disabled={!editor.can().redo()}>
            <Redo2 className="h-3.5 w-3.5" />
          </ToolbarBtn>
          <ToolbarBtn title="Cetak / PDF" onClick={triggerPrint}>
            <Printer className="h-3.5 w-3.5" />
          </ToolbarBtn>
          <ToolbarBtn title="Cari & Ganti (Ctrl+F)" active={showFindReplace} onClick={() => setShowFindReplace((v) => !v)}>
            <Search className="h-3.5 w-3.5" />
          </ToolbarBtn>

          <Divider />

          {/* Heading Style */}
          <select
            aria-label="Gaya teks"
            value={headingLevelValue}
            onChange={(e) => {
              const v = Number(e.target.value)
              if (v === 0) editor.chain().focus().setParagraph().run()
              else editor.chain().focus().toggleHeading({ level: v as 1 | 2 | 3 | 4 }).run()
            }}
            className="h-7 rounded border bg-background px-2 text-xs font-medium focus:outline-none"
          >
            <option value="0">Normal text</option>
            <option value="1">Heading 1</option>
            <option value="2">Heading 2</option>
            <option value="3">Heading 3</option>
            <option value="4">Heading 4</option>
          </select>

          {/* Font Family */}
          <select
            aria-label="Jenis font"
            value={currentFont}
            onChange={(e) => {
              const v = e.target.value
              if (!v) editor.chain().focus().unsetFontFamily().run()
              else editor.chain().focus().setFontFamily(v).run()
            }}
            className="h-7 max-w-[130px] rounded border bg-background px-2 text-xs focus:outline-none"
          >
            {FONT_FAMILIES.map((f) => (
              <option key={f.label} value={f.value}>{f.label}</option>
            ))}
          </select>

          {/* Font Size Stepper */}
          <div className="flex h-7 items-center rounded border bg-background">
            <button
              type="button"
              title="Perkecil ukuran huruf"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => editor.chain().focus().setFontSize(`${Math.max(9, fontSize - 1)}px`).run()}
              className="px-1.5 text-xs hover:bg-accent"
            >
              −
            </button>
            <span className="w-7 text-center text-[11px] tabular-nums">{fontSize}</span>
            <button
              type="button"
              title="Perbesar ukuran huruf"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => editor.chain().focus().setFontSize(`${Math.min(48, fontSize + 1)}px`).run()}
              className="px-1.5 text-xs hover:bg-accent"
            >
              +
            </button>
          </div>

          <Divider />

          <ToolbarBtn title="Bold (Ctrl+B)" active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()}>
            <Bold className="h-3.5 w-3.5" />
          </ToolbarBtn>
          <ToolbarBtn title="Italic (Ctrl+I)" active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()}>
            <Italic className="h-3.5 w-3.5" />
          </ToolbarBtn>
          <ToolbarBtn title="Underline (Ctrl+U)" active={editor.isActive('underline')} onClick={() => editor.chain().focus().toggleUnderline().run()}>
            <UnderlineIcon className="h-3.5 w-3.5" />
          </ToolbarBtn>
          <ToolbarBtn title="Strikethrough" active={editor.isActive('strike')} onClick={() => editor.chain().focus().toggleStrike().run()}>
            <Strikethrough className="h-3.5 w-3.5" />
          </ToolbarBtn>
          <ToolbarBtn title="Subscript" active={editor.isActive('subscript')} onClick={() => editor.chain().focus().toggleSubscript().run()}>
            <SubIcon className="h-3.5 w-3.5" />
          </ToolbarBtn>
          <ToolbarBtn title="Superscript" active={editor.isActive('superscript')} onClick={() => editor.chain().focus().toggleSuperscript().run()}>
            <SupIcon className="h-3.5 w-3.5" />
          </ToolbarBtn>

          {/* Text Color Picker */}
          <div className="relative">
            <ToolbarBtn title="Warna Teks" active={openPalette === 'text'} onClick={() => setOpenPalette((p) => (p === 'text' ? null : 'text'))}>
              <Palette className="h-3.5 w-3.5" />
            </ToolbarBtn>
            {openPalette === 'text' && (
              <div className="absolute left-0 top-full z-50 mt-1 flex w-44 flex-wrap gap-1.5 rounded-md border bg-popover p-2 shadow-lg">
                {TEXT_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    title={c.label}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      editor.chain().focus().setColor(c.value).run()
                      setOpenPalette(null)
                    }}
                    className="h-5 w-5 rounded-full border border-slate-300"
                    style={{ backgroundColor: c.value }}
                  />
                ))}
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    editor.chain().focus().unsetColor().run()
                    setOpenPalette(null)
                  }}
                  className="w-full rounded border px-1.5 py-0.5 text-[11px] hover:bg-accent"
                >
                  Reset Warna
                </button>
              </div>
            )}
          </div>

          {/* Highlight Picker */}
          <div className="relative">
            <ToolbarBtn title="Warna Stabilo (Highlight)" active={editor.isActive('highlight') || openPalette === 'highlight'} onClick={() => setOpenPalette((p) => (p === 'highlight' ? null : 'highlight'))}>
              <Highlighter className="h-3.5 w-3.5" />
            </ToolbarBtn>
            {openPalette === 'highlight' && (
              <div className="absolute left-0 top-full z-50 mt-1 flex w-40 flex-wrap gap-1.5 rounded-md border bg-popover p-2 shadow-lg">
                {HIGHLIGHT_COLORS.map((c) => (
                  <button
                    key={c.label}
                    type="button"
                    title={c.label}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      if (!c.value) editor.chain().focus().unsetHighlight().run()
                      else editor.chain().focus().toggleHighlight({ color: c.value }).run()
                      setOpenPalette(null)
                    }}
                    className="h-5 w-5 rounded border border-slate-300"
                    style={{ backgroundColor: c.value || '#ffffff' }}
                  />
                ))}
              </div>
            )}
          </div>

          <Divider />

          {/* Alignment & Spacing */}
          <ToolbarBtn title="Rata Kiri" active={editor.isActive({ textAlign: 'left' })} onClick={() => editor.chain().focus().setTextAlign('left').run()}>
            <AlignLeft className="h-3.5 w-3.5" />
          </ToolbarBtn>
          <ToolbarBtn title="Rata Tengah" active={editor.isActive({ textAlign: 'center' })} onClick={() => editor.chain().focus().setTextAlign('center').run()}>
            <AlignCenter className="h-3.5 w-3.5" />
          </ToolbarBtn>
          <ToolbarBtn title="Rata Kanan" active={editor.isActive({ textAlign: 'right' })} onClick={() => editor.chain().focus().setTextAlign('right').run()}>
            <AlignRight className="h-3.5 w-3.5" />
          </ToolbarBtn>
          <ToolbarBtn title="Rata Kiri-Kanan (Justify)" active={editor.isActive({ textAlign: 'justify' })} onClick={() => editor.chain().focus().setTextAlign('justify').run()}>
            <AlignJustify className="h-3.5 w-3.5" />
          </ToolbarBtn>
          <select
            aria-label="Spasi baris"
            title="Spasi Baris"
            onChange={(e) => editor.chain().focus().setLineHeight(e.target.value).run()}
            defaultValue="1.5"
            className="h-7 rounded border bg-background px-1.5 text-[11px] focus:outline-none"
          >
            {LINE_HEIGHTS.map((lh) => (
              <option key={lh} value={lh}>{lh}×</option>
            ))}
          </select>

          <Divider />

          {/* Lists */}
          <ToolbarBtn title="Bullet List" active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()}>
            <List className="h-3.5 w-3.5" />
          </ToolbarBtn>
          <ToolbarBtn title="Numbered List" active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()}>
            <ListOrdered className="h-3.5 w-3.5" />
          </ToolbarBtn>
          <ToolbarBtn title="Checklist (Action Items)" active={editor.isActive('taskList')} onClick={() => editor.chain().focus().toggleTaskList().run()}>
            <CheckSquare className="h-3.5 w-3.5" />
          </ToolbarBtn>

          <Divider />

          {/* Insert controls */}
          <div className="relative">
            <ToolbarBtn title="Sisipkan Tabel" active={openPalette === 'table'} onClick={() => setOpenPalette((p) => (p === 'table' ? null : 'table'))}>
              <TableIcon className="h-3.5 w-3.5" />
            </ToolbarBtn>
            {openPalette === 'table' && (
              <div className="absolute left-0 top-full z-50 mt-1 rounded-md border bg-popover p-2.5 shadow-lg">
                <p className="mb-1.5 text-[11px] font-medium text-muted-foreground">
                  Tabel {tableHover.r} × {tableHover.c}
                </p>
                <div className="grid grid-cols-6 gap-1">
                  {Array.from({ length: 36 }).map((_, idx) => {
                    const r = Math.floor(idx / 6) + 1
                    const c = (idx % 6) + 1
                    const active = r <= tableHover.r && c <= tableHover.c
                    return (
                      <button
                        key={`${r}-${c}`}
                        type="button"
                        onMouseEnter={() => setTableHover({ r, c })}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          editor.chain().focus().insertTable({ rows: r, cols: c, withHeaderRow: true }).run()
                          setOpenPalette(null)
                        }}
                        className={cn(
                          'h-4 w-4 rounded-sm border transition-colors',
                          active ? 'border-primary bg-primary/25' : 'border-border bg-background',
                        )}
                      />
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="relative">
            <ToolbarBtn
              title="Sisipkan Link (Ctrl+K)"
              active={editor.isActive('link') || openPalette === 'link'}
              onClick={() => {
                setLinkUrl((editor.getAttributes('link')?.href as string) ?? '')
                setOpenPalette((p) => (p === 'link' ? null : 'link'))
              }}
            >
              <Link2 className="h-3.5 w-3.5" />
            </ToolbarBtn>
            {openPalette === 'link' && (
              <div className="absolute left-0 top-full z-50 mt-1 flex w-64 items-center gap-1.5 rounded-md border bg-popover p-2 shadow-lg">
                <input
                  type="url"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://..."
                  className="h-7 flex-1 rounded border bg-background px-2 text-xs"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      applyLink()
                    }
                  }}
                />
                <Button type="button" size="sm" className="h-7 px-2 text-xs" onClick={applyLink}>
                  OK
                </Button>
              </div>
            )}
          </div>

          <ToolbarBtn title="Sisipkan Gambar" onClick={() => imageInputRef.current?.click()}>
            <ImageIcon className="h-3.5 w-3.5" />
          </ToolbarBtn>
          <ToolbarBtn title="Quote" active={editor.isActive('blockquote')} onClick={() => editor.chain().focus().toggleBlockquote().run()}>
            <Quote className="h-3.5 w-3.5" />
          </ToolbarBtn>
          <ToolbarBtn title="Code Block" active={editor.isActive('codeBlock')} onClick={() => editor.chain().focus().toggleCodeBlock().run()}>
            <Code2 className="h-3.5 w-3.5" />
          </ToolbarBtn>
          <ToolbarBtn title="Callout Catatan Penting" active={editor.isActive('callout')} onClick={() => editor.chain().focus().insertContent({ type: 'callout', attrs: { variant: 'info' }, content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Catatan penting.' }] }] }).run()}>
            <Sparkles className="h-3.5 w-3.5" />
          </ToolbarBtn>
          <ToolbarBtn title="Blok Tanda Tangan (2 Pihak)" onClick={() => editor.chain().focus().insertContent({ type: 'signatureBlock' }).run()}>
            <PenTool className="h-3.5 w-3.5" />
          </ToolbarBtn>
          <ToolbarBtn title="Garis Pemisah" onClick={() => editor.chain().focus().setHorizontalRule().run()}>
            <Minus className="h-3.5 w-3.5" />
          </ToolbarBtn>
          <ToolbarBtn title="Page Break (Ctrl+Enter)" onClick={() => editor.chain().focus().insertContent([{ type: 'pageBreak' }, { type: 'paragraph' }]).run()}>
            <SeparatorHorizontal className="h-3.5 w-3.5" />
          </ToolbarBtn>
          <ToolbarBtn title="Hapus Format" onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}>
            <Eraser className="h-3.5 w-3.5" />
          </ToolbarBtn>

          <Divider />

          <ToolbarBtn title="Toggle Outline" active={showOutline} onClick={() => setShowOutline((v) => !v)}>
            <PanelLeft className="h-3.5 w-3.5" />
          </ToolbarBtn>
          <ToolbarBtn title="Toggle Penggaris" active={showRuler} onClick={() => setShowRuler((v) => !v)}>
            <Ruler className="h-3.5 w-3.5" />
          </ToolbarBtn>
          <ToolbarBtn title="Pengaturan Halaman" onClick={() => setShowPageSetup(true)}>
            <Settings2 className="h-3.5 w-3.5" />
          </ToolbarBtn>

          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) handleImageFile(f)
              e.target.value = ''
            }}
          />
        </div>
      )}

      {/* ─── Contextual Table Toolbar (only when cursor inside Table) ─────── */}
      {editable && editor.isActive('table') && (
        <div className="flex flex-wrap items-center gap-1 border-b bg-indigo-50/70 px-3 py-1 text-xs dark:bg-indigo-950/40 print:hidden">
          <span className="mr-1 font-semibold text-primary">Tabel:</span>
          <button type="button" onClick={() => editor.chain().focus().addRowBefore().run()} className="rounded px-2 py-0.5 hover:bg-background">+Baris Atas</button>
          <button type="button" onClick={() => editor.chain().focus().addRowAfter().run()} className="rounded px-2 py-0.5 hover:bg-background">+Baris Bawah</button>
          <button type="button" onClick={() => editor.chain().focus().deleteRow().run()} className="rounded px-2 py-0.5 text-destructive hover:bg-background">−Baris</button>
          <Divider />
          <button type="button" onClick={() => editor.chain().focus().addColumnBefore().run()} className="rounded px-2 py-0.5 hover:bg-background">+Kolom Kiri</button>
          <button type="button" onClick={() => editor.chain().focus().addColumnAfter().run()} className="rounded px-2 py-0.5 hover:bg-background">+Kolom Kanan</button>
          <button type="button" onClick={() => editor.chain().focus().deleteColumn().run()} className="rounded px-2 py-0.5 text-destructive hover:bg-background">−Kolom</button>
          <Divider />
          <button type="button" onClick={() => editor.chain().focus().toggleHeaderRow().run()} className="rounded px-2 py-0.5 hover:bg-background">Header Row</button>
          <button type="button" onClick={() => editor.chain().focus().mergeOrSplit().run()} className="rounded px-2 py-0.5 hover:bg-background">Merge/Split Sel</button>
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenPalette((p) => (p === 'cell' ? null : 'cell'))}
              className="inline-flex items-center gap-1 rounded px-2 py-0.5 hover:bg-background"
            >
              <PaintBucket className="h-3 w-3" /> Warna Sel
            </button>
            {openPalette === 'cell' && (
              <div className="absolute left-0 top-full z-50 mt-1 flex gap-1.5 rounded-md border bg-popover p-2 shadow-lg">
                {CELL_COLORS.map((c) => (
                  <button
                    key={c.label}
                    type="button"
                    title={c.label}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      editor.chain().focus().setCellAttribute('backgroundColor', c.value || null).run()
                      setOpenPalette(null)
                    }}
                    className="h-5 w-5 rounded border border-slate-300"
                    style={{ backgroundColor: c.value || '#ffffff' }}
                  />
                ))}
              </div>
            )}
          </div>
          <button type="button" onClick={() => editor.chain().focus().deleteTable().run()} className="ml-auto inline-flex items-center gap-1 rounded px-2 py-0.5 text-destructive hover:bg-background">
            <Trash2 className="h-3 w-3" /> Hapus Tabel
          </button>
        </div>
      )}

      {/* ─── Main Editor Workspace (Outline + Ruler + A4 Paper) ───────────── */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Document Outline */}
        {showOutline && (
          <aside className="hidden w-56 shrink-0 flex-col border-r bg-card/60 p-3 md:flex print:hidden">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Outline Dokumen
              </span>
            </div>
            {outline.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Tambahkan Heading 1–4 agar daftar isi muncul otomatis di sini.
              </p>
            ) : (
              <nav className="space-y-1 overflow-y-auto">
                {outline.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => {
                      editor.chain().focus().setTextSelection(h.pos + 1).scrollIntoView().run()
                    }}
                    style={{ paddingLeft: `${(h.level - 1) * 10 + 6}px` }}
                    className="block w-full truncate rounded py-1 pr-2 text-left text-xs text-foreground/85 hover:bg-accent hover:text-foreground"
                  >
                    {h.text}
                  </button>
                ))}
              </nav>
            )}
          </aside>
        )}

        {/* Scrollable Paper Canvas */}
        <div className="mos-doc-scroll flex-1 overflow-auto bg-[#F1F3F4] px-4 py-6 dark:bg-zinc-900">
          <div
            className="mx-auto flex flex-col items-center origin-top transition-transform"
            style={{
              width: `${paperWidthPx}px`,
              transform: pageSetup.zoom !== 100 ? `scale(${pageSetup.zoom / 100})` : undefined,
              transformOrigin: 'top center',
            }}
          >
            {/* Horizontal Ruler with Left & Right Margin Shading */}
            {showRuler && !pageSetup.pageless && (
              <div
                className="relative mb-2 flex h-5 w-full items-end justify-between overflow-hidden rounded-sm border bg-white px-3 text-[9px] tabular-nums text-slate-400 shadow-xs print:hidden"
                aria-hidden="true"
              >
                <div
                  className="pointer-events-none absolute inset-y-0 left-0 border-r border-slate-200 bg-slate-200/60"
                  style={{ width: `${paddingX}px` }}
                />
                <div
                  className="pointer-events-none absolute inset-y-0 right-0 border-l border-slate-200 bg-slate-200/60"
                  style={{ width: `${paddingX}px` }}
                />
                {Array.from({ length: 22 }).map((_, cm) => (
                  <div key={cm} className="relative z-10 flex flex-col items-center">
                    <span>{cm}</span>
                    <div className="h-1.5 w-px bg-slate-300" />
                  </div>
                ))}
              </div>
            )}

            {/* Multi-Page Layered White A4 / Letter Sheets + Seamless ProseMirror Canvas */}
            <div
              ref={paperContainerRef}
              className="mos-doc-paper relative w-full cursor-text"
              style={
                {
                  minHeight: `${totalPaperHeightPx}px`,
                  '--mos-pad-x': `${paddingX}px`,
                  '--mos-pad-y': `${paddingY}px`,
                } as React.CSSProperties
              }
            >
              {/* Visual Paper Sheets Backdrop (4-corner margins + Header & Footer zones) */}
              {pageSetup.pageless ? (
                <div className="pointer-events-none absolute inset-0 rounded-sm border border-slate-200 bg-white shadow-md print:hidden" />
              ) : (
                <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col print:hidden">
                  {Array.from({ length: pageCount }).map((_, idx) => (
                    <div
                      key={idx}
                      style={{
                        height: `${pageHeightPx}px`,
                        marginBottom: idx < pageCount - 1 ? `${PAGE_GAP_PX}px` : 0,
                      }}
                      className="relative w-full rounded-sm border border-slate-200 bg-white shadow-md"
                    >
                      {/* 4-corner MS Word margin crop marks showing Top/Bottom/Left/Right boundaries */}
                      <span
                        className="absolute h-3 w-3 border-b border-r border-slate-300/80"
                        style={{ top: `${paddingY - 12}px`, left: `${paddingX - 12}px` }}
                      />
                      <span
                        className="absolute h-3 w-3 border-b border-l border-slate-300/80"
                        style={{ top: `${paddingY - 12}px`, right: `${paddingX - 12}px` }}
                      />
                      <span
                        className="absolute h-3 w-3 border-r border-t border-slate-300/80"
                        style={{ bottom: `${paddingY - 12}px`, left: `${paddingX - 12}px` }}
                      />
                      <span
                        className="absolute h-3 w-3 border-l border-t border-slate-300/80"
                        style={{ bottom: `${paddingY - 12}px`, right: `${paddingX - 12}px` }}
                      />

                      {/* Interactive Top Margin Header Zone */}
                      <div
                        className="pointer-events-auto absolute inset-x-0 top-0 z-20 flex items-center justify-between px-4"
                        style={{ height: `${Math.max(28, paddingY - 10)}px`, paddingLeft: `${paddingX}px`, paddingRight: `${paddingX}px` }}
                      >
                        {editingHeaderFooter && editable ? (
                          <input
                            type="text"
                            value={headerText}
                            placeholder="Header dokumen (muncul di semua halaman)..."
                            aria-label="Header dokumen"
                            onChange={(e) => {
                              const val = e.target.value
                              setHeaderText(val)
                              updateHeaderFooterNode({ headerText: val, footerText, showPageNumbers })
                            }}
                            className="w-full border-b border-dashed border-slate-300 bg-transparent py-0.5 text-xs text-slate-600 placeholder:text-slate-300 focus:border-primary focus:outline-none"
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => editable && setEditingHeaderFooter(true)}
                            title="Klik untuk edit Header dokumen"
                            className="w-full truncate text-left text-xs text-slate-500 transition-opacity hover:text-slate-700"
                          >
                            {headerText || (editable ? <span className="opacity-0 hover:opacity-70 text-slate-400">+ Klik di sini untuk tambah Header</span> : '')}
                          </button>
                        )}
                      </div>

                      {/* Interactive Bottom Margin Footer Zone */}
                      <div
                        className="pointer-events-auto absolute inset-x-0 bottom-0 z-20 flex items-center justify-between gap-4"
                        style={{ height: `${Math.max(28, paddingY - 10)}px`, paddingLeft: `${paddingX}px`, paddingRight: `${paddingX}px` }}
                      >
                        {editingHeaderFooter && editable ? (
                          <div className="flex w-full items-center gap-3">
                            <input
                              type="text"
                              value={footerText}
                              placeholder="Footer dokumen (muncul di semua halaman)..."
                              aria-label="Footer dokumen"
                              onChange={(e) => {
                                const val = e.target.value
                                setFooterText(val)
                                updateHeaderFooterNode({ headerText, footerText: val, showPageNumbers })
                              }}
                              className="flex-1 border-b border-dashed border-slate-300 bg-transparent py-0.5 text-xs text-slate-600 placeholder:text-slate-300 focus:border-primary focus:outline-none"
                            />
                            <label className="flex shrink-0 cursor-pointer items-center gap-1 text-[11px] text-slate-600">
                              <input
                                type="checkbox"
                                checked={showPageNumbers}
                                onChange={(e) => {
                                  const checked = e.target.checked
                                  setShowPageNumbers(checked)
                                  updateHeaderFooterNode({ headerText, footerText, showPageNumbers: checked })
                                }}
                              />
                              No. Halaman
                            </label>
                            <button
                              type="button"
                              onClick={() => setEditingHeaderFooter(false)}
                              className="rounded bg-primary px-2 py-0.5 text-[11px] font-medium text-primary-foreground"
                            >
                              Selesai
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => editable && setEditingHeaderFooter(true)}
                              title="Klik untuk edit Footer dokumen"
                              className="min-w-0 flex-1 truncate text-left text-xs text-slate-500 hover:text-slate-700"
                            >
                              {footerText || (editable ? <span className="opacity-0 hover:opacity-70 text-slate-400">+ Klik untuk tambah Footer</span> : '')}
                            </button>
                            {showPageNumbers && (
                              <span className="shrink-0 select-none text-[11px] tabular-nums text-slate-400">
                                Halaman {idx + 1} dari {pageCount}
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Foreground Continuous Editor Surface */}
              <div
                className="relative z-10 flex w-full flex-col"
                style={{ minHeight: `${totalPaperHeightPx}px` }}
              >
                <EditorContent
                  editor={editor}
                  className="flex flex-1 flex-col"
                  style={{ minHeight: `${totalPaperHeightPx}px` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ─── Status Bar Footer ─────────────────────────────────────────────── */}
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t bg-card px-4 py-1.5 text-xs text-muted-foreground print:hidden">
        <div className="flex items-center gap-4 tabular-nums">
          <span>
            {pageSetup.pageless
              ? 'Pageless'
              : `${pageSetup.paperSize.toUpperCase()} · ${pageCount} halaman`}
          </span>
          <span>{words} kata</span>
          <span>{chars} karakter</span>
        </div>
        <div className="flex items-center gap-3">
          {editable && onManualSave && (
            <button
              type="button"
              onClick={onManualSave}
              disabled={saving}
              className={cn(
                'inline-flex items-center gap-1 rounded px-2 py-0.5 font-medium transition-colors',
                isDirty ? 'text-primary hover:bg-primary/10' : 'text-muted-foreground hover:bg-accent',
              )}
            >
              <Save className="h-3 w-3" /> {saving ? 'Menyimpan…' : 'Ctrl+S untuk Simpan'}
            </button>
          )}
          {onDownloadDocx && (
            <button
              type="button"
              onClick={onDownloadDocx}
              className="inline-flex items-center gap-1 rounded px-2 py-0.5 hover:bg-accent"
            >
              <Download className="h-3 w-3" /> .docx
            </button>
          )}
          <select
            aria-label="Zoom dokumen"
            value={pageSetup.zoom}
            onChange={(e) => onPageSetupChange({ ...pageSetup, zoom: Number(e.target.value) })}
            className="h-6 rounded border bg-background px-1.5 text-xs text-foreground"
          >
            {ZOOMS.map((z) => (
              <option key={z} value={z}>{z}%</option>
            ))}
          </select>
        </div>
      </footer>

      <DocxFindReplace editor={editor} open={showFindReplace} onClose={() => setShowFindReplace(false)} />
      <DocxPageSetupDialog
        open={showPageSetup}
        onClose={() => setShowPageSetup(false)}
        value={pageSetup}
        onChange={onPageSetupChange}
      />
    </div>
  )
}

function ToolbarBtn({
  title,
  active,
  disabled,
  onClick,
  children,
}: {
  title: string
  active?: boolean
  disabled?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cn(
        'inline-flex h-7 w-7 items-center justify-center rounded text-xs transition-colors disabled:opacity-40',
        active ? 'bg-primary text-primary-foreground' : 'text-foreground/80 hover:bg-accent hover:text-foreground',
      )}
    >
      {children}
    </button>
  )
}

function Divider() {
  return <span className="mx-1 h-4 w-px bg-border" aria-hidden="true" />
}
