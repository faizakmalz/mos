import { apiClient } from './client'
import type { ApiSuccessResponse } from './types'

export type RiskType = 'overdue' | 'blocked' | 'stalled' | 'overloaded' | 'at_risk'
export type RiskSeverity = 'low' | 'medium' | 'high'

export interface RiskSignal {
  type: RiskType
  severity: RiskSeverity
  entityType: 'task' | 'project' | 'goal' | 'member'
  entityId: string
  projectId?: string
  title: string
  detail: string
  measure: number
  occurredAt: string
}

export interface RiskThresholds {
  overloadTaskCount: number
  overloadOverdueCount: number
  stalledDays: number
  atRiskWindowDays: number
  atRiskProgressRatio: number
}

export const analyticsApi = {
  risks: (params?: { types?: RiskType[]; entityId?: string }) =>
    apiClient.get<ApiSuccessResponse<RiskSignal[]>>('/analytics/risks', {
      params: {
        types: params?.types?.length ? params.types.join(',') : undefined,
        entityId: params?.entityId,
      },
    }),
}