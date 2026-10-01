/**
 * Standard API response structure for ManagementOS.
 * Per docs (agent-rules.md + coding-conventions.md):
 *
 * Success: { success: true, data, meta, message }
 * Error:   { success: false, message, code, errors }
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
