import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Footer,
  Header,
  HeadingLevel,
  HorizontalPositionAlign,
  HorizontalPositionRelativeFrom,
  ImageRun,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  TextWrappingSide,
  TextWrappingType,
  UnderlineType,
  VerticalPositionRelativeFrom,
  WidthType,
  type IParagraphOptions,
  type IRunOptions,
} from 'docx'

export interface TipTapNode {
  type?: string
  attrs?: Record<string, unknown>
  text?: string
  marks?: Array<{ type: string; attrs?: Record<string, unknown> }>
  content?: TipTapNode[]
}

const HEADING_MAP: Record<number, (typeof HeadingLevel)[keyof typeof HeadingLevel]> = {
  1: HeadingLevel.HEADING_1,
  2: HeadingLevel.HEADING_2,
  3: HeadingLevel.HEADING_3,
  4: HeadingLevel.HEADING_4,
}

const ALIGN_MAP: Record<string, (typeof AlignmentType)[keyof typeof AlignmentType]> = {
  left: AlignmentType.LEFT,
  center: AlignmentType.CENTER,
  right: AlignmentType.RIGHT,
  justify: AlignmentType.JUSTIFIED,
}

function normalizeHexColor(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined
  const hex = raw.trim().replace(/^#/, '')
  if (/^[0-9a-fA-F]{6}$/.test(hex)) return hex.toUpperCase()
  if (/^[0-9a-fA-F]{3}$/.test(hex)) {
    return hex
      .split('')
      .map((c) => c + c)
      .join('')
      .toUpperCase()
  }
  return undefined
}

function parseFontHalfPoints(raw: unknown): number | undefined {
  if (typeof raw === 'number' && Number.isFinite(raw)) return Math.round(raw * 2)
  if (typeof raw === 'string') {
    const num = parseFloat(raw.replace(/[^\d.]/g, ''))
    if (Number.isFinite(num) && num > 0) return Math.round(num * 2)
  }
  return undefined
}

function mapHighlightName(
  hex: string | undefined,
): 'yellow' | 'green' | 'cyan' | 'magenta' | 'blue' | 'red' | 'lightGray' | undefined {
  if (!hex) return undefined
  // Map common palette swatches cleanly for MS Word compatibility
  const map: Record<string, 'yellow' | 'green' | 'cyan' | 'magenta' | 'blue' | 'red' | 'lightGray'> = {
    FEF08A: 'yellow',
    FDE047: 'yellow',
    FFFF00: 'yellow',
    BBF7D0: 'green',
    A7F3D0: 'green',
    BAE6FD: 'cyan',
    BFDBFE: 'blue',
    FBCFE8: 'magenta',
    FECACA: 'red',
    E5E7EB: 'lightGray',
  }
  return map[hex] ?? 'yellow'
}

function buildRuns(nodes: TipTapNode[] | undefined, extraOpts?: Partial<IRunOptions>): Array<TextRun | ExternalHyperlink> {
  if (!nodes || !nodes.length) return [new TextRun('')]
  const runs: Array<TextRun | ExternalHyperlink> = []

  for (const node of nodes) {
    if (node.type === 'hardBreak') {
      runs.push(new TextRun({ break: 1 }))
      continue
    }
    if (node.type !== 'text') continue

    const text = node.text ?? ''
    const marks = node.marks ?? []
    const opts: Record<string, unknown> = { text, ...extraOpts }
    let linkHref: string | undefined

    for (const mark of marks) {
      if (mark.type === 'bold') opts.bold = true
      else if (mark.type === 'italic') opts.italics = true
      else if (mark.type === 'underline') opts.underline = { type: UnderlineType.SINGLE }
      else if (mark.type === 'strike') opts.strike = true
      else if (mark.type === 'subscript') opts.subScript = true
      else if (mark.type === 'superscript') opts.superScript = true
      else if (mark.type === 'code') {
        opts.font = 'Courier New'
        opts.shading = { type: ShadingType.CLEAR, fill: 'F1F5F9' }
      } else if (mark.type === 'textStyle') {
        const color = normalizeHexColor(mark.attrs?.color)
        if (color) opts.color = color
        const bg = normalizeHexColor(mark.attrs?.backgroundColor)
        if (bg) opts.shading = { type: ShadingType.CLEAR, fill: bg }
        if (typeof mark.attrs?.fontFamily === 'string' && mark.attrs.fontFamily.trim()) {
          opts.font = mark.attrs.fontFamily.split(',')[0].replace(/['"]/g, '').trim()
        }
        const halfPts = parseFontHalfPoints(mark.attrs?.fontSize)
        if (halfPts) opts.size = halfPts
      } else if (mark.type === 'highlight') {
        const hl = mapHighlightName(normalizeHexColor(mark.attrs?.color))
        opts.highlight = hl ?? 'yellow'
      } else if (mark.type === 'link' && typeof mark.attrs?.href === 'string') {
        linkHref = mark.attrs.href
        opts.style = 'Hyperlink'
        opts.color = '2563EB'
        opts.underline = { type: UnderlineType.SINGLE }
      }
    }

    const textRun = new TextRun(opts as unknown as IRunOptions)
    if (linkHref) {
      runs.push(
        new ExternalHyperlink({
          link: linkHref,
          children: [textRun],
        }),
      )
    } else {
      runs.push(textRun)
    }
  }

  return runs.length ? runs : [new TextRun('')]
}

function parseDataUrlImage(src: unknown): { data: Buffer; widthPx: number; heightPx: number } | null {
  if (typeof src !== 'string') return null
  const m = /^data:image\/(png|jpeg|jpg|gif);base64,(.+)$/i.exec(src.trim())
  if (!m) return null
  const data = Buffer.from(m[2], 'base64')
  if (!data.length) return null

  let naturalW = 320
  let naturalH = 220

  // PNG dimensions from IHDR chunk (bytes 16..23)
  if (data.length >= 24 && data[0] === 0x89 && data[1] === 0x50 && data[2] === 0x4e && data[3] === 0x47) {
    naturalW = data.readUInt32BE(16) || naturalW
    naturalH = data.readUInt32BE(20) || naturalH
  } else if (data.length >= 4 && data[0] === 0xff && data[1] === 0xd8) {
    // JPEG SOF0/SOF2 marker scan
    let i = 2
    while (i + 9 < data.length) {
      if (data[i] !== 0xff) break
      const marker = data[i + 1]
      const len = data.readUInt16BE(i + 2)
      if ((marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xc7)) {
        naturalH = data.readUInt16BE(i + 5) || naturalH
        naturalW = data.readUInt16BE(i + 7) || naturalW
        break
      }
      if (len < 2) break
      i += 2 + len
    }
  }

  return { data, widthPx: naturalW, heightPx: naturalH }
}

function paragraphAlignment(attrs?: Record<string, unknown>) {
  const align = typeof attrs?.textAlign === 'string' ? attrs.textAlign : undefined
  return align ? ALIGN_MAP[align] : undefined
}

function convertBlocks(nodes: TipTapNode[] | undefined, listContext?: { bullet?: number; ordered?: number }): Array<Paragraph | Table> {
  if (!nodes || !nodes.length) return []
  const output: Array<Paragraph | Table> = []

  for (const node of nodes) {
    const type = node.type ?? 'paragraph'
    if (type === 'docHeaderFooter') continue

    if (type === 'paragraph') {
      const pOpts: Record<string, unknown> = {
        children: buildRuns(node.content),
        alignment: paragraphAlignment(node.attrs),
        spacing: { after: 120, line: 276 },
      }
      if (listContext?.bullet !== undefined) {
        pOpts.bullet = { level: Math.min(listContext.bullet, 4) }
      } else if (listContext?.ordered !== undefined) {
        pOpts.numbering = { reference: 'mos-ordered-list', level: Math.min(listContext.ordered, 4) }
      }
      output.push(new Paragraph(pOpts as unknown as IParagraphOptions))
      continue
    }

    if (type === 'heading') {
      const rawLevel = Number(node.attrs?.level ?? 1)
      const level = Math.min(Math.max(rawLevel, 1), 4)
      output.push(
        new Paragraph({
          heading: HEADING_MAP[level],
          alignment: paragraphAlignment(node.attrs),
          children: buildRuns(node.content),
          spacing: { before: level === 1 ? 240 : 180, after: 100 },
        }),
      )
      continue
    }

    if (type === 'bulletList') {
      const nextLevel = (listContext?.bullet ?? -1) + 1
      for (const item of node.content ?? []) {
        output.push(...convertBlocks(item.content, { bullet: nextLevel }))
      }
      continue
    }

    if (type === 'orderedList') {
      const nextLevel = (listContext?.ordered ?? -1) + 1
      for (const item of node.content ?? []) {
        output.push(...convertBlocks(item.content, { ordered: nextLevel }))
      }
      continue
    }

    if (type === 'taskList') {
      for (const item of node.content ?? []) {
        const checked = Boolean(item.attrs?.checked)
        const prefix = new TextRun({ text: checked ? '☑ ' : '☐ ', bold: true })
        for (const child of item.content ?? []) {
          if (child.type === 'paragraph') {
            output.push(
              new Paragraph({
                children: [prefix, ...buildRuns(child.content)],
                spacing: { after: 80 },
                indent: { left: 360 },
              }),
            )
          } else {
            output.push(...convertBlocks([child]))
          }
        }
      }
      continue
    }

    if (type === 'blockquote' || type === 'callout') {
      const accentColor =
        type === 'callout' && node.attrs?.variant === 'warning'
          ? 'D97706'
          : type === 'callout' && node.attrs?.variant === 'success'
            ? '16A34A'
            : '4F46E5'
      const fillColor =
        type === 'callout' && node.attrs?.variant === 'warning'
          ? 'FEF3C7'
          : type === 'callout' && node.attrs?.variant === 'success'
            ? 'DCFCE7'
            : type === 'callout'
              ? 'EEF2FF'
              : 'F8FAFC'

      for (const child of node.content ?? []) {
        output.push(
          new Paragraph({
            children: buildRuns(child.content),
            indent: { left: 360, right: 240 },
            spacing: { before: 80, after: 80 },
            shading: { type: ShadingType.CLEAR, fill: fillColor },
            border: {
              left: { color: accentColor, style: BorderStyle.SINGLE, size: 18, space: 8 },
            },
          }),
        )
      }
      continue
    }

    if (type === 'codeBlock') {
      const rawText = (node.content ?? []).map((c) => c.text ?? '').join('')
      for (const line of rawText.split('\n')) {
        output.push(
          new Paragraph({
            children: [new TextRun({ text: line || ' ', font: 'Courier New', size: 20 })],
            shading: { type: ShadingType.CLEAR, fill: 'F1F5F9' },
            spacing: { after: 40 },
            indent: { left: 240, right: 240 },
          }),
        )
      }
      continue
    }

    if (type === 'horizontalRule') {
      output.push(
        new Paragraph({
          children: [],
          border: {
            bottom: { color: 'CBD5E1', style: BorderStyle.SINGLE, size: 6, space: 4 },
          },
          spacing: { before: 120, after: 120 },
        }),
      )
      continue
    }

    if (type === 'pageBreak') {
      output.push(new Paragraph({ children: [new PageBreak()] }))
      continue
    }

    if (type === 'image') {
      const img = parseDataUrlImage(node.attrs?.src)
      if (!img) continue
      const requestedW =
        typeof node.attrs?.width === 'number' && node.attrs.width > 0
          ? Math.min(620, node.attrs.width)
          : Math.min(480, img.widthPx)
      const ratio = img.widthPx > 0 ? img.heightPx / img.widthPx : 0.68
      const targetH = Math.max(40, Math.round(requestedW * ratio))
      const wrapMode = String(node.attrs?.wrapMode || 'break-center')
      const posX = typeof node.attrs?.posX === 'number' ? node.attrs.posX : 0
      const posY = typeof node.attrs?.posY === 'number' ? node.attrs.posY : 0

      let floating: Record<string, unknown> | undefined
      if (wrapMode === 'wrap-left' || wrapMode === 'wrap-right') {
        floating = {
          horizontalPosition: {
            relative: HorizontalPositionRelativeFrom.MARGIN,
            align:
              wrapMode === 'wrap-right'
                ? HorizontalPositionAlign.RIGHT
                : HorizontalPositionAlign.LEFT,
          },
          verticalPosition: {
            relative: VerticalPositionRelativeFrom.PARAGRAPH,
            offset: 0,
          },
          wrap: {
            type: TextWrappingType.SQUARE,
            side: wrapMode === 'wrap-right' ? TextWrappingSide.LEFT : TextWrappingSide.RIGHT,
          },
          margins: {
            top: 0,
            bottom: 90000,
            left: wrapMode === 'wrap-right' ? 180000 : 0,
            right: wrapMode === 'wrap-left' ? 180000 : 0,
          },
        }
      } else if (wrapMode === 'behind-text' || wrapMode === 'in-front') {
        floating = {
          horizontalPosition: {
            relative: HorizontalPositionRelativeFrom.MARGIN,
            offset: Math.round(posX * 9525),
          },
          verticalPosition: {
            relative: VerticalPositionRelativeFrom.PARAGRAPH,
            offset: Math.round(posY * 9525),
          },
          wrap: { type: TextWrappingType.NONE },
          behindDocument: wrapMode === 'behind-text',
          allowOverlap: true,
          zIndex: wrapMode === 'behind-text' ? 0 : 251658240,
        }
      }

      const isOverlay = wrapMode === 'behind-text' || wrapMode === 'in-front'
      output.push(
        new Paragraph({
          alignment: wrapMode === 'break-center' ? AlignmentType.CENTER : AlignmentType.LEFT,
          spacing: isOverlay ? { before: 0, after: 0 } : { after: 120 },
          children: [
            new ImageRun({
              data: img.data,
              transformation: { width: requestedW, height: targetH },
              ...(floating ? { floating: floating as never } : {}),
            }),
          ],
        }),
      )
      continue
    }

    if (type === 'table') {
      const rows: TableRow[] = []
      for (const rowNode of node.content ?? []) {
        if (rowNode.type !== 'tableRow') continue
        const cells: TableCell[] = []
        for (const cellNode of rowNode.content ?? []) {
          const isHeader = cellNode.type === 'tableHeader'
          const cellChildren = convertBlocks(cellNode.content)
          const bgHex = normalizeHexColor(cellNode.attrs?.backgroundColor) ?? (isHeader ? 'F1F5F9' : undefined)
          const colSpan = Number(cellNode.attrs?.colspan ?? 1)
          const rowSpan = Number(cellNode.attrs?.rowspan ?? 1)

          cells.push(
            new TableCell({
              children: cellChildren.length ? (cellChildren.filter((c): c is Paragraph => c instanceof Paragraph)) : [new Paragraph('')],
              columnSpan: colSpan > 1 ? colSpan : undefined,
              rowSpan: rowSpan > 1 ? rowSpan : undefined,
              shading: bgHex ? { type: ShadingType.CLEAR, fill: bgHex } : undefined,
              margins: { top: 80, bottom: 80, left: 120, right: 120 },
            }),
          )
        }
        if (cells.length) {
          rows.push(new TableRow({ children: cells, tableHeader: rowNode.content?.[0]?.type === 'tableHeader' }))
        }
      }
      if (rows.length) {
        output.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows,
          }),
        )
        output.push(new Paragraph({ children: [], spacing: { after: 100 } }))
      }
      continue
    }

    if (type === 'signatureBlock') {
      const leftLabel = String(node.attrs?.leftRole ?? 'Pihak Pertama')
      const leftName = String(node.attrs?.leftName ?? '( ............................ )')
      const rightLabel = String(node.attrs?.rightRole ?? 'Pihak Kedua')
      const rightName = String(node.attrs?.rightName ?? '( ............................ )')
      const noBorders = {
        top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
        bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
        left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
        right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      }
      output.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: [
                new TableCell({
                  borders: noBorders,
                  children: [
                    new Paragraph({ children: [new TextRun({ text: leftLabel, bold: true })], alignment: AlignmentType.CENTER }),
                    new Paragraph({ children: [], spacing: { before: 480 } }),
                    new Paragraph({ children: [new TextRun({ text: leftName, bold: true })], alignment: AlignmentType.CENTER }),
                  ],
                }),
                new TableCell({
                  borders: noBorders,
                  children: [
                    new Paragraph({ children: [new TextRun({ text: rightLabel, bold: true })], alignment: AlignmentType.CENTER }),
                    new Paragraph({ children: [], spacing: { before: 480 } }),
                    new Paragraph({ children: [new TextRun({ text: rightName, bold: true })], alignment: AlignmentType.CENTER }),
                  ],
                }),
              ],
            }),
          ],
        }),
      )
      continue
    }

    if (node.content?.length) {
      output.push(...convertBlocks(node.content, listContext))
    }
  }

  return output
}

