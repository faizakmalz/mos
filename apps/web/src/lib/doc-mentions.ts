/**
 * Portable inline document mention helpers (`[[doc:<uuid>|<title>]]`) used in
 * project and task descriptions so rich clickable doc links work cleanly with
 * plain Postgres `text` columns.
 */

export type DocMentionSegment =
  | { kind: 'text'; value: string }
  | { kind: 'doc'; id: string; title: string }

const MENTION_REGEX = /\[\[doc:([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})\|([^\]]+)\]\]/g

export function formatDocMentionToken(doc: { id: string; title: string }): string {
  const safeTitle = (doc.title || 'Dokumen').replace(/[|[\]]/g, ' ').replace(/\s+/g, ' ').trim() || 'Dokumen'
  return `[[doc:${doc.id}|${safeTitle}]]`
}

export function parseDocMentions(text: string): DocMentionSegment[] {
  if (!text) return []
  const segments: DocMentionSegment[] = []
  let lastIndex = 0
  const regex = new RegExp(MENTION_REGEX.source, 'g')
  let match: RegExpExecArray | null
  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ kind: 'text', value: text.slice(lastIndex, match.index) })
    }
    segments.push({ kind: 'doc', id: match[1], title: match[2].trim() })
    lastIndex = regex.lastIndex
  }
  if (lastIndex < text.length) {
    segments.push({ kind: 'text', value: text.slice(lastIndex) })
  }
  return segments
}

export function extractMentionedDocIds(text?: string | null): string[] {
  if (!text) return []
  const ids = new Set<string>()
  for (const seg of parseDocMentions(text)) {
    if (seg.kind === 'doc') ids.add(seg.id)
  }
  return Array.from(ids)
}

export function formatPlainDescriptionPreview(text?: string | null): string {
  if (!text) return ''
  return parseDocMentions(text)
    .map((seg) => (seg.kind === 'doc' ? `@${seg.title}` : seg.value))
    .join('')
}
