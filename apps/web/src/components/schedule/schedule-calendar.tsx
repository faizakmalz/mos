'use client'
import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { ScheduleItem, ScheduleItemKind } from '@/lib/api/dashboard'

interface CalendarCellItem {
  date: string
  title: string
  kind: ScheduleItemKind
  status: string
  color: string
  id: string
  projectId: string | null
}

const kindColor: Record<ScheduleItemKind, string> = {
  task: 'bg-blue-100 text-blue-700',
  goal: 'bg-emerald-100 text-emerald-700',
  project: 'bg-violet-100 text-violet-700',
  event: 'bg-amber-100 text-amber-700',
}

const statusColor: Record<string, string> = {
  done: 'bg-green-100 text-green-700',
  completed: 'bg-green-100 text-green-700',
  cancelled: 'bg-red-100 text-red-700',
  in_progress: 'bg-yellow-100 text-yellow-700',
  in_progress_: 'bg-yellow-100 text-yellow-700',
  review: 'bg-purple-100 text-purple-700',
  todo: 'bg-blue-100 text-blue-700',
  backlog: 'bg-gray-100 text-gray-700',
  scheduled: 'bg-gray-100 text-gray-700',
}

const kindLabel: Record<ScheduleItemKind, string> = {
  task: 'Tasks',
  goal: 'Goals',
  project: 'Projects',
  event: 'Events',
}

interface ScheduleCalendarProps {
  items: ScheduleItem[]
  onSelectItem?: (item: ScheduleItem) => void
}

function toDateKey(d: string | null): string | null {
  if (!d) return null
  const dt = new Date(d)
  if (Number.isNaN(dt.getTime())) return null
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
}

export function ScheduleCalendar({ items, onSelectItem }: ScheduleCalendarProps) {
  const now = new Date()
  const [cursor, setCursor] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1))
  const [filter, setFilter] = useState<Set<ScheduleItemKind>>(
    () => new Set(['task', 'goal', 'project', 'event']),
  )

  const toggleFilter = (kind: ScheduleItemKind) => {
    setFilter((prev) => {
      const next = new Set(prev)
      if (next.has(kind)) next.delete(kind)
      else next.add(kind)
      return next
    })
  }

  const itemsByDate = useMemo(() => {
    const map: Record<string, CalendarCellItem[]> = {}
    for (const item of items) {
      if (!filter.has(item.kind)) continue
      const keys = [item.start, item.end]
        .map(toDateKey)
        .filter((k): k is string => Boolean(k))
      const unique = Array.from(new Set(keys))
      for (const k of unique) {
        if (!map[k]) map[k] = []
        map[k].push({
          date: k,
          title: item.title,
          kind: item.kind,
          status: item.status,
          color: statusColor[item.status] ?? kindColor[item.kind],
          id: item.id,
          projectId: item.projectId,
        })
      }
    }
    return map
  }, [items, filter])

  const year = cursor.getFullYear()
  const month = cursor.getMonth()
  const firstDay = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const todayKey = toDateKey(now.toISOString())

  const cells: (number | null)[] = [
    ...Array.from({ length: firstDay }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ]

  const prevMonth = () => setCursor(new Date(year, month - 1, 1))
  const nextMonth = () => setCursor(new Date(year, month + 1, 1))
  const monthLabel = cursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {(Object.keys(kindLabel) as ScheduleItemKind[]).map((kind) => (
            <button
              key={kind}
              onClick={() => toggleFilter(kind)}
              className={cn(
                'rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors',
                filter.has(kind)
                  ? 'border-primary/30 bg-primary/10 text-primary'
                  : 'border-border text-muted-foreground hover:bg-accent',
              )}
            >
              {kindLabel[kind]}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold">{monthLabel}</h3>
          <Button variant="outline" size="sm" onClick={prevMonth}><ChevronLeft className="h-4 w-4" /></Button>
          <Button variant="outline" size="sm" onClick={() => setCursor(new Date(now.getFullYear(), now.getMonth(), 1))}>Today</Button>
          <Button variant="outline" size="sm" onClick={nextMonth}><ChevronRight className="h-4 w-4" /></Button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-px rounded-lg border bg-border overflow-hidden">
        {weekdays.map((d) => (
          <div key={d} className="bg-background px-2 py-1.5 text-center text-xs font-medium text-muted-foreground">
            {d}
          </div>
        ))}
        {cells.map((day, i) => {
          if (day === null) return <div key={`empty-${i}`} className="bg-background min-h-[80px]" />
          const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
          const dayItems = itemsByDate[key] ?? []
          const isToday = key === todayKey
          return (
            <div key={key} className={cn('bg-background min-h-[80px] p-1.5', isToday && 'bg-accent/40')}>
              <div className={cn('text-xs font-medium mb-1', isToday ? 'text-primary' : 'text-muted-foreground')}>
                {day}
              </div>
              <div className="space-y-1">
                {dayItems.slice(0, 3).map((item, j) => {
                  const original = items.find(
                    (it) => it.id === item.id && it.kind === item.kind,
                  )
                  return (
                    <button
                      key={j}
                      onClick={() => original && onSelectItem?.(original)}
                      className={cn('block w-full truncate rounded px-1.5 py-0.5 text-left text-[11px] leading-tight', item.color)}
                      title={`${kindLabel[item.kind]}: ${item.title}`}
                    >
                      {item.title}
                    </button>
                  )
                })}
                {dayItems.length > 3 && (
                  <div className="text-[11px] text-muted-foreground px-1">+{dayItems.length - 3} more</div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}