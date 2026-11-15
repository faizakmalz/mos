'use client'
import Link from 'next/link'
import { AlertTriangle, ShieldCheck } from 'lucide-react'
import { useRisks } from '@/hooks/use-analytics'
import type { RiskSeverity, RiskSignal } from '@/lib/api/analytics'
import { RISK_LABELS, riskHref, severityBadgeClass } from '@/lib/domain/risk'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Spinner } from '@/components/ui/spinner'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { cn } from '@/lib/utils'

const MAX_SHOWN = 8

function SignalRow({ signal }: { signal: RiskSignal }) {
  const href = riskHref(signal)
  const body = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{signal.title}</span>
        <span className="block truncate text-xs text-muted-foreground">{signal.detail}</span>
      </span>
      <span
        className={cn(
          'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium',
          severityBadgeClass[signal.severity],
        )}
      >
        {RISK_LABELS[signal.type]}
      </span>
    </>
  )

  if (!href) return <div className="flex items-center gap-3 px-1 py-2">{body}</div>

  return (
    <Link
      href={href}
      className="flex items-center gap-3 rounded-md px-1 py-2 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
    >
      {body}
    </Link>
  )
}

function countBySeverity(signals: RiskSignal[]): Record<RiskSeverity, number> {
  return signals.reduce(
    (acc, s) => ({ ...acc, [s.severity]: acc[s.severity] + 1 }),
    { high: 0, medium: 0, low: 0 } as Record<RiskSeverity, number>,
  )
}

/**
 * Surfaces the risk signals from `GET /analytics/risks`.
 *
 * This is the product's central claim made visible: `vision.md` says an owner
 * should understand the organisation in under a minute, and a manager should see
 * blockers "without asking". Loading, error and empty states are all handled —
 * a failed query must not look like "nothing is wrong".
 */
export function RiskPanel({ className }: { className?: string }) {
  const { data: signals, isLoading, isError, error, refetch } = useRisks()

  const counts = countBySeverity(signals ?? [])

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            Needs attention
          </span>
          {!isLoading && !isError && signals && signals.length > 0 && (
            <span className="flex items-center gap-1 text-xs font-normal text-muted-foreground">
              <span className="text-destructive">{counts.high} high</span>
              <span aria-hidden="true">·</span>
              <span>{counts.medium} medium</span>
              <span aria-hidden="true">·</span>
              <span>{counts.low} low</span>
            </span>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex justify-center py-6">
            <Spinner size="sm" />
          </div>
        ) : isError ? (
          <ErrorState
            error={error}
            title="Could not load risk signals"
            onRetry={() => void refetch()}
          />
        ) : !signals || signals.length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title="Nothing needs attention"
            description="No overdue, blocked, stalled or overloaded work right now."
          />
        ) : (
          <ul className="divide-y">
            {signals.slice(0, MAX_SHOWN).map((signal) => (
              <li key={`${signal.type}:${signal.entityId}`}>
                <SignalRow signal={signal} />
              </li>
            ))}
          </ul>
        )}
        {signals && signals.length > MAX_SHOWN && (
          <p className="mt-3 text-xs text-muted-foreground">
            Showing the {MAX_SHOWN} most severe of {signals.length} signals.
          </p>
        )}
      </CardContent>
    </Card>
  )
}