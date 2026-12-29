/**
 * Client-side `.xlsx` <-> Univer `IWorkbookData` converter backed by ExcelJS.
 * Preserves values, formulas, fonts, colors, fills, alignments, borders,
 * number formats (`numFmt`), column widths, row heights, merges, and freeze panes.
 */
import type { IWorkbookData, IWorksheetData, ICellData, IStyleData } from '@univerjs/core'

function emptySheet(id: string, name: string): IWorksheetData {
  return {
    id,
    name,
    rowCount: 100,
    columnCount: 20,
    cellData: {},
    rowData: {},
    columnData: {},
    mergeData: [],
    defaultColumnWidth: 110,
    defaultRowHeight: 24,
  } as unknown as IWorksheetData
}

function argbToHex(argb: unknown): string | undefined {
  if (typeof argb !== 'string') return undefined
  const clean = argb.trim().replace(/^#/, '')
  if (/^[0-9a-fA-F]{8}$/.test(clean)) {
    if (clean.slice(0, 2).toUpperCase() === '00') return undefined
    return `#${clean.slice(2).toUpperCase()}`
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `#${clean.toUpperCase()}`
  }
  return undefined
}

function hexToArgb(hex: unknown): string | undefined {
  if (typeof hex !== 'string') return undefined
  const clean = hex.trim().replace(/^#/, '')
  if (/^[0-9a-fA-F]{6}$/.test(clean)) return `FF${clean.toUpperCase()}`
  if (/^[0-9a-fA-F]{8}$/.test(clean)) return clean.toUpperCase()
  return undefined
}

function mapHAlignToUniver(h: unknown): number | undefined {
  if (h === 'left') return 1
  if (h === 'center') return 2
  if (h === 'right') return 3
  return undefined
}

function mapHAlignToExcel(ht: unknown): 'left' | 'center' | 'right' | undefined {
  if (ht === 1) return 'left'
  if (ht === 2) return 'center'
  if (ht === 3) return 'right'
  return undefined
}

function mapVAlignToUniver(v: unknown): number | undefined {
  if (v === 'top') return 1
  if (v === 'middle') return 2
  if (v === 'bottom') return 3
  return undefined
}

function mapVAlignToExcel(vt: unknown): 'top' | 'middle' | 'bottom' | undefined {
  if (vt === 1) return 'top'
  if (vt === 2) return 'middle'
  if (vt === 3) return 'bottom'
  return undefined
}

function decodeColRef(colStr: string): number {
  let n = 0
  for (let i = 0; i < colStr.length; i++) {
    n = n * 26 + (colStr.charCodeAt(i) - 64)
  }
  return n - 1
}

function parseA1Range(ref: string): { startRow: number; endRow: number; startColumn: number; endColumn: number } | null {
  const m = /^([A-Z]+)(\d+):([A-Z]+)(\d+)$/i.exec(ref.trim())
  if (!m) return null
  return {
    startColumn: decodeColRef(m[1].toUpperCase()),
    startRow: Number(m[2]) - 1,
    endColumn: decodeColRef(m[3].toUpperCase()),
    endRow: Number(m[4]) - 1,
  }
}

function buildUniverStyleFromExcelCell(cell: {
  font?: { name?: string; size?: number; bold?: boolean; italic?: boolean; underline?: unknown; strike?: boolean; color?: { argb?: string } }
  fill?: { type?: string; pattern?: string; fgColor?: { argb?: string } }
  alignment?: { horizontal?: string; vertical?: string; wrapText?: boolean }
  border?: Record<string, { style?: string; color?: { argb?: string } }>
  numFmt?: string
}): Record<string, unknown> | null {
  const style: Record<string, unknown> = {}

  if (cell.font) {
    if (cell.font.name) style.ff = cell.font.name
    if (cell.font.size) style.fs = cell.font.size
    if (cell.font.bold) style.bl = 1
    if (cell.font.italic) style.it = 1
    if (cell.font.underline) style.ul = { s: 1 }
    if (cell.font.strike) style.st = { s: 1 }
    const fg = argbToHex(cell.font.color?.argb)
    if (fg) style.cl = { rgb: fg }
  }

  if (cell.fill && cell.fill.type === 'pattern' && cell.fill.pattern && cell.fill.pattern !== 'none') {
    const bg = argbToHex(cell.fill.fgColor?.argb)
    if (bg) style.bg = { rgb: bg }
  }

  if (cell.alignment) {
    const ht = mapHAlignToUniver(cell.alignment.horizontal)
    if (ht) style.ht = ht
    const vt = mapVAlignToUniver(cell.alignment.vertical)
    if (vt) style.vt = vt
    if (cell.alignment.wrapText) style.tb = 3
  }

  if (cell.border) {
    const bd: Record<string, { s: number; cl: { rgb: string } }> = {}
    for (const [side, key] of [
      ['top', 't'],
      ['bottom', 'b'],
      ['left', 'l'],
      ['right', 'r'],
    ] as const) {
      const b = cell.border[side]
      if (b && b.style) {
        bd[key] = { s: 1, cl: { rgb: argbToHex(b.color?.argb) ?? '#CBD5E1' } }
      }
    }
    if (Object.keys(bd).length) style.bd = bd
  }

  if (cell.numFmt && cell.numFmt !== 'General') {
    style.n = { pattern: cell.numFmt }
  }

  return Object.keys(style).length ? style : null
}

async function sheetJsFallbackSnapshot(buffer: ArrayBuffer, name: string): Promise<IWorkbookData> {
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
        if (!sc || (sc.v === undefined && !sc.f)) continue
        let value: unknown = sc.v
        if (sc.t === 'd') value = sc.w ?? String(sc.v)
        const cell: ICellData = {}
        if (value !== undefined && value !== null) cell.v = value as never
        if (sc.f) cell.f = `=${sc.f}`
        ;(sheet.cellData![r] ??= {})[c] = cell
        if (r > maxRow) maxRow = r
        if (c > maxCol) maxCol = c
      }
    }
    sheet.rowCount = Math.max(maxRow + 15, 60)
    sheet.columnCount = Math.max(maxCol + 5, 20)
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

/** xlsx bytes -> Univer IWorkbookData snapshot (style + merge + formula aware). */
export async function xlsxBufferToSnapshot(buffer: ArrayBuffer, name = 'Workbook'): Promise<IWorkbookData> {
  if (!buffer || buffer.byteLength === 0) {
    const sheet = emptySheet('sheet-0', 'Sheet1')
    return {
      id: `workbook-${Date.now()}`,
      name,
      appVersion: '',
      styles: {},
      sheetOrder: ['sheet-0'],
      sheets: { 'sheet-0': sheet },
      resources: [],
    } as unknown as IWorkbookData
  }

  try {
    const ExcelJSModule = await import('exceljs')
    const ExcelJS = (ExcelJSModule.default ?? ExcelJSModule) as typeof import('exceljs')
    const wb = new ExcelJS.Workbook()
    await wb.xlsx.load(buffer)

    const sheetIdByIndex: string[] = []
    const sheets: Record<string, IWorksheetData> = {}
    const styles: Record<string, IStyleData> = {}
    const styleKeyToId = new Map<string, string>()

    const registerStyle = (styleObj: Record<string, unknown> | null): string | undefined => {
      if (!styleObj) return undefined
      const key = JSON.stringify(styleObj)
      const existing = styleKeyToId.get(key)
      if (existing) return existing
      const id = `s-${styleKeyToId.size}`
      styleKeyToId.set(key, id)
      styles[id] = styleObj as IStyleData
      return id
    }

    wb.worksheets.forEach((ws, idx) => {
      const id = `sheet-${idx}`
      sheetIdByIndex.push(id)
      const sheet = emptySheet(id, ws.name || `Sheet${idx + 1}`)
      let maxRow = 0
      let maxCol = 0

      // Column widths
      ws.columns?.forEach((col, cIdx) => {
        if (col?.width) {
          ;((sheet.columnData ??= {})[cIdx] ??= {}).w = Math.min(Math.max(Math.round(col.width * 7.5), 40), 480)
        }
      })

      // Freeze panes
      const firstView = ws.views?.[0] as { state?: string; xSplit?: number; ySplit?: number } | undefined
      if (firstView?.state === 'frozen' && ((firstView.xSplit ?? 0) > 0 || (firstView.ySplit ?? 0) > 0)) {
        const xSplit = firstView.xSplit ?? 0
        const ySplit = firstView.ySplit ?? 0
        ;(sheet as unknown as { freeze?: Record<string, number> }).freeze = {
          xSplit,
          ySplit,
          startRow: ySplit,
          startColumn: xSplit,
        }
      }

      // Merges
      const rawMerges: string[] = (ws.model as { merges?: string[] } | undefined)?.merges ?? []
      const mergeData = rawMerges
        .map(parseA1Range)
        .filter((m): m is NonNullable<typeof m> => m !== null)
      if (mergeData.length) {
        ;(sheet as unknown as { mergeData: typeof mergeData }).mergeData = mergeData
      }

      ws.eachRow({ includeEmpty: false }, (row, rowNumber) => {
        const r = rowNumber - 1
        if (row.height) {
          ;((sheet.rowData ??= {})[r] ??= {}).h = Math.min(Math.max(Math.round(row.height * 1.333), 18), 320)
        }

        row.eachCell({ includeEmpty: false }, (cell, colNumber) => {
          const c = colNumber - 1
          const rawVal = cell.value
          const styleId = registerStyle(buildUniverStyleFromExcelCell(cell as never))

          const uc: ICellData = {}
          if (styleId) uc.s = styleId

          if (rawVal !== null && rawVal !== undefined && typeof rawVal === 'object' && 'formula' in rawVal) {
            const formulaObj = rawVal as { formula: string; result?: unknown }
            uc.f = formulaObj.formula.startsWith('=') ? formulaObj.formula : `=${formulaObj.formula}`
            if (formulaObj.result !== undefined && formulaObj.result !== null) {
              uc.v = formulaObj.result as never
            }
          } else if (rawVal !== null && rawVal !== undefined && typeof rawVal === 'object' && 'richText' in rawVal) {
            const rt = rawVal as { richText: Array<{ text?: string }> }
            uc.v = rt.richText.map((part) => part.text ?? '').join('')
          } else if (rawVal instanceof Date) {
            uc.v = rawVal.toISOString()
          } else if (rawVal !== null && rawVal !== undefined) {
            uc.v = rawVal as never
          }

          if (uc.v === undefined && !uc.f && !uc.s) return
          ;(sheet.cellData![r] ??= {})[c] = uc
          if (r > maxRow) maxRow = r
          if (c > maxCol) maxCol = c
        })
      })

      sheet.rowCount = Math.max(maxRow + 20, 60)
      sheet.columnCount = Math.max(maxCol + 5, 20)
      sheets[id] = sheet
    })

    if (!sheetIdByIndex.length) {
      sheetIdByIndex.push('sheet-0')
      sheets['sheet-0'] = emptySheet('sheet-0', 'Sheet1')
    }

    return {
      id: `workbook-${Date.now()}`,
      name,
      appVersion: '',
      styles,
      sheetOrder: sheetIdByIndex,
      sheets,
      resources: [],
    } as unknown as IWorkbookData
  } catch {
    return sheetJsFallbackSnapshot(buffer, name)
  }
}

type SnapshotSheetLike = {
  name?: string
  cellData?: Record<number, Record<number, ICellData>>
  columnData?: Record<number, { w?: number }>
  rowData?: Record<number, { h?: number }>
  mergeData?: Array<{ startRow: number; endRow: number; startColumn: number; endColumn: number }>
  freeze?: { xSplit?: number; ySplit?: number }
}

type SnapshotLike = {
  sheetOrder?: string[]
  styles?: Record<string, Record<string, unknown>>
  sheets: Record<string, SnapshotSheetLike>
}

function applyUniverStyleToExcelCell(
  excelCell: import('exceljs').Cell,
  style: Record<string, unknown> | undefined,
) {
  if (!style) return

  const font: Record<string, unknown> = {}
  if (typeof style.ff === 'string' && style.ff) font.name = style.ff
  if (typeof style.fs === 'number' && style.fs > 0) font.size = style.fs
  if (style.bl === 1) font.bold = true
  if (style.it === 1) font.italic = true
  if ((style.ul as { s?: number } | undefined)?.s === 1) font.underline = true
  if ((style.st as { s?: number } | undefined)?.s === 1) font.strike = true
  const clRgb = (style.cl as { rgb?: string } | undefined)?.rgb
  const fgArgb = hexToArgb(clRgb)
  if (fgArgb) font.color = { argb: fgArgb }
  if (Object.keys(font).length) excelCell.font = font as unknown as Partial<import('exceljs').Font>

  const bgRgb = (style.bg as { rgb?: string } | undefined)?.rgb
  const bgArgb = hexToArgb(bgRgb)
  if (bgArgb) {
    excelCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: bgArgb },
    }
  }

  const align: Record<string, unknown> = {}
  const h = mapHAlignToExcel(style.ht)
  if (h) align.horizontal = h
  const v = mapVAlignToExcel(style.vt)
  if (v) align.vertical = v
  if (style.tb === 3) align.wrapText = true
  if (Object.keys(align).length) excelCell.alignment = align as unknown as Partial<import('exceljs').Alignment>

  const bd = style.bd as Record<string, { s?: number; cl?: { rgb?: string } }> | undefined
  if (bd) {
    const excelBd: Record<string, { style: 'thin'; color?: { argb: string } }> = {}
    for (const [uSide, eSide] of [
      ['t', 'top'],
      ['b', 'bottom'],
      ['l', 'left'],
      ['r', 'right'],
    ] as const) {
      if (bd[uSide]?.s) {
        const bArgb = hexToArgb(bd[uSide]?.cl?.rgb)
        excelBd[eSide] = bArgb ? { style: 'thin', color: { argb: bArgb } } : { style: 'thin' }
      }
    }
    if (Object.keys(excelBd).length) excelCell.border = excelBd
  }

  const numFmt = (style.n as { pattern?: string } | undefined)?.pattern
  if (numFmt) excelCell.numFmt = numFmt
}

