'use client'

import { Extension, Node, mergeAttributes } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import StarterKit from '@tiptap/starter-kit'
import TextAlign from '@tiptap/extension-text-align'
import { TextStyleKit } from '@tiptap/extension-text-style'
import Highlight from '@tiptap/extension-highlight'
import Subscript from '@tiptap/extension-subscript'
import Superscript from '@tiptap/extension-superscript'
import TaskList from '@tiptap/extension-task-list'
import TaskItem from '@tiptap/extension-task-item'
import { Table, TableRow, TableCell, TableHeader } from '@tiptap/extension-table'
import Image from '@tiptap/extension-image'
import { CharacterCount, Placeholder } from '@tiptap/extensions'
import { NodeViewWrapper, ReactNodeViewRenderer, type ReactNodeViewProps } from '@tiptap/react'
import React from 'react'

export const DocHeaderFooter = Node.create({
  name: 'docHeaderFooter',
  group: 'block',
  atom: true,
  selectable: false,
  draggable: false,

  addAttributes() {
    return {
      headerText: { default: '' },
      footerText: { default: '' },
      showPageNumbers: { default: true },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-type="doc-header-footer"]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-type': 'doc-header-footer',
        style: 'display: none;',
      }),
    ]
  },
})

export const PageBreak = Node.create({
  name: 'pageBreak',
  priority: 1000,
  group: 'block',
  atom: true,
  selectable: true,

  parseHTML() {
    return [{ tag: 'div[data-type="page-break"]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, { 'data-type': 'page-break', class: 'mos-page-break' }),
      ['span', {}, 'Pemisah Halaman (Page Break)'],
    ]
  },

  addKeyboardShortcuts() {
    return {
      'Mod-Enter': () =>
        this.editor
          .chain()
          .focus()
          .insertContent([{ type: 'pageBreak' }, { type: 'paragraph' }])
          .run(),
    }
  },
})

export const Callout = Node.create({
  name: 'callout',
  group: 'block',
  content: 'block+',
  defining: true,

  addAttributes() {
    return {
      variant: {
        default: 'info',
        parseHTML: (el) => el.getAttribute('data-variant') || 'info',
        renderHTML: (attrs) => ({ 'data-variant': attrs.variant }),
      },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-type="callout"]' }]
  },

  renderHTML({ HTMLAttributes }) {
    const variant = String(HTMLAttributes['data-variant'] || 'info')
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-type': 'callout',
        class: `mos-callout mos-callout-${variant}`,
      }),
      0,
    ]
  },
})

function SignatureBlockView({ node, updateAttributes, editor }: ReactNodeViewProps) {
  const editable = editor.isEditable
  const attrs = node.attrs as {
    leftRole: string
    leftName: string
    rightRole: string
    rightName: string
  }

  return (
    <NodeViewWrapper className="my-6 select-none" data-type="signature-block">
      <div className="grid grid-cols-2 gap-8 rounded-md border border-dashed border-slate-300 bg-slate-50/50 p-4 text-center">
        <div className="space-y-12">
          <input
            type="text"
            value={attrs.leftRole}
            disabled={!editable}
            aria-label="Jabatan penanda tangan kiri"
            onChange={(e) => updateAttributes({ leftRole: e.target.value })}
            className="w-full bg-transparent text-center text-sm font-semibold text-slate-900 focus:outline-none focus:underline"
          />
          <input
            type="text"
            value={attrs.leftName}
            disabled={!editable}
            aria-label="Nama penanda tangan kiri"
            onChange={(e) => updateAttributes({ leftName: e.target.value })}
            className="w-full border-t border-slate-400 bg-transparent pt-1.5 text-center text-sm font-medium text-slate-900 focus:outline-none focus:border-primary"
          />
        </div>
        <div className="space-y-12">
          <input
            type="text"
            value={attrs.rightRole}
            disabled={!editable}
            aria-label="Jabatan penanda tangan kanan"
            onChange={(e) => updateAttributes({ rightRole: e.target.value })}
            className="w-full bg-transparent text-center text-sm font-semibold text-slate-900 focus:outline-none focus:underline"
          />
          <input
            type="text"
            value={attrs.rightName}
            disabled={!editable}
            aria-label="Nama penanda tangan kanan"
            onChange={(e) => updateAttributes({ rightName: e.target.value })}
            className="w-full border-t border-slate-400 bg-transparent pt-1.5 text-center text-sm font-medium text-slate-900 focus:outline-none focus:border-primary"
          />
        </div>
      </div>
    </NodeViewWrapper>
  )
}

