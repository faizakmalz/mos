'use client'

import { Dialog } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import type { DocPageSetup, MarginPreset, PaperSize } from '@/lib/doc-drafts'

export function DocxPageSetupDialog({
  open,
  onClose,
  value,
  onChange,
}: {
  open: boolean
  onClose: () => void
  value: DocPageSetup
  onChange: (next: DocPageSetup) => void
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Pengaturan Halaman (Page Setup)"
      size="sm"
      footer={<Button onClick={onClose}>Selesai</Button>}
    >
      <div className="space-y-4 text-sm">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">Mode Tampilan</p>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: 'Kertas (Pages)', pageless: false },
              { label: 'Tanpa Batas (Pageless)', pageless: true },
            ].map((m) => (
              <button
                key={m.label}
                type="button"
                onClick={() => onChange({ ...value, pageless: m.pageless })}
                className={`rounded-md border px-3 py-2 text-left text-xs font-medium transition-colors ${
                  value.pageless === m.pageless
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'hover:bg-accent'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">Ukuran Kertas</p>
          <div className="grid grid-cols-2 gap-2">
            {([
              { id: 'a4', label: 'A4 (210 × 297 mm)' },
              { id: 'letter', label: 'Letter (216 × 279 mm)' },
            ] as Array<{ id: PaperSize; label: string }>).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onChange({ ...value, paperSize: p.id, pageless: false })}
                className={`rounded-md border px-3 py-2 text-left text-xs font-medium transition-colors ${
                  value.paperSize === p.id && !value.pageless
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'hover:bg-accent'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">Margin Halaman</p>
          <div className="grid grid-cols-3 gap-2">
            {([
              { id: 'narrow', label: 'Sempit (1.27 cm)' },
              { id: 'normal', label: 'Normal (2.54 cm)' },
              { id: 'wide', label: 'Lebar (3.8 cm)' },
            ] as Array<{ id: MarginPreset; label: string }>).map((mg) => (
              <button
                key={mg.id}
                type="button"
                onClick={() => onChange({ ...value, margins: mg.id })}
                className={`rounded-md border px-2.5 py-2 text-center text-xs font-medium transition-colors ${
                  value.margins === mg.id
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'hover:bg-accent'
                }`}
              >
                {mg.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </Dialog>
  )
}
