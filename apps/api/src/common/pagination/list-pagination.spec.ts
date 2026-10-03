import {
  DEFAULT_LIMIT,
  MAX_LIMIT,
  applyPagination,
  resolvePagination,
} from './list-pagination'

describe('resolvePagination', () => {
  it('falls back to the default when nothing is supplied', () => {
    expect(resolvePagination(undefined, undefined)).toEqual({
      limit: DEFAULT_LIMIT,
      offset: 0,
    })
  })

  it('accepts numeric strings, as query params arrive', () => {
    expect(resolvePagination('25', '50')).toEqual({ limit: 25, offset: 50 })
  })

  it('clamps a limit above the maximum', () => {
    expect(resolvePagination('99999', '0').limit).toBe(MAX_LIMIT)
  })

  it.each([
    ['zero', '0'],
    ['negative', '-5'],
    ['non-numeric', 'abc'],
    ['NaN', 'NaN'],
    ['empty', ''],
  ])('falls back to the default for a %s limit', (_label, value) => {
    expect(resolvePagination(value, '0').limit).toBe(DEFAULT_LIMIT)
  })

  it.each([
    ['negative', '-1'],
    ['non-numeric', 'nope'],
  ])('normalises a %s offset to 0', (_label, value) => {
    expect(resolvePagination('10', value).offset).toBe(0)
  })

  it('truncates a fractional limit', () => {
    expect(resolvePagination('10.9', '0').limit).toBe(10)
  })
})

describe('applyPagination', () => {
  it('applies skip/take and returns the unpaginated total', async () => {
    const qb = {
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([[{ id: 1 }], 42]),
    }

    const result = await applyPagination(qb as never, { limit: 10, offset: 20 })

    expect(qb.skip).toHaveBeenCalledWith(20)
    expect(qb.take).toHaveBeenCalledWith(10)
    // Total must describe the whole table, not the page.
    expect(result).toEqual({ items: [{ id: 1 }], total: 42 })
  })
})