'use client'
import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useAllTasks } from '@/hooks/use-tasks'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { TimelineEvent } from '@/lib/api/timeline'
import type { Task } from '@/lib/api/tasks'

interface CalendarItem {
  date: string // yyyy-mm-dd
  title: string
  kind: 'task' | 'event'
  status: string
  color: string
  id?: string
  projectId?: string
}

interface TimelineCalendarProps {
  events: TimelineEvent[]
  onSelectTask?: (taskId: string, projectId: string) => void
}

function toDateKey(d: Date | string): string {
  const dt = typeof d === 'string' ? new Date(d) : d
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
}

const eventColor: Record<string, string> = {
  milestone: 'bg-purple-100 text-purple-700',
  deadline: 'bg-red-100 text-red-700',
  review: 'bg-blue-100 text-blue-700',
  kickoff: 'bg-emerald-100 text-emerald-700',
  meeting: 'bg-amber-100 text-amber-700',
  release: 'bg-cyan-100 text-cyan-700',
  custom: 'bg-gray-100 text-gray-700',
}

const taskStatusColor: Record<string, string> = {
  done: 'bg-green-100 text-green-700',
  cancelled: 'bg-red-100 text-red-700',
  in_progress: 'bg-yellow-100 text-yellow-700',
  review: 'bg-purple-100 text-purple-700',
  todo: 'bg-blue-100 text-blue-700',
  backlog: 'bg-gray-100 text-gray-700',
}

export function TimelineCalendar({ events, onSelectTask }: TimelineCalendarProps) {
  const now = new Date()
  const [cursor, setCursor] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1))
  const { data: tasks } = useAllTasks()

  const itemsByDate = useMemo(() => {
    const map: Record<string, CalendarItem[]> = {}

    const add = (item: CalendarItem) => {
      if (!map[item.date]) map[item.date] = []
      map[item.date].push(item)
    }

    for (const ev of events) {
      add({
        date: toDateKey(ev.startDate),
        title: ev.title,
        kind: 'event',
        status: ev.status ?? '',
        color: eventColor[ev.eventType] ?? 'bg-gray-100 text-gray-700',
      })
    }

    for (const t of tasks ?? []) {
      const keys = [t.startDate, t.dueDate].filter(Boolean) as string[]
      for (const k of keys) {
        add({
          date: toDateKey(k),
          title: t.title,
          kind: 'task',
          status: t.status,
          color: taskStatusColor[t.status] ?? 'bg-gray-100 text-gray-700',
          id: t.id,
          projectId: t.projectId,
        })
      }
    }

    return map
  }, [events, tasks])

  const year = cursor.getFullYear()
  const month = cursor.getMonth()
  const firstDay = new Date(year, month, 1).getDay() // 0 = Sunday
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const todayKey = toDateKey(now)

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
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-base font-semibold">{monthLabel}</h3>
        <div className="flex items-center gap-2">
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
          if (day === null) return <div key={`empty-${i}`} className="bg-background min-h-[90px]" />
          const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
          const dayItems = itemsByDate[key] ?? []
          const isToday = key === todayKey
          return (
            <div key={key} className={cn('bg-background min-h-[90px] p-1.5', isToday && 'bg-accent/40')}>
              <div className={cn('text-xs font-medium mb-1', isToday ? 'text-primary' : 'text-muted-foreground')}>
                {day}
              </div>
              <div className="space-y-1">
                {dayItems.slice(0, 3).map((item, j) => (
                  <button
                    key={j}
                    onClick={() => {
                      if (item.kind === 'task' && item.id && item.projectId && onSelectTask) {
                        onSelectTask(item.id, item.projectId)
                      }
                    }}
                    className={cn('block w-full truncate rounded px-1.5 py-0.5 text-left text-[11px] leading-tight', item.color)}
                    title={item.title}
                  >
                    {item.title}
                  </button>
                ))}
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