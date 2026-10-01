import { isAxiosError } from 'axios'
import type { ApiErrorResponse } from './types'

/**
 * Extract a user-friendly error message from any thrown error.
 * Works with Axios errors, API error responses, and plain Error objects.
 */
export function getApiErrorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    const data = error.response?.data as ApiErrorResponse | undefined
    if (data?.message) return data.message
    if (error.message) return error.message
  }

  if (error instanceof Error) {
    return error.message
  }

  return 'An unexpected error occurred'
}

/**
 * Extract validation errors from an API error response.
 * Returns a flat object suitable for react-hook-form setError().
 */
export function getValidationErrors(error: unknown): Record<string, string> {
  if (isAxiosError(error)) {
    const data = error.response?.data as ApiErrorResponse | undefined
    if (data?.errors) {
      return Object.fromEntries(data.errors.map((e) => [e.field, e.message]))
    }
  }
  return {}
}
