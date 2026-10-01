import { QueryClient } from '@tanstack/react-query'

/**
 * Shared QueryClient configuration.
 * Per docs (state-management.md): Server State → React Query.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Data is fresh for 30 seconds
        staleTime: 30 * 1000,
        // Keep in cache for 5 minutes after unmount
        gcTime: 5 * 60 * 1000,
        // Retry once on failure (not on 4xx errors)
        retry: (failureCount, error) => {
          if (failureCount >= 1) return false
          // Don't retry on auth/permission errors
          const status = (error as { response?: { status?: number } })?.response?.status
          if (status && [401, 403, 404].includes(status)) return false
          return true
        },
        refetchOnWindowFocus: false,
      },
      mutations: {
        retry: false,
      },
    },
  })
}