export const SignatureBlock = Node.create({
  name: 'signatureBlock',
  group: 'block',
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      leftRole: { default: 'Pihak Pertama' },
      leftName: { default: '( Nama & Jabatan )' },
      rightRole: { default: 'Pihak Kedua' },
      rightName: { default: '( Nama & Jabatan )' },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-type="signature-block"]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'signature-block' })]
  },

  addNodeView() {
    return ReactNodeViewRenderer(SignatureBlockView)
  },
})

const StyledTableCell = TableCell.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      backgroundColor: {
        default: null,
        parseHTML: (el) => el.style.backgroundColor || null,
        renderHTML: (attrs) =>
          attrs.backgroundColor ? { style: `background-color: ${attrs.backgroundColor}` } : {},
      },
    }
  },
})

const StyledTableHeader = TableHeader.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      backgroundColor: {
        default: '#F1F5F9',
        parseHTML: (el) => el.style.backgroundColor || '#F1F5F9',
        renderHTML: (attrs) =>
          attrs.backgroundColor ? { style: `background-color: ${attrs.backgroundColor}` } : {},
      },
    }
  },
})

export type ImageWrapMode =
  | 'inline'
  | 'wrap-left'
  | 'wrap-right'
  | 'break-center'
  | 'behind-text'
  | 'in-front'

const WRAP_MODES: Array<{ id: ImageWrapMode; label: string; short: string }> = [
  { id: 'inline', label: 'Sejajar baris', short: 'Sejajar' },
  { id: 'wrap-left', label: 'Bungkus teks (Kiri)', short: 'Wrap Kiri' },
  { id: 'wrap-right', label: 'Bungkus teks (Kanan)', short: 'Wrap Kanan' },
  { id: 'break-center', label: 'Pisah teks (Tengah)', short: 'Tengah' },
  { id: 'behind-text', label: 'Di belakang teks (watermark / latar)', short: 'Di Belakang Teks' },
  { id: 'in-front', label: 'Di depan teks (mengambang bebas)', short: 'Di Depan Teks' },
]

