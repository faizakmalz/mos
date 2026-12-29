'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Users, Plus, Mail, Copy, Check, Clock, Shield } from 'lucide-react'
import {
  useMembers,
  useInviteMember,
  useSuspendMember,
  useUpdateMember,
  useRemoveMember,
  useRoles,
  useAssignRole,
  useUnassignRole,
  useWorkspaceInvitations,
  useMyPermissions,
} from '@/hooks/use-members'
import type { Member } from '@/lib/api/members'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Avatar } from '@/components/ui/avatar'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { FormField } from '@/components/ui/form-field'
import { Dialog } from '@/components/ui/dialog'
import { EmptyState } from '@/components/shared/empty-state'
import { Spinner } from '@/components/ui/spinner'
import { Select } from '@/components/ui/select'
import { getApiErrorMessage } from '@/lib/api/error'
import { formatDate } from '@/lib/utils'

const schema = z.object({ email: z.string().email('Masukkan alamat email yang valid') })
type FormValues = z.infer<typeof schema>

function InviteModal({ onClose }: { onClose: () => void }) {
  const invite = useInviteMember()
  const { data: roles } = useRoles()
  const [roleId, setRoleId] = useState('')
  const [copied, setCopied] = useState(false)
  const { register, handleSubmit, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
  })

  useEffect(() => {
    if (!roleId && roles?.length) {
      const memberRole = roles.find((r) => r.name.toLowerCase() === 'member')
      if (memberRole) setRoleId(memberRole.id)
    }
  }, [roles, roleId])

  const inviteLink = (invite.data as { inviteLink?: string } | undefined)?.inviteLink

  const copyLink = async () => {
    if (!inviteLink) return
    try {
      await navigator.clipboard.writeText(inviteLink)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Fallback ignored on non-clipboard contexts
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
      <Card className="w-full max-w-md max-h-[90vh] overflow-y-auto">
        <CardHeader>
          <CardTitle>Undang Anggota (Invite Member)</CardTitle>
        </CardHeader>
        <CardContent>
          {invite.isSuccess ? (
            <div className="space-y-3 text-center">
              <p className="text-sm text-green-600 font-medium">Undangan berhasil dibuat!</p>
              {inviteLink && (
                <div className="rounded-md bg-muted p-3 space-y-2 text-left">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-muted-foreground">Link undangan (bagikan ke anggota):</p>
                    <Button type="button" size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={copyLink}>
                      {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                      {copied ? 'Tersalin' : 'Salin Link'}
                    </Button>
                  </div>
                  <p className="text-xs break-all font-mono">{inviteLink}</p>
                </div>
              )}
              <Button variant="outline" onClick={onClose}>Tutup</Button>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit((d) =>
                invite.mutate({ email: d.email, roleId: roleId || undefined }),
              )}
              className="space-y-4"
            >
              <FormField label="Alamat Email" error={errors.email?.message} required>
                <Input id="email" type="email" placeholder="rekan@perusahaan.com" {...register('email')} />
              </FormField>
              {(roles?.length ?? 0) > 0 && (
                <FormField label="Peran Awal (Role)">
                  <Select
                    value={roleId}
                    onValueChange={setRoleId}
                    placeholder="Default: Member"
                    options={(roles ?? []).map((r) => ({ value: r.id, label: r.name }))}
                  />
                </FormField>
              )}
              {invite.error && <p className="text-sm text-destructive">{getApiErrorMessage(invite.error)}</p>}
              <div className="flex gap-2 justify-end">
                <Button type="button" variant="outline" onClick={onClose}>Batal</Button>
                <Button type="submit" isLoading={invite.isPending}>
                  <Mail className="h-4 w-4 mr-1" /> Kirim Undangan
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function MemberRolesDialog({ member, onClose }: { member: Member; onClose: () => void }) {
  const { data: allRoles } = useRoles()
  const assignRole = useAssignRole()
  const unassignRole = useUnassignRole()
  const assignedIds = new Set(member.roleIds ?? (member.roles ?? []).map((r) => r.id))

  const toggle = (roleId: string) => {
    if (assignedIds.has(roleId)) {
      unassignRole.mutate({ memberId: member.id, roleId })
    } else {
      assignRole.mutate({ memberId: member.id, roleId })
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Atur Peran — ${member.profile?.name ?? member.profile?.email ?? 'Anggota'}`}
    >
      <div className="space-y-3">
        <p className="text-xs text-muted-foreground">
          Role yang dipilih mengatur akses menu, tombol aksi, dan landing page otomatis saat anggota masuk.
        </p>
        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {(allRoles ?? []).map((role) => {
            const checked = assignedIds.has(role.id)
            return (
              <label
                key={role.id}
                className="flex items-start gap-3 rounded-md border p-2.5 cursor-pointer hover:bg-muted/30"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={assignRole.isPending || unassignRole.isPending}
                  onChange={() => toggle(role.id)}
                  className="mt-0.5 h-4 w-4"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-medium">{role.name}</span>
                    {role.isSystem && (
                      <Badge variant="outline" className="text-[10px]">
                        Sistem
                      </Badge>
                    )}
                  </div>
                  {role.description && (
                    <p className="text-xs text-muted-foreground mt-0.5">{role.description}</p>
                  )}
                </div>
              </label>
            )
          })}
        </div>
        <div className="flex justify-end pt-2 border-t">
          <Button variant="outline" size="sm" onClick={onClose}>
            Selesai
          </Button>
        </div>
      </div>
    </Dialog>
  )
}

export default function MembersPage() {
  const [showInvite, setShowInvite] = useState(false)
  const [editingRolesFor, setEditingRolesFor] = useState<Member | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const { memberId: myMemberId, roles: myRoles, hasPermission } = useMyPermissions()
  const canInvite = hasPermission('member.invite')
  const canAssignRole = hasPermission('member.role_assign')
  const canSuspend = hasPermission('member.suspend')
  const canRemove = hasPermission('member.remove')

  const { data: members, isLoading } = useMembers()
  const { data: pendingInvites } = useWorkspaceInvitations({ enabled: canInvite })
  const suspend = useSuspendMember()
  const reactivate = useUpdateMember()
  const remove = useRemoveMember()

  const statusVariant: Record<string, 'success' | 'warning' | 'destructive' | 'outline' | 'secondary'> = {
    active: 'success',
    invited: 'warning',
    suspended: 'destructive',
    archived: 'outline',
  }

  const copyInviteUrl = async (id: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url)
      setCopiedId(id)
      setTimeout(() => setCopiedId(null), 2000)
    } catch {
      // ignore
    }
  }

  // Keep modal state synchronized with updated query result
  const activeRoleTarget = editingRolesFor
    ? (members ?? []).find((m) => m.id === editingRolesFor.id) ?? editingRolesFor
    : null

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Tim &amp; Anggota</h1>
          <p className="text-sm text-muted-foreground">
            {members?.length ?? 0} anggota aktif
            {myRoles.length > 0 && (
              <span>
                {' '}
                • Peran Anda:{' '}
                <strong className="text-foreground">{myRoles.map((r) => r.name).join(', ')}</strong>
              </span>
            )}
          </p>
        </div>
        {canInvite && (
          <Button onClick={() => setShowInvite(true)}>
            <Plus className="h-4 w-4 mr-1" /> Invite Member
          </Button>
        )}
      </div>

      {canInvite && (pendingInvites?.length ?? 0) > 0 && (
        <Card className="shadow-xs">
          <CardHeader className="pb-2.5">
            <CardTitle className="text-sm flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary" />
              Undangan Tertunda ({pendingInvites?.length ?? 0})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {pendingInvites?.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/20 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-medium">{inv.email}</span>
                  <span className="text-muted-foreground ml-2">
                    • Peran: {inv.roleName ?? 'Member'} • Berlaku s/d {formatDate(inv.expiresAt)}
                  </span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 px-2.5 text-xs gap-1"
                  onClick={() => copyInviteUrl(inv.id, inv.inviteLink)}
                >
                  {copiedId === inv.id ? (
                    <Check className="h-3 w-3 text-emerald-600" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  {copiedId === inv.id ? 'Tersalin' : 'Salin Link'}
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="flex justify-center py-12"><Spinner size="lg" /></div>
      ) : members?.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Belum ada anggota"
          description={canInvite ? 'Undang rekan tim pertama Anda ke workspace ini' : 'Belum ada anggota lain di workspace ini'}
          action={
            canInvite ? (
              <Button onClick={() => setShowInvite(true)}><Plus className="h-4 w-4 mr-1" />Invite Member</Button>
            ) : undefined
          }
        />
      ) : (
        <div className="rounded-lg border overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-muted-foreground text-xs uppercase tracking-wide">
              <tr>
                <th className="px-4 py-3 text-left">Anggota</th>
                <th className="px-4 py-3 text-left">Peran (Role)</th>
                <th className="px-4 py-3 text-left">Divisi</th>
                <th className="px-4 py-3 text-left">Status</th>
                {(canAssignRole || canSuspend || canRemove) && <th className="px-4 py-3" />}
              </tr>
            </thead>
            <tbody className="divide-y">
              {members?.map((m) => {
                const isSelf = m.id === myMemberId
                const memberRoles = m.roles ?? []
                const memberTeams = m.teams ?? []

                return (
                  <tr key={m.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3">
                      <Link href={`/members/${m.id}`} className="flex items-center gap-3 hover:opacity-80">
                        <Avatar name={m.profile?.name ?? m.profile?.email ?? m.profileId} size="sm" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="font-medium truncate">
                              {m.profile?.name ?? m.profile?.email ?? 'Anggota'}
                            </p>
                            {isSelf && (
                              <Badge variant="outline" className="text-[10px]">
                                Anda
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground truncate">
                            {m.profile?.email || m.profileId}
                          </p>
                        </div>
                      </Link>
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1">
                        {memberRoles.length === 0 ? (
                          <span className="text-xs text-muted-foreground">Belum ada role</span>
                        ) : (
                          memberRoles.map((r) => (
                            <Badge
                              key={r.id}
                              variant={
                                r.name.toLowerCase() === 'owner' || r.name.toLowerCase() === 'admin'
                                  ? 'default'
                                  : 'secondary'
                              }
                              className="text-[11px]"
                            >
                              {r.name}
                            </Badge>
                          ))
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3 text-xs">
                      <div className="flex flex-wrap gap-1">
                        {memberTeams.length === 0 ? (
                          <span className="text-muted-foreground">—</span>
                        ) : (
                          memberTeams.map((t) => (
                            <Badge key={t.id} variant="outline" className="text-[11px]">
                              {t.name}
                            </Badge>
                          ))
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <Badge variant={statusVariant[m.status] ?? 'secondary'} className="capitalize text-xs">
                        {m.status}
                      </Badge>
                    </td>

                    {(canAssignRole || canSuspend || canRemove) && (
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="flex justify-end gap-1">
                          {canAssignRole && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 text-xs gap-1"
                              onClick={() => setEditingRolesFor(m)}
                            >
                              <Shield className="h-3 w-3" /> Atur Peran
                            </Button>
                          )}
                          {canSuspend && !isSelf && (
                            m.status === 'active' ? (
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
                            ) : null
                          )}
                          {canRemove && !isSelf && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 text-xs text-destructive"
                              isLoading={remove.isPending}
                              onClick={() => remove.mutate(m.id)}
                            >
                              Remove
                            </Button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {showInvite && <InviteModal onClose={() => setShowInvite(false)} />}
      {activeRoleTarget && (
        <MemberRolesDialog
          member={activeRoleTarget}
          onClose={() => setEditingRolesFor(null)}
        />
      )}
    </div>
  )
}
