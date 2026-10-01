'use client'
import { useState } from 'react'
import Link from 'next/link'
import { Users, Plus, Mail } from 'lucide-react'
import { useMembers, useInviteMember, useSuspendMember, useUpdateMember, useRemoveMember, useOrganizations } from '@/hooks/use-members'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Avatar } from '@/components/ui/avatar'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { FormField } from '@/components/ui/form-field'
import { EmptyState } from '@/components/shared/empty-state'
import { Spinner } from '@/components/ui/spinner'
import { Select } from '@/components/ui/select'
import { getApiErrorMessage } from '@/lib/api/error'

const schema = z.object({ email: z.string().email('Enter a valid email') })
type FormValues = z.infer<typeof schema>

function InviteModal({ onClose }: { onClose: () => void }) {
  const invite = useInviteMember()
  const { register, handleSubmit, formState: { errors } } = useForm<FormValues>({ resolver: zodResolver(schema) })

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <Card className="w-full max-w-md mx-4">
        <CardHeader><CardTitle>Invite Member</CardTitle></CardHeader>
        <CardContent>
          {invite.isSuccess ? (
            <div className="space-y-3 text-center">
              <p className="text-sm text-green-600 font-medium">Invitation sent!</p>
              {(invite.data as any)?.inviteLink && (
                <div className="rounded-md bg-muted p-3">
                  <p className="text-xs text-muted-foreground mb-1">Invite link (dev mode):</p>
                  <p className="text-xs break-all font-mono">{(invite.data as any).inviteLink}</p>
                </div>
              )}
              <Button variant="outline" onClick={onClose}>Close</Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit((d) => invite.mutate(d))} className="space-y-4">
              <FormField label="Email address" error={errors.email?.message} required>
                <Input id="email" type="email" placeholder="colleague@company.com" {...register('email')} />
              </FormField>
              {invite.error && <p className="text-sm text-destructive">{getApiErrorMessage(invite.error)}</p>}
              <div className="flex gap-2 justify-end">
                <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
                <Button type="submit" isLoading={invite.isPending}><Mail className="h-4 w-4 mr-1" />Send Invite</Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

export default function MembersPage() {
  const [showInvite, setShowInvite] = useState(false)
  const { data: members, isLoading } = useMembers()
  const suspend = useSuspendMember()
  const reactivate = useUpdateMember()
  const remove = useRemoveMember()
  const { data: orgs } = useOrganizations()

  const statusVariant: Record<string, any> = {
    active: 'success', invited: 'warning', suspended: 'destructive', archived: 'outline',
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Members</h1>
          <p className="text-sm text-muted-foreground">{members?.length ?? 0} total</p>
        </div>
        <Button onClick={() => setShowInvite(true)}>
          <Plus className="h-4 w-4 mr-1" /> Invite Member
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Spinner size="lg" /></div>
      ) : members?.length === 0 ? (
        <EmptyState icon={Users} title="No members yet" description="Invite your first team member"
          action={<Button onClick={() => setShowInvite(true)}><Plus className="h-4 w-4 mr-1" />Invite Member</Button>} />
      ) : (
        <div className="rounded-lg border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-muted-foreground text-xs uppercase tracking-wide">
              <tr>
                <th className="px-4 py-3 text-left">Member</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-left">Organization</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y">
                {members?.map((m) => (
                  <tr key={m.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3">
                      <Link href={`/members/${m.id}`} className="flex items-center gap-3 hover:opacity-80">
                        <Avatar name={m.profile?.name ?? m.profileId} size="sm" />
                        <div>
                          <p className="font-medium">{m.profile?.name ?? 'Unknown'}</p>
                          <p className="text-xs text-muted-foreground">{m.profile?.email ?? m.profileId}</p>
                        </div>
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={statusVariant[m.status] ?? 'secondary'} className="capitalize text-xs">
                        {m.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground text-xs">
                      <Select
                        value={m.organizationId ?? ''}
                        onValueChange={(organizationId) =>
                          reactivate.mutate({ id: m.id, data: { organizationId: organizationId || undefined } })
                        }
                        placeholder="None"
                        className="w-44 h-8"
                        options={(orgs ?? []).map((o) => ({ value: o.id, label: o.name }))}
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-1">
                        {m.status === 'active' ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 text-xs"
                            isLoading={suspend.isPending}
                            onClick={() => suspend.mutate(m.id)}
                          >
                            Suspend
                          </Button>
                        ) : m.status === 'suspended' ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 text-xs"
                            isLoading={reactivate.isPending}
                            onClick={() => reactivate.mutate({ id: m.id, data: { status: 'active' } })}
                          >
                            Reactivate
                          </Button>
                        ) : null}
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-xs text-destructive"
                          isLoading={remove.isPending}
                          onClick={() => remove.mutate(m.id)}
                        >
                          Remove
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      {showInvite && <InviteModal onClose={() => setShowInvite(false)} />}
    </div>
  )
}
