'use client'
import { useEffect, useRef } from 'react'
import { renderAsync } from 'docx-preview'
import { Spinner } from '@/components/ui/spinner'

export function DocxViewer({ buffer }: { buffer: ArrayBuffer }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!ref.current) return
    renderAsync(buffer, ref.current, undefined, {
      className: 'docx',
      inWrapper: true,
      ignoreWidth: false,
      ignoreHeight: false,
      breakPages: true,
      experimental: false,
      useBase64URL: true,
    }).catch(() => {})
  }, [buffer])

  return (
    <div className="rounded-md border bg-white">
      <div ref={ref} className="max-h-[70vh] overflow-auto" />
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