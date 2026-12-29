import type { RiskSeverity, RiskSignal, RiskType } from '@/lib/api/analytics'

/**
 * Single source of truth for how a risk is labelled and coloured.
 * Uses semantic CSS tokens so light/dark modes stay consistent.
 */
export const RISK_LABELS: Record<RiskType, string> = {
  overdue: 'Terlambat',
  blocked: 'Terblokir',
  stalled: 'Macet',
  overloaded: 'Overload',
  at_risk: 'Berisiko',
}

/** Ordered worst-first so a filtered list keeps a meaningful order. */
export const RISK_SEVERITY_ORDER: RiskSeverity[] = ['high', 'medium', 'low']

export const severityBadgeClass: Record<RiskSeverity, string> = {
  high: 'bg-destructive-soft text-destructive',
  medium: 'bg-warning-soft text-warning',
  low: 'bg-muted text-muted-foreground',
}

/** Where a signal can be acted on. Members have no dedicated route yet. */
export const RISK_HREF: Record<RiskSignal['entityType'], string | null> = {
  task: '/projects',
  project: '/projects',
  goal: '/goals',
  member: '/members',
}

export function riskHref(signal: {
  entityType: RiskSignal['entityType']
  entityId: string
  projectId?: string
}): string | null {
  if (signal.entityType === 'task') {
    return signal.projectId
      ? `/tasks?taskId=${signal.entityId}&projectId=${signal.projectId}`
      : `/tasks`
  }
  if (signal.entityType === 'project') {
    return `/projects/${signal.entityId}`
  }
  if (signal.entityType === 'goal') {
    return '/goals'
  }
  if (signal.entityType === 'member') {
    return `/tasks?pov=manager&assigneeId=${signal.entityId}`
  }
  const base = RISK_HREF[signal.entityType]
  return base ? `${base}/${signal.entityId}` : null
}
