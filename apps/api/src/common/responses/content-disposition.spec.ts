import { contentDisposition } from './content-disposition'

/**
 * The filename used to be interpolated straight into Content-Disposition, so a
 * stored upload name containing CRLF could split the response headers.
 */
describe('contentDisposition', () => {
  it('builds a plain attachment header', () => {
    expect(contentDisposition('report.docx')).toBe(
      'attachment; filename="report.docx"; filename*=UTF-8\'\'report.docx',
    )
  })

  it('strips CR/LF so the header cannot be split', () => {
    const header = contentDisposition('evil\r\nX-Injected: 1\r\n.docx')
    expect(header).not.toMatch(/[\r\n]/)
  })

  it('strips other control characters', () => {
    const header = contentDisposition('a\u0000b\u0007c\u007f.docx')
    expect(header).toBe(
      'attachment; filename="abc.docx"; filename*=UTF-8\'\'abc.docx',
    )
  })

  it('neutralises quote and backslash, which would end the quoted-string early', () => {
    const header = contentDisposition('a"b\\c.docx')
    const quoted = /filename="([^"]*)"/.exec(header)?.[1] ?? ''
    expect(quoted).toBe('abc.docx')
  })

  it('flattens path separators so a download cannot suggest a path', () => {
    const header = contentDisposition('../../etc/passwd.docx')
    const quoted = /filename="([^"]*)"/.exec(header)?.[1] ?? ''
    expect(quoted).not.toContain('/')
    expect(quoted).not.toContain('\\')
  })

  it('keeps the real name in filename* for non-ASCII', () => {
    const header = contentDisposition('résumé.docx')
    expect(header).toContain("filename*=UTF-8''r%C3%A9sum%C3%A9.docx")
    // Fallback stays ASCII so legacy clients get something usable.
    expect(/filename="([^"]*)"/.exec(header)?.[1]).toBe('r_sum_.docx')
  })

  it('falls back to "download" for an empty or unusable name', () => {
    expect(contentDisposition('')).toContain('filename="download"')
    expect(contentDisposition('   ')).toContain('filename="download"')
  })

  it('escapes the RFC 5987 character set correctly', () => {
    const header = contentDisposition("a'b(c)*d.docx")
    expect(header).toContain('%27')
    expect(header).toContain('%28')
    expect(header).toContain('%2A')
  })
})