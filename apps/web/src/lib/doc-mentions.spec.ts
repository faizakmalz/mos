import { describe, expect, it } from 'vitest'
import {
  extractMentionedDocIds,
  formatDocMentionToken,
  formatPlainDescriptionPreview,
  parseDocMentions,
} from './doc-mentions'
import { computeDatePlusDays, formatIdr, getTemplatesForMode } from './project-templates'

const DOC_A = '11111111-1111-4111-8111-111111111111'
const DOC_B = '22222222-2222-4222-8222-222222222222'

describe('doc-mentions helpers', () => {
  it('formats and parses multiple doc mentions inside description text', () => {
    const tokenA = formatDocMentionToken({ id: DOC_A, title: 'SOP | Konten [Final]' })
    const text = `Lihat ${tokenA} dan [[doc:${DOC_B}|RAB Proyek]] sebelum kickoff.`
    const segments = parseDocMentions(text)

    expect(segments).toEqual([
      { kind: 'text', value: 'Lihat ' },
      { kind: 'doc', id: DOC_A, title: 'SOP Konten Final' },
      { kind: 'text', value: ' dan ' },
      { kind: 'doc', id: DOC_B, title: 'RAB Proyek' },
      { kind: 'text', value: ' sebelum kickoff.' },
    ])
    expect(extractMentionedDocIds(text)).toEqual([DOC_A, DOC_B])
    expect(formatPlainDescriptionPreview(text)).toBe(
      'Lihat @SOP Konten Final dan @RAB Proyek sebelum kickoff.',
    )
  })

  it('deduplicates repeated doc mentions in extractMentionedDocIds', () => {
    const text = `[[doc:${DOC_A}|Brief]] ulang [[doc:${DOC_A}|Brief]]`
    expect(extractMentionedDocIds(text)).toEqual([DOC_A])
  })
})

describe('project-templates helpers', () => {
  it('returns mode-specific presets plus blank template', () => {
    const tax = getTemplatesForMode('tax')
    expect(tax.some((t) => t.id === 'blank')).toBe(true)
    expect(tax.some((t) => t.id === 'tax-monthly')).toBe(true)
    expect(tax.some((t) => t.id === 'construction-renovation')).toBe(false)

    const construction = getTemplatesForMode('construction')
    expect(construction.some((t) => t.suggestStarterRabDoc)).toBe(true)
  })

  it('formats IDR and computes ISO due date offsets cleanly', () => {
    expect(formatIdr(250000000)).toContain('250')
    expect(computeDatePlusDays('2026-01-10', 5)).toBe('2026-01-15')
  })
})
