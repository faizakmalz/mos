'use client'
import { useEffect, useRef } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import TaskList from '@tiptap/extension-task-list'
import TaskItem from '@tiptap/extension-task-item'
import { cn } from '@/lib/utils'
import type { NoteBlock } from '@/lib/api/notes'

interface NoteEditorProps {
  value: NoteBlock[] | null
  onChange?: (blocks: NoteBlock[]) => void
  className?: string
  placeholder?: string
  editable?: boolean
}

export function NoteEditor({ value, onChange, className, placeholder, editable = true }: NoteEditorProps) {
  // True once the user has typed in this editor.
  //
  // Opening a newly created note mounts this editor before the note's GET has
  // resolved, so `value` arrives late. Syncing it in unconditionally would
  // replace whatever the user had already typed with the server's older copy --
  // silently discarding their edits.
  const userEdited = useRef(false)

  const editor = useEditor({
    extensions: [
      StarterKit,
      TaskList,
      TaskItem.configure({ nested: true }),
    ],
    content: value && value.length ? ({ type: 'doc', content: value } as any) : undefined,
    editable,
    editorProps: {
      attributes: {
        class:
          'prose prose-sm dark:prose-invert max-w-none focus:outline-none min-h-[200px] px-4 py-3',
      },
    },
    onUpdate: ({ editor }) => {
      userEdited.current = true
      onChange?.(editor.getJSON().content ?? [])
    },
  })

  // A different note is a different document: allow its content to be adopted.
  useEffect(() => {
    userEdited.current = false
  }, [value])

  // Sync external value changes (e.g. loading a different note) into the editor.
  useEffect(() => {
    if (!editor) return
    // Never overwrite local edits with a late-arriving server value.
    if (userEdited.current) return
    const current = editor.getJSON().content ?? []
    const incoming = JSON.stringify(value ?? [])
    if (JSON.stringify(current) !== incoming) {
      // emitUpdate:false so adopting server content does not mark the editor
      // dirty, otherwise this sync would block the next legitimate sync.
      editor.commands.setContent(
        value && value.length ? ({ type: 'doc', content: value } as any) : '',
        { emitUpdate: false },
      )
    }
  }, [editor, value])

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
            { label: '• List', cmd: () => editor.chain().focus().toggleBulletList().run(), active: editor.isActive('bulletList') },
            { label: '☑ Todo', cmd: () => editor.chain().focus().toggleTaskList().run(), active: editor.isActive('taskList') },
            { label: '“ ”', cmd: () => editor.chain().focus().toggleBlockquote().run(), active: editor.isActive('blockquote') },
          ].map((b) => (
            <button
              key={b.label}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault()
                b.cmd()
              }}
              className={cn(
                'rounded px-2 py-1 text-xs font-medium transition-colors',
                b.active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground',
              )}
            >
              {b.label}
            </button>
          ))}
          <div className="ml-auto flex items-center gap-1">
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault()
                editor.chain().focus().undo().run()
              }}
              disabled={!editor.can().undo()}
              className="rounded px-2 py-1 text-xs text-muted-foreground hover:bg-accent disabled:opacity-40"
            >
              Undo
            </button>
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault()
                editor.chain().focus().redo().run()
              }}
              disabled={!editor.can().redo()}
              className="rounded px-2 py-1 text-xs text-muted-foreground hover:bg-accent disabled:opacity-40"
            >
              Redo
            </button>
          </div>
        </div>
      )}
      <EditorContent editor={editor} />
      {placeholder && !editor.isEmpty && null}
    </div>
  )
}