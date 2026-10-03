import { describe, expect, it } from 'vitest'
import { snapshotToXlsxBlob, xlsxBufferToSnapshot } from './xlsx-convert'

/**
 * Round-trip coverage for the SheetJS fallback that stands in for an Univer
 * Server. This is the real production path for xlsx save-back, and the roadmap
 * notes it is lossy (styles, merges, images, validations are dropped) -- these
 * tests pin down what it does and does not preserve.
 */

async function snapshotToBuffer(snapshot: unknown): Promise<ArrayBuffer> {
  const blob = await snapshotToXlsxBlob(snapshot as never)
  return blob.arrayBuffer()
}

function cellAt(snapshot: { sheets: Record<string, { cellData?: Record<number, Record<number, { v?: unknown }>> }> }, sheetIndex = 0): Record<number, Record<number, { v?: unknown }>> {
  const id = Object.keys(snapshot.sheets)[sheetIndex]
  return snapshot.sheets[id]?.cellData ?? {}
}

describe('snapshotToXlsxBlob', () => {
  it('produces a valid xlsx archive from an empty workbook', async () => {
    const buf = await snapshotToBuffer({ sheets: {} })
    const bytes = new Uint8Array(buf)
    // PK zip magic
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
    // A real Univer snapshot carries the computed value alongside the formula;
    // SheetJS drops a formula cell that has no cached value.
    const snapshot = {
      sheetOrder: ['sheet-0'],
      sheets: { 'sheet-0': { name: 'F', cellData: { 0: { 0: { v: 6, f: '=SUM(A1:A3)' } } } } },
    }

    const buf = await snapshotToBuffer(snapshot)
    const back = await xlsxBufferToSnapshot(buf)
    const cell = cellAt(back as never)['0']?.['0'] as { f?: string } | undefined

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

    expect(back.sheetOrder).toHaveLength(2)
    expect(back.sheets[back.sheetOrder[0]].name).toBe('One')
    expect(back.sheets[back.sheetOrder[1]].name).toBe('Two')
  })

  it('skips cells that hold neither a value nor a formula', async () => {
    const buf = await snapshotToBuffer({
      sheetOrder: ['sheet-0'],
      sheets: {
        'sheet-0': {
          name: 'Sparse',
          cellData: { 0: { 0: { v: 'kept' }, 1: {} } },
        },
      },
    })
    const back = await xlsxBufferToSnapshot(buf)
    const row = cellAt(back as never)['0']!
    expect(row['0']?.v).toBe('kept')
    expect(row['1']).toBeUndefined()
  })

  it('keeps a large row/column index addressable', async () => {
    const buf = await snapshotToBuffer({
      sheetOrder: ['sheet-0'],
      sheets: { 'sheet-0': { name: 'Big', cellData: { 9: { 4: { v: 'deep' } } } } },
    })
    const back = await xlsxBufferToSnapshot(buf)
    expect(cellAt(back as never)['9']?.['4']?.v).toBe('deep')
  })
})

describe('xlsxBufferToSnapshot', () => {
  it('always sizes the sheet with usable headroom for the grid', async () => {
    const buf = await snapshotToBuffer({
      sheetOrder: ['sheet-0'],
      sheets: { 'sheet-0': { name: 'S', cellData: { 0: { 0: { v: 1 } } } } },
    })
    const back = (await xlsxBufferToSnapshot(buf)) as never as {
      sheets: Record<string, { rowCount: number; columnCount: number }>
    }
    const sheet = back.sheets[Object.keys(back.sheets)[0]]
    expect(sheet.rowCount).toBeGreaterThanOrEqual(50)
    expect(sheet.columnCount).toBeGreaterThanOrEqual(20)
  })
})