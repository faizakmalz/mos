'use client'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Building2, Users, Shield, CheckSquare } from 'lucide-react'
import { useMemberDetail } from '@/hooks/use-members'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Avatar } from '@/components/ui/avatar'
import { Spinner } from '@/components/ui/spinner'
import { formatDate } from '@/lib/utils'
import type { MemberDetail } from '@/lib/api/members'

const statusVariant: Record<string, any> = {
  active: 'success', invited: 'warning', suspended: 'destructive', archived: 'outline',
}

const taskStatusVariant: Record<string, any> = {
  backlog: 'outline', todo: 'secondary', in_progress: 'warning', review: 'default', done: 'success', cancelled: 'destructive',
}

export default function MemberProfilePage() {
  const { id } = useParams<{ id: string }>()
  const { data: member, isLoading } = useMemberDetail(id) as { data?: MemberDetail; isLoading: boolean }

  if (isLoading) return <div className="flex justify-center py-20"><Spinner size="lg" /></div>
  if (!member) return <div className="py-20 text-center text-muted-foreground">Member not found</div>

  return (
    <div className="space-y-6">
      <Link href="/members" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to members
      </Link>

      {/* Profile header */}
      <Card>
        <CardContent className="pt-6 flex items-center gap-4">
          <Avatar name={member.profile?.name ?? undefined} size="lg" />
          <div className="flex-1">
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-semibold">{member.profile?.name ?? 'Unknown member'}</h1>
              <Badge variant={statusVariant[member.status] ?? 'secondary'} className="capitalize text-xs">{member.status}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">{member.profile?.email ?? member.profileId}</p>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Organization + Teams + Roles */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2"><Building2 className="h-4 w-4" /> Organization</CardTitle>
            </CardHeader>
            <CardContent>
              {member.organization ? (
                <div>
                  <p className="font-medium">{member.organization.name}</p>
                  <p className="text-xs text-muted-foreground capitalize">{member.organization.type}</p>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Not assigned</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2"><Users className="h-4 w-4" /> Teams ({member.teams?.length ?? 0})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {member.teams?.map((t) => (
                <div key={t.id} className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
                  <span>{t.name}</span>
                </div>
              ))}
              {(!member.teams || member.teams.length === 0) && (
                <p className="text-sm text-muted-foreground">Not in any team</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2"><Shield className="h-4 w-4" /> Roles ({member.roles?.length ?? 0})</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {member.roles?.map((r) => (
                <Badge key={r.id} variant="secondary" className="text-xs">{r.name}</Badge>
              ))}
              {(!member.roles || member.roles.length === 0) && (
                <p className="text-sm text-muted-foreground">No roles</p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Tasks */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2"><CheckSquare className="h-4 w-4" /> Tasks ({member.tasks?.length ?? 0})</CardTitle>
            </CardHeader>
            <CardContent>
              {(member.tasks?.length ?? 0) === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">No tasks assigned or reviewed</p>
              ) : (
                <div className="rounded-lg border overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50 text-muted-foreground text-xs uppercase tracking-wide">
                      <tr>
                        <th className="px-4 py-2.5 text-left">Task</th>
                        <th className="px-4 py-2.5 text-left">Project</th>
                        <th className="px-4 py-2.5 text-left">Status</th>
                        <th className="px-4 py-2.5 text-left">Updated</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {member.tasks?.map((t) => (
                        <tr key={t.id}>
                          <td className="px-4 py-2.5 font-medium">{t.title}</td>
                          <td className="px-4 py-2.5 text-xs text-muted-foreground">
                            <Link href={`/projects/${t.projectId}`} className="hover:underline">
                              {t.projectName ?? '—'}
                            </Link>
                          </td>
                          <td className="px-4 py-2.5">
                            <Badge variant={taskStatusVariant[t.status] ?? 'secondary'} className="text-xs capitalize">{t.status.replace('_', ' ')}</Badge>
                          </td>
                          <td className="px-4 py-2.5 text-xs text-muted-foreground">{formatDate(t.updatedAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}