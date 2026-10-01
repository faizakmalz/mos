'use client'
import { useEffect, useRef } from 'react'
import { createUniver, LocaleType, mergeLocales } from '@univerjs/presets'
import { UniverSheetsCorePreset } from '@univerjs/preset-sheets-core'
import { UniverSheetsAdvancedPreset } from '@univerjs/preset-sheets-advanced'
import UniverPresetSheetsCoreEnUS from '@univerjs/preset-sheets-core/locales/en-US'
import UniverPresetSheetsAdvancedEnUS from '@univerjs/preset-sheets-advanced/locales/en-US'

import '@univerjs/preset-sheets-core/lib/index.css'
import '@univerjs/preset-sheets-advanced/lib/index.css'
import { xlsxBufferToSnapshot, snapshotToXlsxBlob } from '@/lib/xlsx-convert'

let univerAPI: any = null

/** Try Univer-server exchange first, fall back to local SheetJS conversion. */
async function importToSnapshot(buffer: ArrayBuffer): Promise<any | null> {
  if (!buffer || buffer.byteLength === 0) {
    return xlsxBufferToSnapshot(buffer)
  }
  // Skip facade if no Univer server (it always 404s)
  // try facade first for forward-compat
  if (univerAPI?.importXLSXToSnapshotAsync) {
    try {
      const file = new File([buffer], 'sheet.xlsx', {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      })
      const snap = await univerAPI.importXLSXToSnapshotAsync(file)
      if (snap) return snap
    } catch {
      /* no Univer server configured — use local conversion */
    }
  }
  return xlsxBufferToSnapshot(buffer)
}

export async function saveCurrentWorkbook(): Promise<File> {
  await whenReady()
  if (!univerAPI) {
    throw new Error('Spreadsheet is still loading. Please wait a moment and try again.')
  }
  const workbook = univerAPI.getActiveWorkbook()
  if (!workbook) {
    throw new Error('No active spreadsheet found. Please reopen the document.')
  }

  // Use workbook.save() (recommended over deprecated getSnapshot)
  const snapshot = workbook.save()
  if (!snapshot) {
    throw new Error('Could not read spreadsheet data. Please try again.')
  }

  // Try Univer-server exchange (requires backend)
  if (univerAPI.exportXLSXBySnapshotAsync) {
    try {
      const result = await univerAPI.exportXLSXBySnapshotAsync(snapshot)
      if (result) {
        const blob = result instanceof Blob ? result : new Blob([result])
        return new File([blob], 'sheet.xlsx', {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        })
      }
    } catch {
      /* no Univer server configured — use local conversion */
    }
  }

  // SheetJS fallback: convert snapshot -> xlsx bytes
  const blob = await snapshotToXlsxBlob(snapshot)
  if (!blob || blob.size === 0) {
    throw new Error('Export produced an empty file. Please try again.')
  }
  return new File([blob], 'sheet.xlsx', {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}

export function setCurrentWorkbookBuffer(buffer: ArrayBuffer) {
  currentBuffer = buffer
}

let currentBuffer: ArrayBuffer | null = null
let readyResolvers: Array<() => void> = []
let readyFlag = false
/** Bumped on every unmount so stale saves abort instead of hanging. */
let readyGeneration = 0
function whenReady(): Promise<void> {
  if (readyFlag) return Promise.resolve()
  const generation = readyGeneration
  return new Promise((resolve) => {
    readyResolvers.push(() => {
      // If the component unmounted while waiting, resolve anyway so the
      // caller fails fast with "not ready" instead of hanging forever.
      void generation
      resolve()
    })
  })
}
function markReady() {
  readyFlag = true
  readyResolvers.forEach((r) => r())
  readyResolvers = []
}
function resetReady() {
  readyGeneration += 1
  readyFlag = false
  // Settle any pending waiters so they fail fast instead of hanging.
  readyResolvers.forEach((r) => r())
  readyResolvers = []
}

export function XlsxUniver({ buffer, editable = true }: { buffer: ArrayBuffer; editable?: boolean }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const editableRef = useRef(editable)
  editableRef.current = editable

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    let disposed = false

    // Create the Univer instance (only once per mount).
    const { univer, univerAPI: api } = createUniver({
      locale: LocaleType.EN_US,
      locales: {
        [LocaleType.EN_US]: mergeLocales(UniverPresetSheetsCoreEnUS, UniverPresetSheetsAdvancedEnUS),
      },
      presets: [
        UniverSheetsCorePreset({ container }),
        UniverSheetsAdvancedPreset(),
      ],
    })
    univerAPI = api
    if (typeof window !== 'undefined') {
      ;(window as any).__univerAPI = api
      ;(window as any).__saveWb = saveCurrentWorkbook
    }
    currentBuffer = buffer

    // Read-only mode: hide editing affordances.
    if (!editableRef.current) {
      try {
        univerAPI.setEditable?.(false)
      } catch {
        /* noop */
      }
    }

    // Load the xlsx buffer into a workbook.
    const load = async () => {
      let loaded = false
      try {
        const snapshot = await importToSnapshot(currentBuffer!)
        if (snapshot) {
          await api.createWorkbook(snapshot)
          loaded = true
        }
      } catch (e) {
        console.error('[xlsx] import failed', e)
      } finally {
        if (!loaded && !disposed) {
          try {
            await api.createWorkbook({})
          } catch {
            /* noop */
          }
        }
        if (!disposed) markReady()
      }
    }
    load()

    return () => {
      disposed = true
      resetReady()
      univerAPI = null
      try {
        univer?.dispose?.()
      } catch {
        /* noop */
      }
    }
  }, [buffer])

  return <div ref={containerRef} className="h-[70vh] w-full overflow-hidden" />
}