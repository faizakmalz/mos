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

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let univerAPI: any = null

async function importToSnapshot(buffer: ArrayBuffer): Promise<Record<string, unknown> | null> {
  if (!buffer || buffer.byteLength === 0) {
    return (await xlsxBufferToSnapshot(buffer)) as unknown as Record<string, unknown>
  }
  return (await xlsxBufferToSnapshot(buffer)) as unknown as Record<string, unknown>
}

export function getActiveWorkbookSnapshot(): Record<string, unknown> | null {
  if (!univerAPI) return null
  const workbook = univerAPI.getActiveWorkbook?.()
  if (!workbook) return null
  return (workbook.save?.() ?? null) as Record<string, unknown> | null
}

export async function saveCurrentWorkbook(): Promise<File> {
  await whenReady()
  if (!univerAPI) {
    throw new Error('Spreadsheet masih memuat. Tunggu sebentar lalu coba lagi.')
  }
  const workbook = univerAPI.getActiveWorkbook()
  if (!workbook) {
    throw new Error('Workbook aktif tidak ditemukan.')
  }

  const snapshot = workbook.save()
  if (!snapshot) {
    throw new Error('Gagal membaca data spreadsheet.')
  }

  const blob = await snapshotToXlsxBlob(snapshot)
  if (!blob || blob.size === 0) {
    throw new Error('Hasil ekspor spreadsheet kosong.')
  }
  return new File([blob], 'sheet.xlsx', {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}

let readyResolvers: Array<() => void> = []
let readyFlag = false
let readyGeneration = 0

function whenReady(): Promise<void> {
  if (readyFlag) return Promise.resolve()
  const generation = readyGeneration
  return new Promise((resolve) => {
    readyResolvers.push(() => {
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
  readyResolvers.forEach((r) => r())
  readyResolvers = []
}

interface XlsxUniverProps {
  /** Changes only when opening another doc or restoring/discarding a local draft. */
  loadKey: string
  buffer: ArrayBuffer | null
  initialSnapshot?: Record<string, unknown> | null
  editable?: boolean
  onSnapshotDirty?: (snapshot: Record<string, unknown>) => void
  className?: string
}

export function XlsxUniver({
  loadKey,
  buffer,
  initialSnapshot,
  editable = true,
  onSnapshotDirty,
  className = 'h-full w-full overflow-hidden',
}: XlsxUniverProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const editableRef = useRef(editable)
  editableRef.current = editable
  const onDirtyRef = useRef(onSnapshotDirty)
  onDirtyRef.current = onSnapshotDirty
  const bufferRef = useRef(buffer)
  bufferRef.current = buffer
  const initialSnapshotRef = useRef(initialSnapshot)
  initialSnapshotRef.current = initialSnapshot

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    let disposed = false
    let hydrating = true
    let dirtyTimer: ReturnType<typeof setTimeout> | null = null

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
      ;(window as unknown as Record<string, unknown>).__univerAPI = api
      ;(window as unknown as Record<string, unknown>).__saveWb = saveCurrentWorkbook
    }

    if (!editableRef.current) {
      try {
        ;(api as unknown as { setEditable?: (v: boolean) => void }).setEditable?.(false)
      } catch {
        /* noop */
      }
    }

    const commandDisposable = api.addEvent?.(api.Event.CommandExecuted, (ev: { type?: number }) => {
      // CommandType.MUTATION === 2; ignore selection/UI scroll commands & initial hydration
      if (hydrating || disposed || !editableRef.current) return
      if (ev?.type !== 2) return
      if (dirtyTimer) clearTimeout(dirtyTimer)
      dirtyTimer = setTimeout(() => {
        if (disposed) return
        const snap = getActiveWorkbookSnapshot()
        if (snap) onDirtyRef.current?.(snap)
      }, 400)
    })

    const load = async () => {
      let loaded = false
      try {
        const snapshot =
          initialSnapshotRef.current ??
          (bufferRef.current ? await importToSnapshot(bufferRef.current) : null)
        if (snapshot && !disposed) {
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
        hydrating = false
        if (!disposed) markReady()
      }
    }
    void load()

    return () => {
      disposed = true
      if (dirtyTimer) clearTimeout(dirtyTimer)
      try {
        commandDisposable?.dispose?.()
      } catch {
        /* noop */
      }
      resetReady()
      univerAPI = null
      try {
        univer?.dispose?.()
      } catch {
        /* noop */
      }
    }
  }, [loadKey])

  return <div ref={containerRef} className={className} />
}
