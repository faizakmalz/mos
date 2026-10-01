'use client'
import * as React from 'react'
import { MoreHorizontal } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface DropdownItem {
  label: string
  onSelect?: () => void
  danger?: boolean
  disabled?: boolean
}

export interface DropdownMenuProps {
  trigger?: React.ReactNode
  items?: DropdownItem[]
  align?: 'left' | 'right'
  className?: string
}

/**
 * Minimal dropdown menu primitive — toggled by a trigger (default "⋯" icon button).
 * Closes on item select, outside click, and Escape.
 */
export function DropdownMenu({
  trigger,
  items = [],
  align = 'right',
  className,
}: DropdownMenuProps) {
  const [open, setOpen] = React.useState(false)
  const ref = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    if (!open) return
    const onDocClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDocClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={ref} className={cn('relative inline-block', className)}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          setOpen((o) => !o)
        }}
        aria-haspopup="menu"
        aria-expanded={open}
        className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
      >
        {trigger ?? <MoreHorizontal className="h-4 w-4" />}
      </button>

      {open && (
        <div
          role="menu"
          className={cn(
            'absolute z-50 mt-1 min-w-[160px] rounded-md border bg-background p-1 shadow-lg animate-in fade-in-0 zoom-in-95',
            align === 'right' ? 'right-0' : 'left-0',
          )}
        >
          {items.map((item, i) => (
            <button
              key={i}
              role="menuitem"
              disabled={item.disabled}
              onClick={(e) => {
                e.stopPropagation()
                item.onSelect?.()
                setOpen(false)
              }}
              className={cn(
                'flex w-full items-center rounded-sm px-2 py-1.5 text-left text-sm transition-colors',
                'disabled:pointer-events-none disabled:opacity-50',
                item.danger
                  ? 'text-destructive hover:bg-destructive/10'
                  : 'text-foreground hover:bg-accent',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}