function WrappableImageView({ node, updateAttributes, deleteNode, selected, editor }: ReactNodeViewProps) {
  const editable = editor.isEditable
  const src = String(node.attrs.src ?? '')
  const alt = typeof node.attrs.alt === 'string' ? node.attrs.alt : ''
  const wrapMode = (node.attrs.wrapMode as ImageWrapMode) || 'break-center'
  const width = typeof node.attrs.width === 'number' && node.attrs.width > 0 ? node.attrs.width : null
  const posX = typeof node.attrs.posX === 'number' ? node.attrs.posX : 0
  const posY = typeof node.attrs.posY === 'number' ? node.attrs.posY : 0

  const isOverlay = wrapMode === 'behind-text' || wrapMode === 'in-front'
  const isBehind = wrapMode === 'behind-text'

  const imgRef = React.useRef<HTMLImageElement>(null)
  const [resizingWidth, setResizingWidth] = React.useState<number | null>(null)
  const [dragPos, setDragPos] = React.useState<{ x: number; y: number } | null>(null)

  const handleResizeStart = (e: React.MouseEvent) => {
    if (!editable) return
    e.preventDefault()
    e.stopPropagation()
    const startX = e.clientX
    const startW = imgRef.current?.getBoundingClientRect().width || width || 320

    const onMove = (ev: MouseEvent) => {
      const next = Math.round(Math.min(640, Math.max(80, startW + (ev.clientX - startX))))
      setResizingWidth(next)
      updateAttributes({ width: next })
    }
    const onUp = () => {
      setResizingWidth(null)
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }

  const handleMoveStart = (e: React.MouseEvent) => {
    if (!editable || !isOverlay) return
    e.preventDefault()
    e.stopPropagation()
    const startClientX = e.clientX
    const startClientY = e.clientY
    const originX = posX
    const originY = posY

    const onMove = (ev: MouseEvent) => {
      const nextX = Math.round(Math.max(-60, Math.min(540, originX + (ev.clientX - startClientX))))
      const nextY = Math.round(Math.max(-300, Math.min(600, originY + (ev.clientY - startClientY))))
      setDragPos({ x: nextX, y: nextY })
      updateAttributes({ posX: nextX, posY: nextY })
    }
    const onUp = () => {
      setDragPos(null)
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }

  const activeX = dragPos?.x ?? posX
  const activeY = dragPos?.y ?? posY

  const wrapperStyle: React.CSSProperties = isOverlay
    ? {
        position: 'relative',
        height: 0,
        margin: 0,
        overflow: 'visible',
      }
    : wrapMode === 'wrap-left'
      ? { float: 'left', margin: '0.25rem 1.25rem 0.65rem 0', maxWidth: '75%' }
      : wrapMode === 'wrap-right'
        ? { float: 'right', margin: '0.25rem 0 0.65rem 1.25rem', maxWidth: '75%' }
        : wrapMode === 'break-center'
          ? { display: 'flex', flexDirection: 'column', alignItems: 'center', margin: '0.75rem auto', clear: 'both' }
          : { display: 'block', margin: '0.5rem 0', clear: 'both' }

  const effectiveWidth =
    resizingWidth ?? width ?? (wrapMode === 'wrap-left' || wrapMode === 'wrap-right' || isOverlay ? 280 : null)

  const innerFrameStyle: React.CSSProperties | undefined = isOverlay
    ? {
        position: 'absolute',
        left: `${activeX}px`,
        top: `${activeY}px`,
      }
    : undefined

  return (
    <NodeViewWrapper
      as="figure"
      style={wrapperStyle}
      data-wrap-mode={wrapMode}
      className="group relative select-none"
    >
      <div style={innerFrameStyle} className={isOverlay ? 'inline-block' : 'contents'}>
        <div
          className={`relative inline-block ${selected && editable ? 'ring-2 ring-primary/70 rounded-sm' : ''} ${
            isOverlay && editable ? 'cursor-move' : ''
          }`}
          onMouseDown={isOverlay && selected ? handleMoveStart : undefined}
          role={isOverlay ? 'presentation' : undefined}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={imgRef}
            src={src}
            alt={alt}
            draggable={false}
            style={{
              position: isOverlay ? 'relative' : undefined,
              zIndex: isOverlay ? (isBehind ? 1 : 25) : undefined,
              width: effectiveWidth ? `${effectiveWidth}px` : undefined,
              maxWidth: isOverlay ? undefined : '100%',
              height: 'auto',
              opacity: isBehind ? 0.85 : 1,
            }}
            className="block rounded-sm"
          />

          {/* Always-accessible selector handle when Behind Text is covered by text */}
          {editable && isBehind && (
            <button
              type="button"
              onMouseDown={handleMoveStart}
              title="Pilih atau geser gambar di belakang teks"
              className="absolute left-1 top-1 z-30 rounded bg-slate-900/75 px-1.5 py-0.5 text-[10px] font-medium text-white shadow-sm backdrop-blur-sm hover:bg-slate-900 print:hidden"
            >
              ✥ Gambar (Belakang Teks)
            </button>
          )}

          {editable && wrapMode === 'in-front' && selected && (
            <span className="pointer-events-none absolute left-1 top-1 z-30 rounded bg-primary/90 px-1.5 py-0.5 text-[10px] font-medium text-primary-foreground shadow-sm print:hidden">
              ✥ Geser bebas
            </span>
          )}

          {editable && selected && (
            <button
              type="button"
              aria-label="Ubah ukuran gambar"
              onMouseDown={handleResizeStart}
              className="absolute -bottom-1.5 -right-1.5 z-30 h-3.5 w-3.5 cursor-nwse-resize rounded-sm border-2 border-white bg-primary shadow-sm print:hidden"
            />
          )}

          {resizingWidth !== null && (
            <span className="absolute bottom-2 right-2 rounded bg-slate-900/80 px-1.5 py-0.5 text-[10px] tabular-nums text-white">
              {resizingWidth} px
            </span>
          )}
        </div>

        {editable && selected && (
          <div
            role="toolbar"
            aria-label="Pengaturan tata letak gambar"
            contentEditable={false}
            onMouseDown={(e) => e.stopPropagation()}
            className="relative z-40 mt-1.5 flex max-w-[540px] flex-wrap items-center gap-1 rounded-md border bg-card px-2 py-1 text-[11px] shadow-lg print:hidden"
          >
            {WRAP_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                title={m.label}
                onClick={() => {
                  const needsCompactWidth =
                    m.id === 'wrap-left' || m.id === 'wrap-right' || m.id === 'behind-text' || m.id === 'in-front'
                  const nextWidth = needsCompactWidth && (!width || width > 420) ? 280 : width
                  updateAttributes({ wrapMode: m.id, ...(nextWidth ? { width: nextWidth } : {}) })
                }}
                className={`rounded px-1.5 py-0.5 font-medium transition-colors ${
                  wrapMode === m.id
                    ? 'bg-primary text-primary-foreground'
                    : 'text-foreground/80 hover:bg-accent'
                }`}
              >
                {m.short}
              </button>
            ))}
            <span className="mx-0.5 h-3.5 w-px bg-border" />
            {[
              { label: '25%', px: 160 },
              { label: '50%', px: 300 },
              { label: '75%', px: 460 },
              { label: '100%', px: 618 },
            ].map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => updateAttributes({ width: preset.px })}
                className="rounded px-1.5 py-0.5 tabular-nums text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                {preset.label}
              </button>
            ))}
            <span className="mx-0.5 h-3.5 w-px bg-border" />
            <button
              type="button"
              onClick={() => deleteNode()}
              className="rounded px-1.5 py-0.5 font-medium text-destructive hover:bg-destructive/10"
            >
              Hapus
            </button>
          </div>
        )}
      </div>
    </NodeViewWrapper>
  )
}

