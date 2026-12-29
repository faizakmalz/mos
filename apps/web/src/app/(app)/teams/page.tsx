'use client'
import { useState } from 'react'
import { Building2, Plus, Users, UserMinus, UserPlus, Settings2, Crown, GitBranch } from 'lucide-react'
import {
  useTeams,
  useCreateTeam,
  useTeamMembers,
  useAddTeamMember,
  useRemoveTeamMember,
  useMembers,
  useUpdateTeam,
  useMyPermissions,
} from '@/hooks/use-members'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { FormField } from '@/components/ui/form-field'
import { Select } from '@/components/ui/select'
import { Dialog } from '@/components/ui/dialog'
import { EmptyState } from '@/components/shared/empty-state'
import { Spinner } from '@/components/ui/spinner'
import { Avatar } from '@/components/ui/avatar'
import type { Team } from '@/lib/api/members'

const schema = z.object({
  name: z.string().min(2, 'Minimal 2 karakter'),
  description: z.string().optional(),
})
type FormValues = z.infer<typeof schema>

function ManageTeamDialog({
  team,
  canManageMembers,
  onClose,
}: {
  team: Team
  canManageMembers: boolean
  onClose: () => void
}) {
  const { data: members, isLoading } = useTeamMembers(team.id)
  const { data: allMembers } = useMembers()
  const addMember = useAddTeamMember()
  const removeMember = useRemoveTeamMember()
  const [selected, setSelected] = useState('')

  const memberLookup = new Map((allMembers ?? []).map((m) => [m.id, m]))
  const notInTeam = (allMembers ?? []).filter((m) => !(members ?? []).some((tm) => tm.id === m.id))

  return (
    <Dialog open onClose={onClose} title={`Anggota Divisi — ${team.name}`} size="lg">
      <div className="space-y-4">
        {canManageMembers && (
          <div className="flex items-center gap-2">
            <Select
              value={selected}
              onValueChange={setSelected}
              placeholder="Pilih anggota untuk dimasukkan..."
              options={notInTeam.map((m) => ({
                value: m.id,
                label: m.profile?.name ?? m.profile?.email ?? m.profileId,
              }))}
              className="flex-1"
            />
            <Button
              disabled={!selected}
              isLoading={addMember.isPending}
              onClick={() => addMember.mutate({ teamId: team.id, memberId: selected }, { onSuccess: () => setSelected('') })}
            >
              <UserPlus className="h-4 w-4 mr-1" />Tambah
            </Button>
          </div>
        )}

        {isLoading ? (
          <div className="flex justify-center py-6"><Spinner /></div>
        ) : (members ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-6">Belum ada anggota di divisi ini</p>
        ) : (
          <div className="space-y-2">
            {members?.map((tm) => {
              const rich = memberLookup.get(tm.id)
              const displayName = tm.profile?.name ?? rich?.profile?.name ?? tm.profile?.email ?? rich?.profile?.email ?? 'Anggota'
              const displayEmail = tm.profile?.email ?? rich?.profile?.email ?? tm.profileId
              return (
                <div key={tm.id} className="flex items-center justify-between rounded-md border px-3 py-2">
                  <div className="flex items-center gap-3">
                    <Avatar name={displayName} size="sm" />
                    <div>
                      <p className="text-sm font-medium">{displayName}</p>
                      <p className="text-xs text-muted-foreground">{displayEmail}</p>
                    </div>
                  </div>
                  {canManageMembers && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      isLoading={removeMember.isPending}
                      onClick={() => removeMember.mutate({ teamId: team.id, memberId: tm.id })}
                      aria-label="Keluarkan anggota"
                    >
                      <UserMinus className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              )
            })}
          </div>
        )}

        <div className="flex justify-end">
          <Button variant="outline" onClick={onClose}>Selesai</Button>
        </div>
      </div>
    </Dialog>
  )
}

function TeamCard({
  team,
  allTeams,
  canEdit,
  canManageMembers,
}: {
  team: Team
  allTeams: Team[]
  canEdit: boolean
  canManageMembers: boolean
}) {
  const { data: members } = useTeamMembers(team.id)
  const { data: allMembers } = useMembers()
  const [manage, setManage] = useState(false)
  const [settings, setSettings] = useState(false)

  const parentTeam = team.parentId ? allTeams.find((t) => t.id === team.parentId) : null
  const leadMember = team.leadMemberId
    ? (allMembers ?? []).find((m) => m.id === team.leadMemberId)
    : null
  const leadName = leadMember?.profile?.name ?? leadMember?.profile?.email

  return (
    <>
      <Card>
        <CardContent className="pt-4 pb-4 space-y-3">
          <button onClick={() => setManage(true)} className="w-full text-left">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-medium truncate">{team.name}</p>
                {team.description && (
                  <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{team.description}</p>
                )}
              </div>
              <div className="flex items-center gap-1 text-xs text-muted-foreground shrink-0">
                <Users className="h-3.5 w-3.5" />
                {members?.length ?? 0}
              </div>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              {leadName && (
                <Badge variant="secondary" className="text-[11px] gap-1 font-normal">
                  <Crown className="h-3 w-3 text-amber-500" /> Lead: {leadName}
                </Badge>
              )}
              {parentTeam && (
                <Badge variant="outline" className="text-[11px] gap-1 font-normal">
                  <GitBranch className="h-3 w-3" /> Induk: {parentTeam.name}
                </Badge>
              )}
            </div>

            {members && members.length > 0 && (
              <div className="mt-3 flex -space-x-1.5">
                {members.slice(0, 5).map((m) => (
                  <Avatar key={m.id} name={m.profile?.name ?? m.profileId} size="xs" className="ring-2 ring-background" />
                ))}
                {members.length > 5 && (
                  <div className="flex h-6 w-6 items-center justify-center rounded-full ring-2 ring-background bg-muted text-xs">
                    +{members.length - 5}
                  </div>
                )}
              </div>
            )}
          </button>

          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="flex-1" onClick={() => setManage(true)}>
              <UserPlus className="h-3 w-3 mr-1" />Anggota
            </Button>
            {canEdit && (
              <Button variant="outline" size="sm" onClick={() => setSettings(true)} aria-label="Pengaturan divisi">
                <Settings2 className="h-3 w-3" />
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
      {manage && (
        <ManageTeamDialog
          team={team}
          canManageMembers={canManageMembers}
          onClose={() => setManage(false)}
        />
      )}
      {settings && (
        <TeamSettingsDialog team={team} allTeams={allTeams} onClose={() => setSettings(false)} />
      )}
    </>
  )
}

function TeamSettingsDialog({
  team,
  allTeams,
  onClose,
}: {
  team: Team
  allTeams: Team[]
  onClose: () => void
}) {
  const { data: members } = useMembers()
  const update = useUpdateTeam(team.id)
  const [name, setName] = useState(team.name)
  const [description, setDescription] = useState(team.description ?? '')
  const [parentId, setParentId] = useState(team.parentId ?? '')
  const [leadMemberId, setLeadMemberId] = useState(team.leadMemberId ?? '')

  const submit = () => {
    update.mutate(
      {
        name: name.trim() || undefined,
        description: description.trim() || undefined,
        parentId: parentId || null,
        leadMemberId: leadMemberId || undefined,
      },
      { onSuccess: onClose },
    )
  }

  return (
    <Dialog open onClose={onClose} title={`Pengaturan Divisi — ${team.name}`}>
      <div className="space-y-4">
        <FormField label="Nama Divisi / Tim">
          <Input value={name} onChange={(e) => setName(e.target.value)} />
        </FormField>
        <FormField label="Deskripsi">
          <Input value={description} onChange={(e) => setDescription(e.target.value)} />
        </FormField>
        <FormField label="Lead Divisi (Auto-Reviewer & Approval)">
          <Select
            value={leadMemberId}
            onValueChange={setLeadMemberId}
            placeholder="Belum dipilih"
            options={(members ?? []).map((m) => ({
              value: m.id,
              label: m.profile?.name ?? m.profile?.email ?? m.profileId,
            }))}
          />
        </FormField>
        <FormField label="Induk Divisi (Opsional — untuk struktur bertingkat)">
          <Select
            value={parentId}
            onValueChange={setParentId}
            placeholder="Tidak ada (Divisi utama)"
            options={allTeams
              .filter((t) => t.id !== team.id)
              .map((t) => ({ value: t.id, label: t.name }))}
          />
        </FormField>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Batal</Button>
          <Button onClick={submit} isLoading={update.isPending}>Simpan</Button>
        </div>
      </div>
    </Dialog>
  )
}

function CreateTeamModal({
  allTeams,
  onClose,
}: {
  allTeams: Team[]
  onClose: () => void
}) {
  const create = useCreateTeam()
  const { data: members } = useMembers()
  const [parentId, setParentId] = useState('')
  const [leadMemberId, setLeadMemberId] = useState('')
  const { register, handleSubmit, formState: { errors } } = useForm<FormValues>({ resolver: zodResolver(schema) })

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
      <Card className="w-full max-w-md max-h-[90vh] overflow-y-auto">
        <CardHeader><CardTitle>Buat Divisi / Tim Baru</CardTitle></CardHeader>
        <CardContent>
          <form
            onSubmit={handleSubmit((d) =>
              create.mutate(
                {
                  ...d,
                  parentId: parentId || null,
                  leadMemberId: leadMemberId || undefined,
                },
                { onSuccess: onClose },
              ),
            )}
            className="space-y-4"
          >
            <FormField label="Nama Divisi / Tim" error={errors.name?.message} required>
              <Input placeholder="Mis. Tim Desain / Drafter / Lapangan" {...register('name')} />
            </FormField>
            <FormField label="Deskripsi">
              <Input placeholder="Tanggung jawab divisi ini..." {...register('description')} />
            </FormField>
            <FormField label="Lead Divisi (Opsional)">
              <Select
                value={leadMemberId}
                onValueChange={setLeadMemberId}
                placeholder="Pilih Lead"
                options={(members ?? []).map((m) => ({
                  value: m.id,
                  label: m.profile?.name ?? m.profile?.email ?? m.profileId,
                }))}
              />
            </FormField>
            {allTeams.length > 0 && (
              <FormField label="Induk Divisi (Opsional — untuk hierarki bertingkat)">
                <Select
                  value={parentId}
                  onValueChange={setParentId}
                  placeholder="Tidak ada (Divisi utama)"
                  options={allTeams.map((t) => ({ value: t.id, label: t.name }))}
                />
              </FormField>
            )}
            <div className="flex gap-2 justify-end">
              <Button type="button" variant="outline" onClick={onClose}>Batal</Button>
              <Button type="submit" isLoading={create.isPending}>Buat Divisi</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

export default function TeamsPage() {
  const [showCreate, setShowCreate] = useState(false)
  const { data: teams, isLoading } = useTeams()
  const { hasPermission } = useMyPermissions()
  const canCreate = hasPermission('team.create')
  const canEdit = hasPermission('team.update')
  const canManageMembers = hasPermission('team.member_add') || hasPermission('team.member_remove')

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Divisi &amp; Tim Kerja</h1>
          <p className="text-sm text-muted-foreground">
            {teams?.length ?? 0} divisi • Struktur datar atau bertingkat (opsional) dengan Lead untuk review otomatis
          </p>
        </div>
        {canCreate && (
          <Button onClick={() => setShowCreate(true)}><Plus className="h-4 w-4 mr-1" />Divisi Baru</Button>
        )}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Spinner size="lg" /></div>
      ) : teams?.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="Belum ada divisi"
          description={canCreate ? 'Buat divisi atau tim kerja untuk mengatur anggota dan Lead review' : 'Belum ada divisi yang dibuat'}
          action={
            canCreate ? (
              <Button onClick={() => setShowCreate(true)}><Plus className="h-4 w-4 mr-1" />Divisi Baru</Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {teams?.map((t) => (
            <TeamCard
              key={t.id}
              team={t}
              allTeams={teams ?? []}
              canEdit={canEdit}
              canManageMembers={canManageMembers}
            />
          ))}
        </div>
      )}

      {showCreate && <CreateTeamModal allTeams={teams ?? []} onClose={() => setShowCreate(false)} />}
    </div>
  )
}
