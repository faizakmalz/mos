'use client'
import { useEffect, useRef, useState } from 'react'
import { renderAsync } from 'docx-preview'
import { Spinner } from '@/components/ui/spinner'
import { ErrorState } from '@/components/shared/error-state'

export function DocxViewer({ buffer }: { buffer: ArrayBuffer }) {
  const ref = useRef<HTMLDivElement>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<unknown>(null)

  useEffect(() => {
    const container = ref.current
    if (!container) return

    // Guards against a slow render from a previous buffer resolving after this
    // effect has re-run and writing stale content into the container.
    let cancelled = false

    setLoading(true)
    setError(null)
    // renderAsync appends, so the container has to be emptied between buffers or
    // switching documents stacks the old document above the new one.
    container.innerHTML = ''

    renderAsync(buffer, container, undefined, {
      className: 'docx',
      inWrapper: true,
      ignoreWidth: false,
      ignoreHeight: false,
      breakPages: true,
      experimental: false,
      useBase64URL: true,
    })
      .then(() => {
        if (cancelled) return
        setLoading(false)
      })
      .catch((err) => {
        if (cancelled) return
        setLoading(false)
        setError(err instanceof Error ? err : new Error('This document could not be previewed'))
      })

    return () => {
      cancelled = true
    }
  }, [buffer])

  if (error) {
    return <ErrorState error={error} title="Preview unavailable" />
  }

  return (
    // A Word page is white paper; keep the sheet white regardless of theme but
    // frame it with a themed border so it does not glare in dark mode.
    <div className="rounded-md border bg-muted/30 p-2">
      {loading && (
        <div className="flex justify-center py-16">
          <Spinner size="lg" />
        </div>
      )}
      <div ref={ref} className={loading ? 'hidden' : 'docx-preview max-h-[70vh] overflow-auto'} />
    </div>
  )
}

export function DocxLoading() {
  return (
    <div className="flex justify-center py-16">
      <Spinner size="lg" />
    </div>
  )
}