export const WrappableImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      wrapMode: {
        default: 'break-center',
        parseHTML: (el) => el.getAttribute('data-wrap-mode') || 'break-center',
        renderHTML: (attrs) => ({ 'data-wrap-mode': attrs.wrapMode || 'break-center' }),
      },
      width: {
        default: null,
        parseHTML: (el) => {
          const w = el.getAttribute('width') || el.style.width
          const parsed = w ? parseInt(w, 10) : NaN
          return Number.isFinite(parsed) && parsed > 0 ? parsed : null
        },
        renderHTML: (attrs) => (attrs.width ? { width: String(attrs.width) } : {}),
      },
      posX: {
        default: 0,
        parseHTML: (el) => {
          const v = Number(el.getAttribute('data-pos-x'))
          return Number.isFinite(v) ? v : 0
        },
        renderHTML: (attrs) => (attrs.posX ? { 'data-pos-x': String(attrs.posX) } : {}),
      },
      posY: {
        default: 0,
        parseHTML: (el) => {
          const v = Number(el.getAttribute('data-pos-y'))
          return Number.isFinite(v) ? v : 0
        },
        renderHTML: (attrs) => (attrs.posY ? { 'data-pos-y': String(attrs.posY) } : {}),
      },
    }
  },

  addNodeView() {
    return ReactNodeViewRenderer(WrappableImageView)
  },
})

export interface PaginationConfig {
  enabled: boolean
  pageHeight: number
  pageGap: number
  marginY: number
  onPageCountChange?: (count: number) => void
}

const PAGINATION_KEY = new PluginKey<DecorationSet>('mosPagination')

interface SpacerEntry {
  pos: number
  height: number
  index: number
}

function spacersEqual(a: SpacerEntry[], b: SpacerEntry[]): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (a[i].pos !== b[i].pos || Math.abs(a[i].height - b[i].height) > 1) return false
  }
  return true
}

