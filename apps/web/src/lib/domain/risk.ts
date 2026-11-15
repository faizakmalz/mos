import type { RiskSeverity, RiskSignal, RiskType } from '@/lib/api/analytics'

/**
 * Single source of truth for how a risk is labelled and coloured.
 *
 * The codebase previously carried 13 separate status/colour maps, several of them
 * hard-coded `bg-blue-100` chips that ignored dark mode. Anything that needs to
 * render a risk should import from here rather than adding another map.
 */

export const RISK_LABELS: Record<RiskType, string> = {
  overdue: 'Overdue',
  blocked: 'Blocked',
  stalled: 'Stalled',
  overloaded: 'Overloaded',
  at_risk: 'At risk',
}

/** Ordered worst-first so a filtered list keeps a meaningful order. */
export const RISK_SEVERITY_ORDER: RiskSeverity[] = ['high', 'medium', 'low']

export const severityBadgeClass: Record<RiskSeverity, string> = {
  high: 'bg-destructive/10 text-destructive dark:bg-destructive/20',
  medium: 'bg-amber-500/10 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400',
  low: 'bg-muted text-muted-foreground',
}

/** Where a signal can be acted on. Members have no dedicated route yet. */
export const RISK_HREF: Record<RiskSignal['entityType'], string | null> = {
  task: '/tasks',
  project: '/projects',
  goal: '/goals',
  member: null,
}

export function riskHref(signal: {
  entityType: RiskSignal['entityType']
  entityId: string
}): string | null {
  const base = RISK_HREF[signal.entityType]
  if (!base) return null
  if (signal.entityType === 'task') return `${base}?taskId=${signal.entityId}`
  return `${base}/${signal.entityId}`
}