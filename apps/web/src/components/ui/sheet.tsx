'use client'
import * as React from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface SheetProps {
  open: boolean
  onClose: () => void
  title?: React.ReactNode
  subtitle?: React.ReactNode
  children: React.ReactNode
  headerExtra?: React.ReactNode
  footer?: React.ReactNode
  className?: string
  /** Drawer width. */
  size?: 'sm' | 'md' | 'lg' | 'xl'
}

const widthClasses = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-3xl',
}

/**
 * Slide-over drawer (Jira-style). Anchored to the right side of the screen,
 * overlaying the content with a dimmed backdrop. Escape / backdrop click closes.
 */
export function Sheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  headerExtra,
  footer,
  className,
  size = 'md',
}: SheetProps) {
  React.useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} aria-hidden="true" />
      <div className="absolute inset-y-0 right-0 flex w-full flex-col bg-background shadow-xl animate-in slide-in-from-right fade-in-0 duration-200">
        <div
          className={cn(
            'ml-auto flex h-full w-full flex-col overflow-hidden',
            widthClasses[size],
            className,
          )}
        >
          <div className="flex items-start justify-between gap-4 border-b p-4">
            <div className="min-w-0 flex-1 space-y-1">
              {title && (
                <h2 className="truncate text-base font-semibold leading-tight">{title}</h2>
              )}
              {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
            </div>
            {headerExtra}
            <button
              onClick={onClose}
              aria-label="Close"
              className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4">{children}</div>

          {footer && (
            <div className="flex justify-end gap-2 border-t p-4">{footer}</div>
          )}
        </div>
      </div>
    </div>
  )
}