'use client'
import { useEffect, useState } from 'react'
import { Save } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'

interface XlsxEditorProps {
  buffer: ArrayBuffer
  onSave: (file: File) => void
  editable?: boolean
}

export function XlsxEditor({ buffer, onSave, editable = true }: XlsxEditorProps) {
  const [Comp, setComp] = useState<React.ComponentType<{ buffer: ArrayBuffer; editable?: boolean }> | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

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

  const handleSave = async () => {
    setSaving(true)
    setSaveError(null)
    try {
      const { saveCurrentWorkbook } = await import('./xlsx-univer')
      const file = await saveCurrentWorkbook()
      onSave(file)
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Could not save the spreadsheet. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  if (!Comp) {
    return (
      <div className="flex justify-center py-16">
        <Spinner size="lg" />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <Comp buffer={buffer} editable={editable} />
      {editable && (
        <div className="flex flex-col items-end gap-2">
          {saveError && <p className="text-sm text-destructive">{saveError}</p>}
          <div className="flex justify-end">
            <Button onClick={handleSave} disabled={saving}>
              <Save className="h-4 w-4 mr-1" /> {saving ? 'Saving...' : 'Save Spreadsheet'}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}