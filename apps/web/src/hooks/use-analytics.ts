'use client'
import { useQuery } from '@tanstack/react-query'
import { analyticsApi, type RiskSignal, type RiskType } from '@/lib/api/analytics'

export const analyticsKeys = {
  risks: (types?: RiskType[]) => ['analytics', 'risks', types ?? 'all'] as const,
}

export function useRisks(types?: RiskType[]) {
  return useQuery({
    queryKey: analyticsKeys.risks(types),
    queryFn: () => analyticsApi.risks({ types }).then((r) => r.data.data),
    // Risk is a "something needs attention now" signal, so a minute of staleness
    // is the difference between useful and noise.
    refetchInterval: 60 * 1000,
  })
}

export type { RiskSignal, RiskType }