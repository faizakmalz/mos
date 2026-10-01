'use client'
import { useState } from 'react'
import { Users, Target, TrendingUp, CheckCircle2, AlertCircle, Trophy, Medal } from 'lucide-react'
import { usePeopleOverview } from '@/hooks/use-dashboard'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Spinner } from '@/components/ui/spinner'
import { Badge } from '@/components/ui/badge'
import { Select } from '@/components/ui/select'
import { formatDate } from '@/lib/utils'

const goalStatusColors: Record<string, any> = {
  draft: 'secondary', active: 'success', completed: 'default', cancelled: 'destructive',
}

function Progress({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-24 rounded-full bg-muted overflow-hidden">
        <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(value, 100)}%` }} />
      </div>
      <span className="text-xs text-muted-foreground">{value}%</span>
    </div>
  )
}

function GoalChips({ goals }: { goals: Array<{ title: string; status: string; dueDate: string | null }> }) {
  if (goals.length === 0) return <span className="text-xs text-muted-foreground">—</span>
  return (
    <div className="flex flex-wrap gap-1">
      {goals.map((g, i) => (
        <span key={i} title={g.dueDate ? `Due ${formatDate(g.dueDate)}` : undefined}>
          <Badge variant={goalStatusColors[g.status] ?? 'secondary'} className="text-xs">{g.title}</Badge>
        </span>
      ))}
    </div>
  )
}

export default function PeoplePage() {
  const { data, isLoading } = usePeopleOverview()
  const [orgFilter, setOrgFilter] = useState('all')

  const orgIds = Array.from(
    new Set(
      [
        ...(data?.members ?? []).map((m) => m.organizationId),
        ...(data?.teams ?? []).map((t) => t.organizationId),
      ].filter((id): id is string => Boolean(id)),
    ),
  )
  const orgOptions = [
    { value: 'all', label: 'All organizations' },
    { value: 'none', label: 'No organization' },
    ...orgIds.map((id) => ({ value: id, label: id.slice(0, 8) })),
  ]

  const matchOrg = (orgId: string | null) =>
    orgFilter === 'all' ? true : orgFilter === 'none' ? !orgId : orgId === orgFilter

  const members = (data?.members ?? []).filter((m) => matchOrg(m.organizationId))
  const teams = (data?.teams ?? []).filter((t) => matchOrg(t.organizationId))

  const topPerformers = [...members]
    .filter((m) => m.totalTasks > 0)
    .sort((a, b) => b.completionRate - a.completionRate)
    .slice(0, 5)

  const rankStyles = ['text-amber-500', 'text-slate-400', 'text-orange-400']

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">People</h1>
          <p className="text-sm text-muted-foreground">
            Progress and achievements across teams and members
          </p>
        </div>
        <Select value={orgFilter} onValueChange={setOrgFilter} className="w-56" options={orgOptions} placeholder="Filter by organization" />
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Spinner size="lg" /></div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Card><CardContent className="pt-6"><p className="text-sm text-muted-foreground">Teams</p><p className="mt-1 text-3xl font-bold">{data?.summary.teamCount ?? 0}</p></CardContent></Card>
            <Card><CardContent className="pt-6"><p className="text-sm text-muted-foreground">Members</p><p className="mt-1 text-3xl font-bold">{data?.summary.memberCount ?? 0}</p></CardContent></Card>
            <Card><CardContent className="pt-6"><p className="text-sm text-muted-foreground">Goals</p><p className="mt-1 text-3xl font-bold">{(data?.summary.memberGoalCount ?? 0) + (data?.summary.teamGoalCount ?? 0)}</p></CardContent></Card>
            <Card><CardContent className="pt-6"><p className="text-sm text-muted-foreground">Achieved</p><p className="mt-1 text-3xl font-bold text-green-500">{data?.summary.achievedGoals ?? 0}</p></CardContent></Card>
          </div>

          <Card>
            <CardHeader><CardTitle className="text-base flex items-center gap-2"><Trophy className="h-4 w-4" />Top Performers</CardTitle></CardHeader>
            <CardContent>
              {topPerformers.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">No completed task data yet</p>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  {topPerformers.map((m, i) => (
                    <div key={m.memberId} className="rounded-lg border p-4">
                      <div className="flex items-center justify-between">
                        <Medal className={`h-5 w-5 ${rankStyles[i] ?? 'text-muted-foreground'}`} />
                        <span className="text-lg font-bold">{i + 1}</span>
                      </div>
                      <p className="mt-2 truncate font-medium">{m.profileId.slice(0, 8)}</p>
                      <p className="text-xs text-muted-foreground">
                        {m.completedTasks}/{m.totalTasks} tasks
                      </p>
                      <div className="mt-2"><Progress value={m.completionRate} /></div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle className="text-base flex items-center gap-2"><Users className="h-4 w-4" />Members</CardTitle></CardHeader>
              <CardContent>
                {members.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-4 text-center">No members</p>
                ) : (
                  <div className="rounded-lg border overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/50 text-muted-foreground text-xs uppercase tracking-wide">
                        <tr>
                          <th className="px-4 py-2 text-left">Member</th>
                          <th className="px-4 py-2 text-left">Progress</th>
                          <th className="px-4 py-2 text-left">Overdue</th>
                          <th className="px-4 py-2 text-left">Goals</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {members.map((m) => (
                          <tr key={m.memberId} className="hover:bg-muted/30">
                            <td className="px-4 py-2.5 font-medium">{m.profileId.slice(0, 8)}</td>
                            <td className="px-4 py-2.5"><Progress value={m.completionRate} /></td>
                            <td className="px-4 py-2.5">
                              <span className={m.overdueTasks > 0 ? 'text-destructive font-medium' : 'text-muted-foreground'}>
                                {m.overdueTasks}
                              </span>
                            </td>
                            <td className="px-4 py-2.5"><GoalChips goals={m.goals} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-base flex items-center gap-2"><TrendingUp className="h-4 w-4" />Teams</CardTitle></CardHeader>
              <CardContent>
                {teams.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-4 text-center">No teams</p>
                ) : (
                  <div className="space-y-3">
                    {teams.map((t) => (
                      <div key={t.teamId} className="rounded-lg border p-3">
                        <div className="flex items-center justify-between">
                          <p className="font-medium">{t.name}</p>
                          <span className="text-xs text-muted-foreground">{t.membersWithTasks} active</span>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-4 text-xs text-muted-foreground">
                          <span><CheckCircle2 className="inline h-3.5 w-3.5 mr-1 text-green-500" />{t.completedTasks}/{t.totalTasks}</span>
                          <span><AlertCircle className="inline h-3.5 w-3.5 mr-1 text-destructive" />{t.overdueTasks} overdue</span>
                          <span><Target className="inline h-3.5 w-3.5 mr-1" />{t.goals.length} goals</span>
                        </div>
                        <div className="mt-2"><Progress value={t.completionRate} /></div>
                        <div className="mt-2"><GoalChips goals={t.goals} /></div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  )
}