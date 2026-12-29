/** The kinds of operational risk this engine reports. */
export enum RiskType {
  /** Past its due date and not finished. */
  OVERDUE = 'overdue',
  /** Depends on a parent task that is not finished. */
  BLOCKED = 'blocked',
  /** Open work with no recorded status change for a while. */
  STALLED = 'stalled',
  /** Carries more concurrent open work than the configured threshold. */
  OVERLOADED = 'overloaded',
  /** Project or goal due soon with progress well behind. */
  AT_RISK = 'at_risk',
}

export type RiskSeverity = 'low' | 'medium' | 'high'

export interface RiskSignal {
  type: RiskType
  severity: RiskSeverity
  /** Entity the signal is about, so the UI can link straight to it. */
  entityType: 'task' | 'project' | 'goal' | 'member'
  entityId: string
  /** Optional parent project id (populated for task/project signals so UI opens directly). */
  projectId?: string
  title: string
  detail: string
  /** Days overdue / days stalled / task count, depending on the type. */
  measure: number
  occurredAt: string
}

export interface RiskThresholds {
  /** Open tasks before a member is considered overloaded. */
  overloadTaskCount: number
  /** Overdue tasks before a member is considered overloaded regardless of total. */
  overloadOverdueCount: number
  /** Days without a status change before an open task is stalled. */
  stalledDays: number
  /** Days before due date at which an under-progressing project/goal is flagged. */
  atRiskWindowDays: number
  /** Minimum expected progress fraction before an item due soon is flagged. */
  atRiskProgressRatio: number
}

export const DEFAULT_THRESHOLDS: RiskThresholds = {
  overloadTaskCount: 8,
  overloadOverdueCount: 3,
  stalledDays: 14,
  atRiskWindowDays: 14,
  atRiskProgressRatio: 0.5,
}