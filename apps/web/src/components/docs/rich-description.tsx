'use client'
import { useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { AtSign } from 'lucide-react'
import type { Doc, DocLinkSummary } from '@/lib/api/docs'
import { formatDocMentionToken, parseDocMentions } from '@/lib/doc-mentions'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { DocBadgeIcon, useAvailableSharedDocs } from './doc-linker-field'
import { cn } from '@/lib/utils'

export function RichDescriptionText({
  text,
  relatedDocs,
  returnTo,
  className,
}: {
  text?: string | null
  relatedDocs?: DocLinkSummary[]
  returnTo?: string
  className?: string
}) {
  const segments = useMemo(() => parseDocMentions(text ?? ''), [text])
  const docMap = useMemo(() => {
    const map = new Map<string, DocLinkSummary>()
    for (const d of relatedDocs ?? []) map.set(d.id, d)
    return map
  }, [relatedDocs])

  if (!text) return null

  return (
    <div className={cn('text-sm whitespace-pre-wrap leading-relaxed', className)}>
      {segments.map((seg, idx) => {
        if (seg.kind === 'text') {
          return <span key={idx}>{seg.value}</span>
        }
        const meta = docMap.get(seg.id)
        const docType = meta?.type ?? 'docx'
        const displayTitle = meta?.title ?? seg.title
        const href = returnTo
          ? `/docs/${seg.id}?returnTo=${encodeURIComponent(returnTo)}`
          : `/docs/${seg.id}`
        return (
          <Link
            key={`${seg.id}-${idx}`}
            href={href}
            className={cn(
              'mx-0.5 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium align-baseline transition-colors hover:underline',
              docType === 'xlsx'
                ? 'bg-emerald-100/80 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200'
                : 'bg-blue-100/80 text-blue-900 dark:bg-blue-950/60 dark:text-blue-200',
            )}
          >
            <DocBadgeIcon type={docType} className="h-3 w-3" />
            <span>{displayTitle}</span>
          </Link>
        )
      })}
    </div>
  )
}

interface RichDescriptionEditorProps {
  value: string
  onChange: (value: string) => void
  onBlur?: () => void
  onDocLinked?: (doc: DocLinkSummary) => void
  projectId?: string
  placeholder?: string
  rows?: number
  className?: string
}

export function RichDescriptionEditor({
  value,
  onChange,
  onBlur,
  onDocLinked,
  projectId,
  placeholder = 'Tulis deskripsi atau ketik @ untuk menyisipkan dokumen...',
  rows = 3,
  className,
}: RichDescriptionEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const availableDocs = useAvailableSharedDocs(projectId)
  const [menuOpen, setMenuOpen] = useState(false)
  const [mentionQuery, setMentionQuery] = useState('')
  const [mentionStart, setMentionStart] = useState<number | null>(null)

  const filteredDocs = useMemo(() => {
    const q = mentionQuery.trim().toLowerCase()
    return availableDocs.filter((d) => !q || d.title.toLowerCase().includes(q)).slice(0, 8)
  }, [availableDocs, mentionQuery])

  const handleTextChange = (next: string, cursorPos: number | null) => {
    onChange(next)
    if (cursorPos === null) return
    const sliceBeforeCursor = next.slice(0, cursorPos)
    const match = sliceBeforeCursor.match(/(^|\s)@([^\s@[]*)$/)
    if (match) {
      setMentionQuery(match[2] ?? '')
      setMentionStart(cursorPos - (match[2]?.length ?? 0) - 1)
      setMenuOpen(true)
    } else if (mentionStart !== null) {
      setMentionStart(null)
      setMentionQuery('')
      setMenuOpen(false)
    }
  }

  const insertDoc = (doc: Doc) => {
    const token = `${formatDocMentionToken({ id: doc.id, title: doc.title })} `
    const el = textareaRef.current
    const cursor = el?.selectionStart ?? value.length
    let nextValue: string
    if (mentionStart !== null && mentionStart >= 0) {
      nextValue = `${value.slice(0, mentionStart)}${token}${value.slice(cursor)}`
    } else {
      const prefix = value && !value.endsWith(' ') && !value.endsWith('\n') ? ' ' : ''
      nextValue = `${value.slice(0, cursor)}${prefix}${token}${value.slice(cursor)}`
    }
    onChange(nextValue)
    onDocLinked?.({
      id: doc.id,
      title: doc.title,
      type: doc.type,
      projectId: doc.projectId,
    })
    setMenuOpen(false)
    setMentionStart(null)
    setMentionQuery('')
    requestAnimationFrame(() => textareaRef.current?.focus())
  }

  return (
    <div className="relative space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] text-muted-foreground">
          Ketik <code className="rounded bg-muted px-1">@</code> atau klik tombol kanan untuk menautkan dokumen
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-6 px-2 text-xs text-primary"
          onClick={() => {
            setMentionStart(null)
            setMentionQuery('')
            setMenuOpen((v) => !v)
          }}
        >
          <AtSign className="mr-1 h-3 w-3" />
          Sisipkan Dokumen
        </Button>
      </div>

      <Textarea
        ref={textareaRef}
        rows={rows}
        value={value}
        placeholder={placeholder}
        className={className}
        onBlur={onBlur}
        onChange={(e) => handleTextChange(e.target.value, e.target.selectionStart)}
      />

      {menuOpen && (
        <div className="absolute left-0 right-0 z-20 mt-1 max-h-48 overflow-y-auto rounded-md border bg-background p-1 shadow-md">
          {filteredDocs.length === 0 ? (
            <p className="px-2.5 py-2 text-xs text-muted-foreground">
              Tidak ada dokumen bersama ditemukan.
            </p>
          ) : (
            filteredDocs.map((doc) => (
              <button
                key={doc.id}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault()
                  insertDoc(doc)
                }}
                className="flex w-full items-center justify-between gap-2 rounded px-2.5 py-1.5 text-left text-xs hover:bg-muted"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <DocBadgeIcon type={doc.type} />
                  <span className="truncate font-medium">{doc.title}</span>
                </span>
                <span className="text-[10px] text-muted-foreground">
                  {doc.projectId ? 'Proyek' : 'Workspace'}
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  )
}
