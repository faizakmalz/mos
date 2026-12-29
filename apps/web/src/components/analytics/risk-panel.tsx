'use client'
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, ArrowRight, ShieldCheck } from 'lucide-react'
import { useRisks } from '@/hooks/use-analytics'
import { useMembers } from '@/hooks/use-members'
import type { RiskSeverity, RiskSignal, RiskType } from '@/lib/api/analytics'
import { RISK_LABELS, riskHref, severityBadgeClass } from '@/lib/domain/risk'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Spinner } from '@/components/ui/spinner'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { cn } from '@/lib/utils'

const MAX_SHOWN = 8

type FilterTab = 'all' | RiskType

const FILTER_TABS: Array<{ key: FilterTab; label: string }> = [
  { key: 'all', label: 'Semua' },
  { key: 'overdue', label: 'Terlambat' },
  { key: 'stalled', label: 'Macet' },
  { key: 'blocked', label: 'Terblokir' },
  { key: 'overloaded', label: 'Overload' },
  { key: 'at_risk', label: 'Berisiko' },
]

function formatSignalDetail(detail: string): string {
  const overdueMatch = detail.match(/^Overdue by (\d+) days?$/i)
  if (overdueMatch) return `Terlambat ${overdueMatch[1]} hari`

  const waitingMatch = detail.match(/^Waiting on "(.+)"$/i)
  if (waitingMatch) return `Menunggu tugas induk "${waitingMatch[1]}"`

  const stalledMatch = detail.match(/^No status change for (\d+) days?$/i)
  if (stalledMatch) return `Tidak ada perubahan status selama ${stalledMatch[1]} hari`

  const loadMatch = detail.match(/^(\d+) open tasks?, (\d+) overdue$/i)
  if (loadMatch) return `${loadMatch[1]} tugas aktif, ${loadMatch[2]} terlambat`

  if (/^Due today with progress behind schedule$/i.test(detail)) {
    return 'Jatuh tempo hari ini · progres masih tertinggal'
  }

  const projMatch = detail.match(/^Due in (\d+) days? at (\d+)% progress$/i)
  if (projMatch) return `Tenggat ${projMatch[1]} hari lagi · progres ${projMatch[2]}%`

  const goalMatch = detail.match(/^Due in (\d+) days? at (\d+)% of target$/i)
  if (goalMatch) return `Tenggat ${goalMatch[1]} hari lagi · capaian ${goalMatch[2]}%`

  return detail
}

function SignalRow({ signal, memberName }: { signal: RiskSignal; memberName?: string }) {
  const href = riskHref(signal)
  const displayTitle =
    signal.entityType === 'member'
      ? `Beban Tugas: ${memberName ?? 'Anggota'}`
      : signal.title
  const content = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{displayTitle}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {formatSignalDetail(signal.detail)}
        </span>
      </span>
      <span
        className={cn(
          'shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
          severityBadgeClass[signal.severity],
        )}
      >
        {RISK_LABELS[signal.type]}
      </span>
      {href && (
        <span className="hidden sm:inline-flex items-center gap-1 text-xs font-medium text-primary shrink-0">
          Lihat <ArrowRight className="h-3 w-3" />
        </span>
      )}
    </>
  )

  if (!href) return <div className="flex items-center gap-3 px-2 py-2.5">{content}</div>

  return (
    <Link
      href={href}
      className="flex items-center gap-3 rounded-md px-2 py-2.5 transition-colors hover:bg-accent/70 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
    >
      {content}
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
 * Surfaces operational risk signals from `GET /analytics/risks` with quick type filters.
 */
export function RiskPanel({ className }: { className?: string }) {
  const { data: signals, isLoading, isError, error, refetch } = useRisks()
  const { data: members } = useMembers()
  const [filter, setFilter] = useState<FilterTab>('all')

  const memberMap = useMemo(() => {
    const map = new Map<string, string>()
    for (const m of members ?? []) {
      map.set(m.id, m.profile?.name ?? m.profileId)
    }
    return map
  }, [members])

  const allSignals = signals ?? []
  const counts = countBySeverity(allSignals)
  const filtered = filter === 'all' ? allSignals : allSignals.filter((s) => s.type === filter)

  return (
    <Card className={cn('shadow-xs', className)}>
      <CardHeader className="pb-3 space-y-3">
        <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-base">
          <span className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-warning-soft text-warning">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            </span>
            Perlu Perhatian
          </span>
          {!isLoading && !isError && allSignals.length > 0 && (
            <span className="flex items-center gap-2 text-xs font-normal text-muted-foreground tabular-nums">
              <span className="rounded-full bg-destructive-soft px-2 py-0.5 font-medium text-destructive">
                {counts.high} tinggi
              </span>
              <span className="rounded-full bg-warning-soft px-2 py-0.5 font-medium text-warning">
                {counts.medium} sedang
              </span>
              {counts.low > 0 && <span>{counts.low} rendah</span>}
            </span>
          )}
        </CardTitle>

        {!isLoading && !isError && allSignals.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {FILTER_TABS.map((tab) => {
              const count =
                tab.key === 'all'
                  ? allSignals.length
                  : allSignals.filter((s) => s.type === tab.key).length
              if (tab.key !== 'all' && count === 0) return null
              const active = filter === tab.key
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilter(tab.key)}
                  className={cn(
                    'rounded-md px-2.5 py-1 text-xs font-medium transition-colors tabular-nums',
                    active
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground',
                  )}
                >
                  {tab.label} ({count})
                </button>
              )
            })}
          </div>
        )}
      </CardHeader>

      <CardContent>
        {isLoading ? (
          <div className="flex justify-center py-8">
            <Spinner size="sm" />
          </div>
        ) : isError ? (
          <ErrorState
            error={error}
            title="Gagal memuat sinyal risiko"
            onRetry={() => void refetch()}
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title="Semua berjalan lancar"
            description="Tidak ada tugas terlambat, macet, terblokir, atau overload saat ini."
          />
        ) : (
          <ul className="divide-y">
            {filtered.slice(0, MAX_SHOWN).map((signal) => (
              <li key={`${signal.type}:${signal.entityId}`}>
                <SignalRow signal={signal} memberName={memberMap.get(signal.entityId)} />
              </li>
            ))}
          </ul>
        )}
        {filtered.length > MAX_SHOWN && (
          <p className="mt-3 text-xs text-muted-foreground tabular-nums">
            Menampilkan {MAX_SHOWN} dari {filtered.length} sinyal teratas.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
