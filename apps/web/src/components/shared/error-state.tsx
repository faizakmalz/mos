'use client'

import { AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { getApiErrorMessage } from '@/lib/api/error'

interface ErrorStateProps {
  error: unknown
  onRetry?: () => void
  title?: string
}

/**
 * Error state — shown when a query or action fails.
 * Per docs (forms.md): Standard: Error state.
 */
export function ErrorState({
  error,
  onRetry,
  title = 'Something went wrong',
}: ErrorStateProps) {
  const message = getApiErrorMessage(error)

  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-destructive/20 bg-destructive/5 p-8 text-center">
      <AlertCircle className="mb-3 h-8 w-8 text-destructive" aria-hidden="true" />
      <h3 className="text-sm font-semibold">{title}</h3>
      <p className="mt-1 text-sm text-muted-foreground max-w-sm">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}