/**
 * Serializes TipTap JSON blocks into a valid OOXML `.docx` Buffer.
 */
export async function buildDocxBufferFromTiptap(
  title: string,
  content?: Record<string, unknown>[] | null,
): Promise<Buffer> {
  const rawNodes = (content ?? []) as TipTapNode[]
  const hfNode = rawNodes.find((n) => n.type === 'docHeaderFooter')
  const headerText = typeof hfNode?.attrs?.headerText === 'string' ? hfNode.attrs.headerText.trim() : ''
  const footerText = typeof hfNode?.attrs?.footerText === 'string' ? hfNode.attrs.footerText.trim() : ''
  const showPageNumbers = hfNode?.attrs?.showPageNumbers === true

  const blocks = convertBlocks(rawNodes)
  const doc = new Document({
    title: title || 'Untitled document',
    numbering: {
      config: [
        {
          reference: 'mos-ordered-list',
          levels: [
            { level: 0, format: 'decimal', text: '%1.', alignment: AlignmentType.LEFT },
            { level: 1, format: 'lowerLetter', text: '%2.', alignment: AlignmentType.LEFT },
            { level: 2, format: 'lowerRoman', text: '%3.', alignment: AlignmentType.LEFT },
          ],
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 },
          },
        },
        ...(headerText
          ? {
              headers: {
                default: new Header({
                  children: [
                    new Paragraph({
                      children: [new TextRun({ text: headerText, size: 18, color: '64748B' })],
                      spacing: { after: 80 },
                    }),
                  ],
                }),
              },
            }
          : {}),
        ...(footerText || showPageNumbers
          ? {
              footers: {
                default: new Footer({
                  children: [
                    new Paragraph({
                      alignment: footerText ? AlignmentType.LEFT : AlignmentType.RIGHT,
                      children: [
                        ...(footerText
                          ? [new TextRun({ text: footerText + (showPageNumbers ? '   |   ' : ''), size: 18, color: '64748B' })]
                          : []),
                        ...(showPageNumbers
                          ? [
                              new TextRun({ text: 'Halaman ', size: 18, color: '64748B' }),
                              new TextRun({ children: [PageNumber.CURRENT], size: 18, color: '64748B' }),
                              new TextRun({ text: ' dari ', size: 18, color: '64748B' }),
                              new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 18, color: '64748B' }),
                            ]
                          : []),
                      ],
                    }),
                  ],
                }),
              },
            }
          : {}),
        children: blocks.length ? blocks : [new Paragraph({ children: [] })],
      },
    ],
  })

  return Packer.toBuffer(doc)
}
