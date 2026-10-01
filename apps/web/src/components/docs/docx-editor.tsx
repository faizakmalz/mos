'use client'
import { useEffect } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { cn } from '@/lib/utils'

interface DocxEditorProps {
  value: Record<string, unknown>[] | null
  onChange: (blocks: Record<string, unknown>[]) => void
  className?: string
  editable?: boolean
  /** Initial HTML (e.g. from a converted uploaded docx) used when value is empty. */
  initialHtml?: string | null
}

export function DocxEditor({ value, onChange, className, editable = true, initialHtml }: DocxEditorProps) {
  const editor = useEditor({
    extensions: [StarterKit],
    content: value && value.length ? ({ type: 'doc', content: value } as any) : initialHtml ? initialHtml : undefined,
    editable,
    editorProps: {
      attributes: {
        class: 'prose prose-sm dark:prose-invert max-w-none focus:outline-none min-h-[300px] px-4 py-3',
      },
    },
    onUpdate: ({ editor }) => {
      onChange(editor.getJSON().content ?? [])
    },
  })

  useEffect(() => {
    if (!editor) return
    const current = editor.getJSON().content ?? []
    const incoming = JSON.stringify(value ?? [])
    if (JSON.stringify(current) !== incoming) {
      editor.commands.setContent(value && value.length ? ({ type: 'doc', content: value } as any) : initialHtml ? initialHtml : '')
    }
  }, [editor, value, initialHtml])

  if (!editor) return null

  return (
    <div className={cn('rounded-md border bg-background', className)}>
      {editable && (
        <div className="flex flex-wrap items-center gap-1 border-b px-2 py-1.5">
          {[
            { label: 'B', cmd: () => editor.chain().focus().toggleBold().run(), active: editor.isActive('bold') },
            { label: 'I', cmd: () => editor.chain().focus().toggleItalic().run(), active: editor.isActive('italic') },
            { label: 'H1', cmd: () => editor.chain().focus().toggleHeading({ level: 1 }).run(), active: editor.isActive('heading', { level: 1 }) },
            { label: 'H2', cmd: () => editor.chain().focus().toggleHeading({ level: 2 }).run(), active: editor.isActive('heading', { level: 2 }) },
            { label: 'H3', cmd: () => editor.chain().focus().toggleHeading({ level: 3 }).run(), active: editor.isActive('heading', { level: 3 }) },
            { label: '• List', cmd: () => editor.chain().focus().toggleBulletList().run(), active: editor.isActive('bulletList') },
            { label: '1. List', cmd: () => editor.chain().focus().toggleOrderedList().run(), active: editor.isActive('orderedList') },
            { label: '“ ”', cmd: () => editor.chain().focus().toggleBlockquote().run(), active: editor.isActive('blockquote') },
          ].map((b) => (
            <button
              key={b.label}
              type="button"
              className={cn(
                'rounded px-2 py-1 text-xs font-medium transition-colors',
                b.active ? 'bg-primary text-primary-foreground' : 'hover:bg-accent',
              )}
              onMouseDown={(e) => e.preventDefault()}
              onClick={b.cmd}
            >
              {b.label}
            </button>
          ))}
        </div>
      )}
      <EditorContent editor={editor} />
    </div>
  )
}