export function createPaginationExtension(getConfig: () => PaginationConfig) {
  return Extension.create({
    name: 'mosPagination',

    addProseMirrorPlugins() {
      let currentSpacers: SpacerEntry[] = []
      let currentPageCount = 1

      return [
        new Plugin<DecorationSet>({
          key: PAGINATION_KEY,
          state: {
            init() {
              return DecorationSet.empty
            },
            apply(tr, prevSet) {
              const meta = tr.getMeta(PAGINATION_KEY) as DecorationSet | undefined
              if (meta) return meta
              return prevSet.map(tr.mapping, tr.doc)
            },
          },
          props: {
            decorations(state) {
              return this.getState(state)
            },
          },
          view(editorView) {
            let rafId: number | null = null
            let destroyed = false

            const measure = () => {
              rafId = null
              if (destroyed || !editorView.dom.isConnected) return
              const cfg = getConfig()
              if (!cfg.enabled) {
                if (currentSpacers.length > 0 || currentPageCount !== 1) {
                  currentSpacers = []
                  currentPageCount = 1
                  cfg.onPageCountChange?.(1)
                  editorView.dispatch(editorView.state.tr.setMeta(PAGINATION_KEY, DecorationSet.empty))
                }
                return
              }

              const { pageHeight, pageGap, marginY } = cfg
              const pageStride = pageHeight + pageGap
              const printableHeight = Math.max(200, pageHeight - marginY * 2)

              const nextSpacers: SpacerEntry[] = []
              let maxPageReached = 1
              let prevWasPageBreak = false
              let prevPageIndex = 0
              let cumulativeShiftDelta = 0

              editorView.state.doc.forEach((node, offset, index) => {
                if (node.type.name === 'docHeaderFooter') return
                const dom = editorView.nodeDOM(offset) as HTMLElement | null
                if (!dom) {
                  prevWasPageBreak = node.type.name === 'pageBreak'
                  return
                }

                // Read any spacer currently preceding this DOM node
                const prevSib = dom.previousElementSibling as HTMLElement | null
                const ownExistingSpacer =
                  prevSib?.dataset?.mosSpacerFor === String(index)
                    ? Number(prevSib.dataset.mosSpacerPx || 0)
                    : 0

                const naturalTop = dom.offsetTop + cumulativeShiftDelta - ownExistingSpacer
                const height = dom.offsetHeight || 24

                let targetPage = Math.max(0, Math.floor(Math.max(0, naturalTop - marginY) / pageStride))
                if (prevWasPageBreak && targetPage <= prevPageIndex) {
                  targetPage = prevPageIndex + 1
                }

                const targetPagePrintableBottom = targetPage * pageStride + pageHeight - marginY
                if (
                  !prevWasPageBreak &&
                  naturalTop + height > targetPagePrintableBottom &&
                  height < printableHeight
                ) {
                  targetPage += 1
                }

                const targetStart = targetPage * pageStride + marginY
                const neededSpacer =
                  targetPage > 0 && naturalTop < targetStart
                    ? Math.round(targetStart - naturalTop)
                    : 0

                if (neededSpacer > 2) {
                  nextSpacers.push({ pos: offset, height: neededSpacer, index })
                }

                cumulativeShiftDelta += neededSpacer - ownExistingSpacer

                const finalBottom = naturalTop + neededSpacer + height
                const lastPageForNode =
                  Math.max(0, Math.floor(Math.max(0, finalBottom - marginY - 1) / pageStride)) + 1
                if (lastPageForNode > maxPageReached) maxPageReached = lastPageForNode

                prevPageIndex = targetPage
                prevWasPageBreak = node.type.name === 'pageBreak'
              })

              const grewPages = maxPageReached > currentPageCount
              if (maxPageReached !== currentPageCount) {
                currentPageCount = maxPageReached
                cfg.onPageCountChange?.(maxPageReached)
              }

              if (!spacersEqual(nextSpacers, currentSpacers)) {
                currentSpacers = nextSpacers
                const decos = nextSpacers.map((sp) =>
                  Decoration.widget(
                    sp.pos,
                    () => {
                      const div = document.createElement('div')
                      div.className = 'mos-page-gap-spacer'
                      div.style.height = `${sp.height}px`
                      div.contentEditable = 'false'
                      div.dataset.mosSpacerPx = String(sp.height)
                      div.dataset.mosSpacerFor = String(sp.index)
                      return div
                    },
                    { side: -1, ignoreSelection: true, key: `sp-${sp.index}-${sp.height}` },
                  ),
                )
                const decSet = DecorationSet.create(editorView.state.doc, decos)
                const tr = editorView.state.tr.setMeta(PAGINATION_KEY, decSet)
                if (grewPages) tr.scrollIntoView()
                editorView.dispatch(tr)
              }
            }

            const scheduleMeasure = () => {
              if (destroyed || rafId !== null) return
              rafId = window.requestAnimationFrame(measure)
            }

            const ro = new ResizeObserver(() => scheduleMeasure())
            ro.observe(editorView.dom)
            scheduleMeasure()

            return {
              update() {
                scheduleMeasure()
              },
              destroy() {
                destroyed = true
                if (rafId !== null) window.cancelAnimationFrame(rafId)
                ro.disconnect()
              },
            }
          },
        }),
      ]
    },
  })
}

export function buildDocExtensions(
  placeholder = 'Ketik isi dokumen di sini, atau pilih Insert → Table / Template...',
  getPaginationConfig?: () => PaginationConfig,
) {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3, 4] },
      link: {
        openOnClick: false,
        HTMLAttributes: { class: 'text-blue-600 underline underline-offset-2 cursor-pointer' },
      },
    }),
    TextAlign.configure({
      types: ['heading', 'paragraph'],
    }),
    TextStyleKit.configure({
      backgroundColor: false,
      lineHeight: {
        types: ['paragraph', 'heading', 'textStyle'],
      },
    }),
    Highlight.configure({ multicolor: true }),
    Subscript,
    Superscript,
    TaskList,
    TaskItem.configure({ nested: true }),
    Table.configure({ resizable: true }),
    TableRow,
    StyledTableHeader,
    StyledTableCell,
    WrappableImage.configure({ inline: false, allowBase64: true }),
    CharacterCount,
    Placeholder.configure({ placeholder }),
    PageBreak,
    Callout,
    SignatureBlock,
    DocHeaderFooter,
    ...(getPaginationConfig ? [createPaginationExtension(getPaginationConfig)] : []),
  ]
}
