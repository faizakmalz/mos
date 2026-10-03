import { describe, expect, it } from 'vitest'
import { MAX_UPLOAD_BYTES, formatBytes, validateDocUpload } from './upload'

/**
 * The original check was `file.name.endsWith('.xlsx')`, which is case
 * sensitive: REPORT.XLSX was classified as a docx and stored under the wrong
 * document type. Reverting this fix reproduced that against the real API.
 */

function makeFile(name: string, opts: { size?: number; type?: string } = {}): File {
  const size = opts.size ?? 1024
  return {
    name,
    size,
    type: opts.type ?? 'application/octet-stream',
  } as File
}

const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
const XLSX_MIME =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

describe('validateDocUpload', () => {
  it('classifies a .docx', () => {
    const result = validateDocUpload(makeFile('report.docx', { type: DOCX_MIME }))
    expect(result).toEqual({ ok: true, kind: 'docx', title: 'report' })
  })

  it('classifies a .xlsx', () => {
    const result = validateDocUpload(makeFile('sheet.xlsx', { type: XLSX_MIME }))
    expect(result).toEqual({ ok: true, kind: 'xlsx', title: 'sheet' })
  })

  it.each([
    ['REPORT.XLSX', 'xlsx'],
    ['Report.Docx', 'docx'],
    ['MIXED.XlSx', 'xlsx'],
  ])('classifies %s case-insensitively as %s', (name, kind) => {
    const result = validateDocUpload(makeFile(name))
    expect(result.ok).toBe(true)
    expect(result.ok && result.kind).toBe(kind)
  })

  it('strips only the final extension from the title', () => {
    const result = validateDocUpload(makeFile('Q3.2026.report.xlsx'))
    expect(result.ok && result.title).toBe('Q3.2026.report')
  })

  it.each(['notes.txt', 'archive.zip', 'image.png', 'noextension', 'docx.txt'])(
    'rejects %s',
    (name) => {
      const result = validateDocUpload(makeFile(name))
      expect(result.ok).toBe(false)
      expect(result.ok === false && result.error).toMatch(/docx|xlsx/i)
    },
  )

  it('rejects a file over the size limit', () => {
    const result = validateDocUpload(
      makeFile('big.xlsx', { size: MAX_UPLOAD_BYTES + 1, type: XLSX_MIME }),
    )
    expect(result.ok).toBe(false)
    expect(result.ok === false && result.error).toMatch(/maximum file size/i)
  })

  it('accepts a file exactly at the size limit', () => {
    const result = validateDocUpload(
      makeFile('edge.xlsx', { size: MAX_UPLOAD_BYTES, type: XLSX_MIME }),
    )
    expect(result.ok).toBe(true)
  })

  it('rejects an empty file', () => {
    const result = validateDocUpload(makeFile('empty.docx', { size: 0 }))
    expect(result.ok).toBe(false)
    expect(result.ok === false && result.error).toMatch(/empty/i)
  })

  it('rejects an unexpected MIME type', () => {
    const result = validateDocUpload(makeFile('fake.docx', { type: 'text/html' }))
    expect(result.ok).toBe(false)
    expect(result.ok === false && result.error).toMatch(/not a Word or Excel file/i)
  })

  it.each(['application/zip', 'application/octet-stream', ''])(
    'tolerates the generic MIME %s that some environments report',
    (type) => {
      const result = validateDocUpload(makeFile('sheet.xlsx', { type }))
      expect(result.ok).toBe(true)
    },
  )

  it('checks the extension before the size, so a wrong file type reads clearly', () => {
    const result = validateDocUpload(makeFile('huge.txt', { size: MAX_UPLOAD_BYTES * 2 }))
    expect(result.ok === false && result.error).toMatch(/docx and \.xlsx/)
  })
})

describe('formatBytes', () => {
  it.each([
    [512, '512 B'],
    [2048, '2.0 KB'],
    [5 * 1024 * 1024, '5.0 MB'],
  ])('formats %i as %s', (bytes, expected) => {
    expect(formatBytes(bytes)).toBe(expected)
  })
})