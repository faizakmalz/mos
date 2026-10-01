import type {
  ApiSuccessResponse,
  ApiErrorResponse,
  ResponseMeta,
} from './api-response.interface'

/**
 * Helper to build standard API responses consistently.
 * Controllers should use these helpers instead of returning raw objects.
 */
export function successResponse<T>(
  data: T,
  message?: string,
  meta?: ResponseMeta,
): ApiSuccessResponse<T> {
  return {
    success: true,
    data,
    ...(message && { message }),
    ...(meta && { meta }),
  }
}

export function paginatedResponse<T>(
  data: T[],
  meta: ResponseMeta,
  message?: string,
): ApiSuccessResponse<T[]> {
  return {
    success: true,
    data,
    meta,
    ...(message && { message }),
  }
}

export function errorResponse(
  message: string,
  code: string,
): ApiErrorResponse {
  return {
    success: false,
    message,
    code,
  }
}