/** Univer snapshot -> rich `.xlsx` Blob via ExcelJS. */
export async function snapshotToXlsxBlob(snapshot: SnapshotLike | null | undefined): Promise<Blob> {
  const ExcelJSModule = await import('exceljs')
  const ExcelJS = (ExcelJSModule.default ?? ExcelJSModule) as typeof import('exceljs')
  const wb = new ExcelJS.Workbook()

  const sheets = snapshot?.sheets ?? {}
  const globalStyles = snapshot?.styles ?? {}
  const order = snapshot?.sheetOrder?.length
    ? snapshot.sheetOrder.filter((id) => sheets[id])
    : Object.keys(sheets)

  if (order.length === 0) {
    wb.addWorksheet('Sheet1')
  }

  order.forEach((id, idx) => {
    const sh = sheets[id]
    const ws = wb.addWorksheet((sh.name?.slice(0, 31) || `Sheet${idx + 1}`).replace(/[*?:\\/[\]]/g, ''))

    // Column widths
    if (sh.columnData) {
      for (const colKey of Object.keys(sh.columnData)) {
        const c = Number(colKey)
        const px = sh.columnData[c]?.w
        if (px && Number.isFinite(px)) {
          ws.getColumn(c + 1).width = Math.max(4, Math.round((px / 7.5) * 10) / 10)
        }
      }
    }

    // Freeze panes
    if (sh.freeze && ((sh.freeze.xSplit ?? 0) > 0 || (sh.freeze.ySplit ?? 0) > 0)) {
      ws.views = [
        {
          state: 'frozen',
          xSplit: sh.freeze.xSplit ?? 0,
          ySplit: sh.freeze.ySplit ?? 0,
        },
      ]
    }

    // Cells
    const cellData = sh.cellData ?? {}
    for (const rowKey of Object.keys(cellData)) {
      const r = Number(rowKey)
      const rowHeightPx = sh.rowData?.[r]?.h
      const excelRow = ws.getRow(r + 1)
      if (rowHeightPx && Number.isFinite(rowHeightPx)) {
        excelRow.height = Math.max(12, Math.round((rowHeightPx / 1.333) * 10) / 10)
      }

      const cols = cellData[r] ?? {}
      for (const colKey of Object.keys(cols)) {
        const c = Number(colKey)
        const uc = cols[c] as (ICellData & { f?: string; s?: string | Record<string, unknown> }) | undefined
        if (!uc) continue
        if (uc.v === undefined && !uc.f && !uc.s) continue

        const excelCell = excelRow.getCell(c + 1)
        if (uc.f) {
          const formula = String(uc.f).replace(/^=/, '')
          excelCell.value = uc.v !== undefined ? { formula, result: uc.v as never } : { formula }
        } else if (uc.v !== undefined) {
          const rawVal = uc.v as unknown
          excelCell.value = rawVal instanceof Date ? rawVal.toISOString() : (uc.v as never)
        }

        const resolvedStyle =
          typeof uc.s === 'string'
            ? globalStyles[uc.s]
            : (uc.s as Record<string, unknown> | undefined)
        applyUniverStyleToExcelCell(excelCell, resolvedStyle)
      }
    }

    // Merges
    if (sh.mergeData?.length) {
      for (const m of sh.mergeData) {
        try {
          ws.mergeCells(m.startRow + 1, m.startColumn + 1, m.endRow + 1, m.endColumn + 1)
        } catch {
          /* ignore overlapping merges */
        }
      }
    }
  })

  const bytes = await wb.xlsx.writeBuffer()
  return new Blob([bytes], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}
