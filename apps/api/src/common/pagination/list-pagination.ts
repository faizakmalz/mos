import type { SelectQueryBuilder } from 'typeorm'
import type { Response } from 'express'

/**
 * List-endpoint pagination.
 *
 * These endpoints previously ran an unbounded `getMany()`, so a workspace with
 * enough rows would pull the whole table into memory on every request.
 *
 * The response body stays a plain array so existing clients keep working; the
 * window and totals are reported via `X-Total-Count`, `X-Limit` and `X-Offset`.
 */
export const DEFAULT_LIMIT = 100
export const MAX_LIMIT = 200

export interface Pagination {
  limit: number
  offset: number
}

/** Clamp untrusted query values into a safe window. */
export function resolvePagination(limit?: unknown, offset?: unknown): Pagination {
  let l = DEFAULT_LIMIT
  if (limit !== undefined && limit !== null && `${limit}` !== '') {
    const parsed = Number(limit)
    if (Number.isFinite(parsed) && parsed > 0) {
      l = Math.min(Math.floor(parsed), MAX_LIMIT)
    }
  }

  let o = 0
  if (offset !== undefined && offset !== null && `${offset}` !== '') {
    const parsed = Number(offset)
    if (Number.isFinite(parsed) && parsed > 0) {
      o = Math.floor(parsed)
    }
  }

  return { limit: l, offset: o }
}

/** Apply limit/offset and return the rows plus the unpaginated total. */
export async function applyPagination<T extends object>(
  qb: SelectQueryBuilder<T>,
  pagination: Pagination,
): Promise<{ items: T[]; total: number }> {
  const [items, total] = await qb
    .skip(pagination.offset)
    .take(pagination.limit)
    .getManyAndCount()
  return { items, total }
}

/** Report the window to the caller without changing the body shape. */
export function setPaginationHeaders(
  res: Response,
  pagination: Pagination,
  total: number,
): void {
  res.setHeader('X-Total-Count', String(total))
  res.setHeader('X-Limit', String(pagination.limit))
  res.setHeader('X-Offset', String(pagination.offset))
}