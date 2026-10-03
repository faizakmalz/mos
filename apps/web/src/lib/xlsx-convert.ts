/**
 * Client-side xlsx <-> Univer snapshot conversion using SheetJS.
 * Used as a fallback when no Univer server (universer-api) is configured —
 * Univer's own exchange client requires a backend for import/export.
 */
import type { IWorkbookData, IWorksheetData, ICellData } from '@univerjs/core'

function emptySheet(id: string, name: string): IWorksheetData {
  return {
    id,
    name,
    rowCount: 100,
    columnCount: 20,
    cellData: {},
    rowData: {},
    columnData: {},
    defaultColumnWidth: 100,
    defaultRowHeight: 24,
  } as IWorksheetData
}

/** xlsx bytes -> Univer IWorkbookData snapshot. */
export async function xlsxBufferToSnapshot(buffer: ArrayBuffer, name = 'Workbook'): Promise<IWorkbookData> {
  const XLSX = await import('xlsx')
  const wb = XLSX.read(new Uint8Array(buffer), { type: 'array', cellFormula: true })
  const sheetIdByIndex: string[] = []
  const sheets: Record<string, IWorksheetData> = {}

  wb.SheetNames.forEach((sheetName, idx) => {
    const id = `sheet-${idx}`
    sheetIdByIndex.push(id)
    const ws = wb.Sheets[sheetName]
    const sheet = emptySheet(id, sheetName)
    if (!ws) {
      sheets[id] = sheet
      return
    }
    const ref = ws['!ref'] ?? 'A1'
    const range = XLSX.utils.decode_range(ref)
    let maxRow = 0
    let maxCol = 0
    for (let r = range.s.r; r <= range.e.r; r++) {
      for (let c = range.s.c; c <= range.e.c; c++) {
        const addr = XLSX.utils.encode_cell({ r, c })
        const sc = ws[addr] as { v?: unknown; t?: string; f?: string; w?: string } | undefined
        if (!sc || sc.v === undefined || sc.v === null) continue
        let value: unknown = sc.v
        if (sc.t === 'd') value = sc.w ?? String(sc.v)
        const cell: ICellData = { v: value as never }
        if (sc.f) cell.f = `=${sc.f}`
        ;(sheet.cellData![r] ??= {})[c] = cell
        if (r > maxRow) maxRow = r
        if (c > maxCol) maxCol = c
      }
    }
    sheet.rowCount = Math.max(maxRow + 5, 50)
    sheet.columnCount = Math.max(maxCol + 3, 20)
    // column widths
    if (ws['!cols']) {
      ws['!cols'].forEach((colDef: { width?: number; wpx?: number }, c) => {
        const px = colDef?.wpx ?? (colDef?.width ? colDef.width * 7 : undefined)
        if (px) ((sheet.columnData ??= {})[c] ??= {}).w = Math.min(Math.max(px, 40), 400)
      })
    }
    sheets[id] = sheet
  })

  return {
    id: `workbook-${Date.now()}`,
    name,
    appVersion: '',
    styles: {},
    sheetOrder: sheetIdByIndex,
    sheets,
    resources: [],
  } as unknown as IWorkbookData
}

type SnapshotLike = {
  sheetOrder?: string[]
  sheets: Record<string, { name?: string; cellData?: Record<number, Record<number, ICellData>> }>
}

/** Univer snapshot -> xlsx bytes. */
export async function snapshotToXlsxBlob(snapshot: SnapshotLike | null | undefined): Promise<Blob> {
  const XLSX = await import('xlsx')
  const out = XLSX.utils.book_new()

  const sheets = snapshot?.sheets ?? {}
  const order = snapshot?.sheetOrder?.length
    ? snapshot.sheetOrder.filter((id) => sheets[id])
    : Object.keys(sheets)

  // An xlsx cannot contain zero sheets, and SheetJS throws "Workbook is empty".
  // A snapshot with no sheets is still a legitimate thing to save (an empty
  // workbook the user never edited), so emit a single blank sheet rather than
  // failing the save.
  if (order.length === 0) {
    XLSX.utils.book_append_sheet(out, XLSX.utils.aoa_to_sheet([[]]), 'Sheet1')
  }

  order.forEach((id, idx) => {
    const sh = sheets[id]
    const ws: Record<string, unknown> = {}
    let maxRow = 0
    let maxCol = 0
    const cellData = sh.cellData ?? {}
    for (const rowKey of Object.keys(cellData)) {
      const r = Number(rowKey)
      const cols = cellData[r] ?? {}
      for (const colKey of Object.keys(cols)) {
        const c = Number(colKey)
        const uc = cols[c] as { v?: unknown; f?: string } | undefined
        if (!uc) continue
        if (uc.v === undefined && !uc.f) continue
        const addr = XLSX.utils.encode_cell({ r, c })
        const sc: Record<string, unknown> = {}
        const v = uc.v
        if (typeof v === 'number') sc.t = 'n'
        else if (typeof v === 'boolean') sc.t = 'b'
        else if (v instanceof Date) sc.t = 'd'
        else sc.t = 's'
        if (v !== undefined) sc.v = v instanceof Date ? (v as Date).toISOString() : v
        if (uc.f) sc.f = String(uc.f).replace(/^=/, '')
        ws[addr] = sc
        if (r > maxRow) maxRow = r
        if (c > maxCol) maxCol = c
      }
    }
    ws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(maxRow, 0), c: Math.max(maxCol, 0) } })
    XLSX.utils.book_append_sheet(out, ws as never, sh.name?.slice(0, 31) || `Sheet${idx + 1}`)
  })

  const bytes = XLSX.write(out, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer
  return new Blob([bytes], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}

