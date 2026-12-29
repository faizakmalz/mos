'use client'
import { useEffect, useState } from 'react'
import { Spinner } from '@/components/ui/spinner'

interface XlsxUniverComponentProps {
  loadKey: string
  buffer: ArrayBuffer | null
  initialSnapshot?: Record<string, unknown> | null
  editable?: boolean
  onSnapshotDirty?: (snapshot: Record<string, unknown>) => void
  className?: string
}

interface XlsxEditorProps {
  loadKey: string
  buffer: ArrayBuffer | null
  initialSnapshot?: Record<string, unknown> | null
  editable?: boolean
  onSnapshotDirty?: (snapshot: Record<string, unknown>) => void
  className?: string
}

export function XlsxEditor({
  loadKey,
  buffer,
  initialSnapshot,
  editable = true,
  onSnapshotDirty,
  className = 'h-full w-full',
}: XlsxEditorProps) {
  const [Comp, setComp] = useState<React.ComponentType<XlsxUniverComponentProps> | null>(null)

  useEffect(() => {
    let disposed = false
    import('./xlsx-univer').then((m) => {
      if (disposed) return
      setComp(() => m.XlsxUniver)
    })
    return () => {
      disposed = true
    }
  }, [])

  if (!Comp) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Spinner size="lg" />
      </div>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <Comp
        loadKey={loadKey}
        buffer={buffer}
        initialSnapshot={initialSnapshot}
        editable={editable}
        onSnapshotDirty={onSnapshotDirty}
        className={className}
      />
    </div>
  )
}
