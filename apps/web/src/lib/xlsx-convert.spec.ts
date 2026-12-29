import { describe, expect, it } from 'vitest'
import { snapshotToXlsxBlob, xlsxBufferToSnapshot } from './xlsx-convert'

/**
 * Round-trip coverage for ExcelJS-backed Univer snapshot conversion.
 * Verifies values, formulas, sheets, rich styles, number formats, and merges.
 */

async function snapshotToBuffer(snapshot: unknown): Promise<ArrayBuffer> {
  const blob = await snapshotToXlsxBlob(snapshot as never)
  return blob.arrayBuffer()
}

function cellAt(
  snapshot: { sheets: Record<string, { cellData?: Record<number, Record<number, { v?: unknown; f?: string; s?: string }>> }> },
  sheetIndex = 0,
): Record<number, Record<number, { v?: unknown; f?: string; s?: string }>> {
  const id = Object.keys(snapshot.sheets)[sheetIndex]
  return snapshot.sheets[id]?.cellData ?? {}
}

describe('snapshotToXlsxBlob', () => {
  it('produces a valid xlsx archive from an empty workbook', async () => {
    const buf = await snapshotToBuffer({ sheets: {} })
    const bytes = new Uint8Array(buf)
    expect(bytes[0]).toBe(0x50)
    expect(bytes[1]).toBe(0x4b)
  })

  it('produces a valid xlsx for a null snapshot', async () => {
    const buf = await snapshotToBuffer(null)
    expect(new Uint8Array(buf).slice(0, 2)).toEqual(new Uint8Array([0x50, 0x4b]))
  })

  it('sets the spreadsheet content type on the blob', async () => {
    const blob = await snapshotToXlsxBlob({ sheets: {} } as never)
    expect(blob.type).toBe(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    )
  })
})

describe('xlsx -> snapshot -> xlsx round trip', () => {
  it('preserves a numeric cell value', async () => {
    const snapshot = {
      sheetOrder: ['sheet-0'],
      sheets: {
        'sheet-0': { name: 'Sheet1', cellData: { 0: { 0: { v: 42 } } } },
      },
    }

    const buf = await snapshotToBuffer(snapshot)
    const back = await xlsxBufferToSnapshot(buf, 'RoundTrip')

    expect(cellAt(back as never)['0']?.['0']?.v).toBe(42)
  })

  it('preserves text, booleans and negatives', async () => {
    const snapshot = {
      sheetOrder: ['sheet-0'],
      sheets: {
        'sheet-0': {
          name: 'Data',
          cellData: {
            0: { 0: { v: 'hello' }, 1: { v: true }, 2: { v: false }, 3: { v: -17.5 } },
          },
        },
      },
    }

    const buf = await snapshotToBuffer(snapshot)
    const back = await xlsxBufferToSnapshot(buf)
    const row = cellAt(back as never)['0']!

    expect(row['0']?.v).toBe('hello')
    expect(row['1']?.v).toBe(true)
    expect(row['2']?.v).toBe(false)
    expect(row['3']?.v).toBe(-17.5)
  })

  it('preserves a formula and normalises it to leading =', async () => {
    const snapshot = {
      sheetOrder: ['sheet-0'],
      sheets: { 'sheet-0': { name: 'F', cellData: { 0: { 0: { v: 6, f: '=SUM(A1:A3)' } } } } },
    }

    const buf = await snapshotToBuffer(snapshot)
    const back = await xlsxBufferToSnapshot(buf)
    const cell = cellAt(back as never)['0']?.['0']

    expect(cell?.f).toBe('=SUM(A1:A3)')
  })

  it('preserves the sheet name', async () => {
    const buf = await snapshotToBuffer({
      sheetOrder: ['sheet-0'],
      sheets: { 'sheet-0': { name: 'Quarterly Report', cellData: { 0: { 0: { v: 1 } } } } },
    })
    const back = await xlsxBufferToSnapshot(buf)
    const first = (back as never as { sheets: Record<string, { name?: string }> }).sheets[
      Object.keys((back as never as { sheets: Record<string, unknown> }).sheets)[0]
    ]
    expect(first?.name).toBe('Quarterly Report')
  })

  it('round-trips multiple sheets in order', async () => {
    const buf = await snapshotToBuffer({
      sheetOrder: ['sheet-0', 'sheet-1'],
      sheets: {
        'sheet-0': { name: 'One', cellData: { 0: { 0: { v: 1 } } } },
        'sheet-1': { name: 'Two', cellData: { 0: { 0: { v: 2 } } } },
      },
    })
    const back = (await xlsxBufferToSnapshot(buf)) as never as {
      sheetOrder: string[]
      sheets: Record<string, { name?: string }>
    }

    expect(back.sheetOrder.map((id) => back.sheets[id]?.name)).toEqual(['One', 'Two'])
  })

  it('preserves rich styles, number formats, and merged cells', async () => {
    const snapshot = {
      sheetOrder: ['sheet-0'],
      styles: {
        header: {
          bl: 1,
          bg: { rgb: '#4F46E5' },
          cl: { rgb: '#FFFFFF' },
          ht: 2,
          n: { pattern: '"Rp" #,##0' },
        },
      },
      sheets: {
        'sheet-0': {
          name: 'RAB',
          mergeData: [{ startRow: 0, endRow: 0, startColumn: 0, endColumn: 2 }],
          cellData: {
            0: { 0: { v: 1500000, s: 'header' } },
          },
        },
      },
    }

    const buf = await snapshotToBuffer(snapshot)
    const back = (await xlsxBufferToSnapshot(buf)) as never as {
      styles: Record<string, Record<string, unknown>>
      sheets: Record<
        string,
        {
          mergeData?: Array<{ startRow: number; endRow: number; startColumn: number; endColumn: number }>
          cellData?: Record<number, Record<number, { v?: unknown; s?: string }>>
        }
      >
    }

    const sh = back.sheets[Object.keys(back.sheets)[0]]
    expect(sh.mergeData).toEqual([{ startRow: 0, endRow: 0, startColumn: 0, endColumn: 2 }])
    const cell = sh.cellData?.[0]?.[0]
    expect(cell?.v).toBe(1500000)
    const style = cell?.s ? back.styles[cell.s] : undefined
    expect(style?.bl).toBe(1)
    expect((style?.bg as { rgb?: string } | undefined)?.rgb).toBe('#4F46E5')
    expect((style?.cl as { rgb?: string } | undefined)?.rgb).toBe('#FFFFFF')
    expect((style?.n as { pattern?: string } | undefined)?.pattern).toBe('"Rp" #,##0')
  })
})
