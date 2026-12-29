import { describe, expect, it } from 'vitest'
import { resolveDraftAlignment } from './doc-drafts'

describe('resolveDraftAlignment', () => {
  it('returns none when no local draft exists', () => {
    expect(resolveDraftAlignment(null, 3)).toBe('none')
    expect(resolveDraftAlignment(undefined, 1)).toBe('none')
  })

  it('returns aligned when draft baseVersion matches server version', () => {
    expect(resolveDraftAlignment({ baseVersion: 4 }, 4)).toBe('aligned')
  })

  it('returns conflict when server version advanced past draft baseVersion', () => {
    expect(resolveDraftAlignment({ baseVersion: 2 }, 3)).toBe('conflict')
  })
})
