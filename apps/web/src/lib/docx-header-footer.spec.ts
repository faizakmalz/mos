import { describe, expect, it } from 'vitest'
import { zipSync } from 'fflate'
import { extractDocxHeaderFooter } from './docx-header-footer'

describe('extractDocxHeaderFooter', () => {
  it('extracts header, footer, and PAGE field from a docx zip archive', () => {
    const enc = new TextEncoder()
    const zip = zipSync({
      'word/document.xml': enc.encode('<w:document><w:body><w:p><w:r><w:t>Body</w:t></w:r></w:p></w:body></w:document>'),
      'word/header1.xml': enc.encode('<w:hdr><w:p><w:r><w:t>PT Contoh Indonesia</w:t></w:r></w:p></w:hdr>'),
      'word/footer1.xml': enc.encode('<w:ftr><w:p><w:r><w:t>Dokumen Internal</w:t></w:r><w:fldSimple w:instr=" PAGE "/></w:p></w:ftr>'),
    })

    const res = extractDocxHeaderFooter(zip.buffer.slice(zip.byteOffset, zip.byteOffset + zip.byteLength))
    expect(res.headerText).toBe('PT Contoh Indonesia')
    expect(res.footerText).toBe('Dokumen Internal')
    expect(res.showPageNumbers).toBe(true)
  })

  it('returns clean defaults on empty or non-zip buffers', () => {
    expect(extractDocxHeaderFooter(new ArrayBuffer(0))).toEqual({
      headerText: '',
      footerText: '',
      showPageNumbers: true,
    })
  })
})
