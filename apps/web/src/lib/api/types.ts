/**
 * API response types mirroring the backend standard (agent-rules.md).
 * Kept in sync with apps/api/src/common/responses/api-response.interface.ts
 */

export interface ApiSuccessResponse<T = unknown> {
  success: true
  data: T
  meta?: ResponseMeta
  message?: string
}

export interface ApiErrorResponse {
  success: false
  message: string
  code: string
  errors?: ValidationError[]
}

export interface ResponseMeta {
  total?: number
  page?: number
  limit?: number
  totalPages?: number
  [key: string]: unknown
}

export interface ValidationError {
  field: string
  message: string
  value?: unknown
}

export type ApiResponse<T = unknown> = ApiSuccessResponse<T> | ApiErrorResponse

/** Pagination query params for list endpoints */
export interface PaginationParams {
  page?: number
  limit?: number
}
