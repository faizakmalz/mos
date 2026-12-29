import type { NoteBlock } from './api/notes'

function collectBlockText(node: NoteBlock, parts: string[]): void {
  if (typeof node.text === 'string' && node.text.trim()) {
    parts.push(node.text.trim())
  }
  if (Array.isArray(node.content)) {
    const subParts: string[] = []
    for (const child of node.content) {
      collectBlockText(child, subParts)
    }
    const joined = subParts.join(' ').replace(/\s+/g, ' ').trim()
    if (joined) {
      if (node.type === 'taskItem') {
        parts.push(`${node.checked ? '[x]' : '[ ]'} ${joined}`)
      } else if (node.type === 'listItem') {
        parts.push(`• ${joined}`)
      } else {
        parts.push(joined)
      }
    }
  }
}

/**
 * Extracts a concise plain-text preview from TipTap `NoteBlock[]` content
 * for pinned note cards on the project operational birdview.
 */
export function extractNotePreview(
  blocks?: NoteBlock[] | null,
  maxLength = 140,
): string {
  if (!Array.isArray(blocks) || blocks.length === 0) return ''
  const lines: string[] = []
  for (const block of blocks) {
    collectBlockText(block, lines)
    if (lines.join(' · ').length >= maxLength + 40) break
  }
  const combined = lines.join(' · ').replace(/\s+/g, ' ').trim()
  if (!combined) return ''
  if (combined.length <= maxLength) return combined
  return `${combined.slice(0, maxLength - 1).trimEnd()}…`
}
