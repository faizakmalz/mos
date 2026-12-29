import { buildDocxBufferFromTiptap } from './docx-serializer'

describe('buildDocxBufferFromTiptap', () => {
  it('builds a valid PK zip docx archive from empty content', async () => {
    const buf = await buildDocxBufferFromTiptap('Blank', [])
    expect(buf.length).toBeGreaterThan(100)
    expect(buf[0]).toBe(0x50)
    expect(buf[1]).toBe(0x4b)
  })

  it('embeds headings, rich text, tables, callouts, and signature blocks', async () => {
    const buf = await buildDocxBufferFromTiptap('Corporate Contract', [
      {
        type: 'heading',
        attrs: { level: 1, textAlign: 'center' },
        content: [{ type: 'text', text: 'PERJANJIAN KERJASAMA' }],
      },
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'Nilai Kontrak: ', marks: [{ type: 'bold' }] },
          { type: 'text', text: 'Rp 250.000.000', marks: [{ type: 'underline' }] },
        ],
      },
      {
        type: 'callout',
        attrs: { variant: 'info' },
        content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Catatan Penting' }] }],
      },
      {
        type: 'table',
        content: [
          {
            type: 'tableRow',
            content: [
              { type: 'tableHeader', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Termin' }] }] },
              { type: 'tableHeader', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Nilai' }] }] },
            ],
          },
          {
            type: 'tableRow',
            content: [
              { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'DP 30%' }] }] },
              { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Rp 75.000.000' }] }] },
            ],
          },
        ],
      },
      {
        type: 'signatureBlock',
        attrs: { leftRole: 'Klien', leftName: 'Budi', rightRole: 'Vendor', rightName: 'Sari' },
      },
    ])

    // Verify PK header and presence of text inside compressed/uncompressed OOXML zip
    expect(buf[0]).toBe(0x50)
    expect(buf[1]).toBe(0x4b)
    const { unzipSync } = await import('fflate')
    const unzipped = unzipSync(new Uint8Array(buf))
    const xml = Buffer.from(unzipped['word/document.xml']).toString('utf8')
    expect(xml).toContain('PERJANJIAN KERJASAMA')
    expect(xml).toContain('Rp 250.000.000')
    expect(xml).toContain('Catatan Penting')
    expect(xml).toContain('DP 30%')
    expect(xml).toContain('Budi')
  })

  it('writes OOXML header and footer XML when docHeaderFooter metadata is present', async () => {
    const buf = await buildDocxBufferFromTiptap('With Header Footer', [
      {
        type: 'docHeaderFooter',
        attrs: {
          headerText: 'PT Maju Bersama · Rahasia',
          footerText: 'Dokumen Resmi',
          showPageNumbers: true,
        },
      },
      { type: 'paragraph', content: [{ type: 'text', text: 'Body paragraph' }] },
    ])

    const { unzipSync } = await import('fflate')
    const unzipped = unzipSync(new Uint8Array(buf))
    const allXml = Object.entries(unzipped)
      .filter(([k]) => /word\/(header|footer).*\.xml$/.test(k))
      .map(([, v]) => Buffer.from(v).toString('utf8'))
      .join('\n')

    expect(allXml).toContain('PT Maju Bersama')
    expect(allXml).toContain('Dokumen Resmi')
    const bodyXml = Buffer.from(unzipped['word/document.xml']).toString('utf8')
    expect(bodyXml).toContain('Body paragraph')
    expect(bodyXml).not.toContain('PT Maju Bersama')
  })

  it('embeds wrapped images with OOXML floating wrapSquare', async () => {
    const png1x1 =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
    const buf = await buildDocxBufferFromTiptap('Image Wrap', [
      {
        type: 'image',
        attrs: { src: png1x1, wrapMode: 'wrap-left', width: 240 },
      },
      { type: 'paragraph', content: [{ type: 'text', text: 'Wrapped paragraph beside photo' }] },
    ])

    const { unzipSync } = await import('fflate')
    const unzipped = unzipSync(new Uint8Array(buf))
    expect(Object.keys(unzipped).some((k) => /^word\/media\/.+\.png$/.test(k))).toBe(true)
    const docXml = Buffer.from(unzipped['word/document.xml']).toString('utf8')
    expect(docXml).toContain('wrapSquare')
    expect(docXml).toContain('Wrapped paragraph beside photo')
  })

  it('embeds behind-text and in-front images with wrapNone and behindDoc attributes', async () => {
    const png1x1 =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
    const buf = await buildDocxBufferFromTiptap('Image Layers', [
      {
        type: 'image',
        attrs: { src: png1x1, wrapMode: 'behind-text', width: 200, posX: 40, posY: 20 },
      },
      {
        type: 'image',
        attrs: { src: png1x1, wrapMode: 'in-front', width: 140, posX: 100, posY: 10 },
      },
      { type: 'paragraph', content: [{ type: 'text', text: 'Layered text' }] },
    ])

    const { unzipSync } = await import('fflate')
    const unzipped = unzipSync(new Uint8Array(buf))
    const docXml = Buffer.from(unzipped['word/document.xml']).toString('utf8')
    expect(docXml).toContain('wrapNone')
    expect(docXml).toContain('behindDoc="1"')
    expect(docXml).toContain('behindDoc="0"')
  })
})
