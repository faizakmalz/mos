'use client'
import * as React from 'react'
import { X, AlertTriangle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from './button'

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
  /** Warn user before closing via backdrop click or Escape when drafts are unsaved. */
  hasUnsavedChanges?: boolean
}

const widthClasses = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-3xl',
}

/**
 * Slide-over side-peek drawer anchored to the right side of the screen,
 * leaving the underlying board/schedule visible behind a dimmed backdrop.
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
  hasUnsavedChanges = false,
}: SheetProps) {
  const [confirmClose, setConfirmClose] = React.useState(false)

  const requestClose = React.useCallback(() => {
    if (hasUnsavedChanges) {
      setConfirmClose(true)
      return
    }
    setConfirmClose(false)
    onClose()
  }, [hasUnsavedChanges, onClose])

  React.useEffect(() => {
    if (!open) {
      setConfirmClose(false)
      return
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') requestClose()
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, requestClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50">
      <div
        className="absolute inset-0 bg-black/45 backdrop-blur-[1px] transition-opacity"
        onClick={requestClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          'absolute inset-y-0 right-0 flex h-full w-full flex-col overflow-hidden border-l bg-background shadow-2xl animate-in slide-in-from-right fade-in-0 duration-200',
          widthClasses[size],
          className,
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b p-4">
          <div className="min-w-0 flex-1 space-y-1">
            {title && (
              <h2 className="truncate text-base font-semibold leading-tight">{title}</h2>
            )}
            {subtitle && <p className="text-xs text-muted-foreground truncate">{subtitle}</p>}
          </div>
          {headerExtra}
          <button
            type="button"
            onClick={requestClose}
            aria-label="Close"
            className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {confirmClose && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-amber-50 px-4 py-2.5 text-xs text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
            <span className="flex items-center gap-1.5 font-medium">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              Ada perubahan teks/draft yang belum disimpan. Tutup panel?
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 text-xs"
                onClick={() => setConfirmClose(false)}
              >
                Lanjut Edit
              </Button>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                className="h-7 text-xs"
                onClick={() => {
                  setConfirmClose(false)
                  onClose()
                }}
              >
                Buang &amp; Tutup
              </Button>
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4">{children}</div>

        {footer && (
          <div className="flex justify-end gap-2 border-t p-4">{footer}</div>
        )}
      </div>
    </div>
  )
}
