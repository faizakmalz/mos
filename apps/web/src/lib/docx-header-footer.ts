import { unzipSync } from 'fflate'

export interface DocHeaderFooterData {
  headerText: string
  footerText: string
  showPageNumbers: boolean
}

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
}

function extractParagraphTextFromXml(xml: string): { text: string; hasPageField: boolean } {
  const hasPageField = /\b(PAGE|NUMPAGES)\b/.test(xml)
  // Split by </w:p> so separate header/footer lines stay readable
  const pChunks = xml.split(/<\/w:p>/i)
  const lines: string[] = []
  for (const chunk of pChunks) {
    const tokens: string[] = []
    const regex = /<w:t[^>]*>([\s\S]*?)<\/w:t>/gi
    let m: RegExpExecArray | null
    while ((m = regex.exec(chunk)) !== null) {
      tokens.push(decodeXmlEntities(m[1]))
    }
    const line = tokens.join('').trim()
    if (line && !/^Halaman\s*\d*\s*(dari)?\s*\d*$/i.test(line)) {
      lines.push(line)
    }
  }
  return { text: lines.join(' · '), hasPageField }
}

/**
 * Extracts Header & Footer text (and page number field detection) from a `.docx` buffer.
 * Mammoth skips `word/header*.xml` and `word/footer*.xml`, so we read them directly from the zip.
 */
export function extractDocxHeaderFooter(buffer: ArrayBuffer): DocHeaderFooterData {
  const empty: DocHeaderFooterData = { headerText: '', footerText: '', showPageNumbers: true }
  if (!buffer || buffer.byteLength === 0) return empty

  try {
    const files = unzipSync(new Uint8Array(buffer))
    const headerNames = Object.keys(files)
      .filter((k) => /^word\/header\d*\.xml$/i.test(k))
      .sort()
    const footerNames = Object.keys(files)
      .filter((k) => /^word\/footer\d*\.xml$/i.test(k))
      .sort()

    const decoder = new TextDecoder('utf-8')
    let headerText = ''
    let footerText = ''
    let showPageNumbers = footerNames.length === 0 ? true : false

    for (const name of headerNames) {
      const parsed = extractParagraphTextFromXml(decoder.decode(files[name]))
      if (parsed.text) {
        headerText = parsed.text
        break
      }
    }

    for (const name of footerNames) {
      const parsed = extractParagraphTextFromXml(decoder.decode(files[name]))
      if (parsed.hasPageField) showPageNumbers = true
      if (parsed.text && !footerText) {
        footerText = parsed.text
      }
    }

    return { headerText, footerText, showPageNumbers }
  } catch {
    return empty
  }
}
