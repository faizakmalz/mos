'use client'

import { useCallback, useEffect, useState } from 'react'
import type { Editor } from '@tiptap/react'
import { ChevronDown, ChevronUp, Replace, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

interface TextMatch {
  from: number
  to: number
}

function collectMatches(editor: Editor, query: string): TextMatch[] {
  if (!query) return []
  const needle = query.toLowerCase()
  const matches: TextMatch[] = []
  editor.state.doc.descendants((node, pos) => {
    if (!node.isText || !node.text) return
    const hay = node.text.toLowerCase()
    let idx = hay.indexOf(needle)
    while (idx !== -1) {
      matches.push({ from: pos + idx, to: pos + idx + needle.length })
      idx = hay.indexOf(needle, idx + needle.length)
    }
  })
  return matches
}

export function DocxFindReplace({
  editor,
  open,
  onClose,
}: {
  editor: Editor
  open: boolean
  onClose: () => void
}) {
  const [query, setQuery] = useState('')
  const [replacement, setReplacement] = useState('')
  const [matches, setMatches] = useState<TextMatch[]>([])
  const [activeIndex, setActiveIndex] = useState(0)

  const recompute = useCallback(
    (selectFirst = false) => {
      const next = collectMatches(editor, query)
      setMatches(next)
      if (!next.length) {
        setActiveIndex(0)
        return
      }
      const nextIdx = selectFirst ? 0 : Math.min(activeIndex, next.length - 1)
      setActiveIndex(nextIdx)
      const hit = next[nextIdx]
      editor.chain().setTextSelection({ from: hit.from, to: hit.to }).scrollIntoView().run()
    },
    [editor, query, activeIndex],
  )

  useEffect(() => {
    if (!open) return
    const next = collectMatches(editor, query)
    setMatches(next)
    setActiveIndex(0)
    if (next.length) {
      editor.chain().setTextSelection({ from: next[0].from, to: next[0].to }).scrollIntoView().run()
    }
  }, [editor, open, query])

  if (!open) return null

  const jump = (delta: number) => {
    if (!matches.length) return
    const nextIdx = (activeIndex + delta + matches.length) % matches.length
    setActiveIndex(nextIdx)
    const hit = matches[nextIdx]
    editor.chain().focus().setTextSelection({ from: hit.from, to: hit.to }).scrollIntoView().run()
  }

  const replaceOne = () => {
    if (!matches.length) return
    const hit = matches[activeIndex] ?? matches[0]
    editor
      .chain()
      .focus()
      .insertContentAt({ from: hit.from, to: hit.to }, replacement)
      .run()
    setTimeout(() => recompute(false), 10)
  }

  const replaceAll = () => {
    if (!matches.length) return
    const tr = editor.state.tr
    // Apply from end to start so earlier positions do not shift
    for (let i = matches.length - 1; i >= 0; i--) {
      const m = matches[i]
      tr.insertText(replacement, m.from, m.to)
    }
    editor.view.dispatch(tr)
    setTimeout(() => recompute(true), 10)
  }

  return (
    <div className="fixed right-6 top-28 z-40 w-80 rounded-lg border bg-card p-3 shadow-xl print:hidden">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-semibold">Cari &amp; Ganti (Find &amp; Replace)</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup Find & Replace"
          className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="space-y-2">
        <div className="flex items-center gap-1.5">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari kata..."
            className="h-8 text-xs"
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                jump(e.shiftKey ? -1 : 1)
              } else if (e.key === 'Escape') {
                onClose()
              }
            }}
          />
          <span className="w-12 shrink-0 text-center text-[11px] tabular-nums text-muted-foreground">
            {matches.length ? `${activeIndex + 1}/${matches.length}` : '0/0'}
          </span>
          <Button type="button" size="icon" variant="ghost" className="h-7 w-7" onClick={() => jump(-1)} title="Sebelumnya">
            <ChevronUp className="h-3.5 w-3.5" />
          </Button>
          <Button type="button" size="icon" variant="ghost" className="h-7 w-7" onClick={() => jump(1)} title="Berikutnya">
            <ChevronDown className="h-3.5 w-3.5" />
          </Button>
        </div>

        <div className="flex items-center gap-1.5">
          <Input
            value={replacement}
            onChange={(e) => setReplacement(e.target.value)}
            placeholder="Ganti dengan..."
            className="h-8 text-xs"
          />
        </div>

        <div className="flex justify-end gap-1.5 pt-1">
          <Button type="button" size="sm" variant="outline" className="h-7 text-xs" disabled={!matches.length} onClick={replaceOne}>
            <Replace className="mr-1 h-3 w-3" /> Ganti
          </Button>
          <Button type="button" size="sm" className="h-7 text-xs" disabled={!matches.length} onClick={replaceAll}>
            Ganti Semua
          </Button>
        </div>
      </div>
    </div>
  )
}
