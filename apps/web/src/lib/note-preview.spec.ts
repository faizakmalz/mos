import { describe, expect, it } from 'vitest'
import { extractNotePreview } from './note-preview'

describe('extractNotePreview', () => {
  it('returns empty string for null or empty blocks', () => {
    expect(extractNotePreview(null)).toBe('')
    expect(extractNotePreview([])).toBe('')
  })

  it('extracts text across paragraphs, bullet lists, and task items cleanly', () => {
    const preview = extractNotePreview([
      {
        type: 'heading',
        content: [{ type: 'text', text: 'Keputusan Kickoff' }],
      },
      {
        type: 'paragraph',
        content: [{ type: 'text', text: 'Target go-live awal bulan depan.' }],
      },
      {
        type: 'taskList',
        content: [
          {
            type: 'taskItem',
            checked: true,
            content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Finalisasi brief' }] }],
          },
          {
            type: 'taskItem',
            checked: false,
            content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Kirim desain' }] }],
          },
        ],
      },
    ])

    expect(preview).toBe(
      'Keputusan Kickoff · Target go-live awal bulan depan. · [x] Finalisasi brief [ ] Kirim desain',
    )
  })

  it('truncates long previews with an ellipsis', () => {
    const longText = 'A'.repeat(180)
    const preview = extractNotePreview(
      [{ type: 'paragraph', content: [{ type: 'text', text: longText }] }],
      50,
    )
    expect(preview.length).toBeLessThanOrEqual(50)
    expect(preview.endsWith('…')).toBe(true)
  })
})
