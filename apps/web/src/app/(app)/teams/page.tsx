'use client'
import { useState } from 'react'
import { Building2, Plus, Users, UserMinus, UserPlus, Settings2 } from 'lucide-react'
import { useTeams, useCreateTeam, useTeamMembers, useAddTeamMember, useRemoveTeamMember, useMembers, useUpdateTeam, useOrganizations } from '@/hooks/use-members'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { FormField } from '@/components/ui/form-field'
import { Select } from '@/components/ui/select'
import { Dialog } from '@/components/ui/dialog'
import { EmptyState } from '@/components/shared/empty-state'
import { Spinner } from '@/components/ui/spinner'
import { Avatar } from '@/components/ui/avatar'
import type { Team } from '@/lib/api/members'

const schema = z.object({
  name: z.string().min(2),
  description: z.string().optional(),
})
type FormValues = z.infer<typeof schema>

function ManageTeamDialog({ team, onClose }: { team: Team; onClose: () => void }) {
  const { data: members, isLoading } = useTeamMembers(team.id)
  const { data: allMembers } = useMembers()
  const addMember = useAddTeamMember()
  const removeMember = useRemoveTeamMember()
  const [selected, setSelected] = useState('')

  const notInTeam = (allMembers ?? []).filter((m) => !(members ?? []).some((tm) => tm.id === m.id))

  return (
    <Dialog open onClose={onClose} title={`Manage Members — ${team.name}`} size="lg">
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Select
            value={selected}
            onValueChange={setSelected}
            placeholder="Select member to add"
            options={notInTeam.map((m) => ({ value: m.id, label: m.profile?.name ?? m.profileId }))}
            className="flex-1"
          />
          <Button
            disabled={!selected}
            isLoading={addMember.isPending}
            onClick={() => addMember.mutate({ teamId: team.id, memberId: selected }, { onSuccess: () => setSelected('') })}
          >
            <UserPlus className="h-4 w-4 mr-1" />Add
          </Button>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-6"><Spinner /></div>
        ) : (members ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-6">No members in this team yet</p>
        ) : (
          <div className="space-y-2">
            {members?.map((m) => (
              <div key={m.id} className="flex items-center justify-between rounded-md border px-3 py-2">
                <div className="flex items-center gap-3">
                  <Avatar name={m.profile?.name ?? m.profileId} size="sm" />
                  <div>
                    <p className="text-sm font-medium">{m.profile?.name ?? 'Unknown'}</p>
                    <p className="text-xs text-muted-foreground">{m.profile?.email ?? m.profileId}</p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  isLoading={removeMember.isPending}
                  onClick={() => removeMember.mutate({ teamId: team.id, memberId: m.id })}
                  aria-label="Remove member"
                >
                  <UserMinus className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )}

        <div className="flex justify-end">
          <Button variant="outline" onClick={onClose}>Done</Button>
        </div>
      </div>
    </Dialog>
  )
}

function TeamCard({ team }: { team: Team }) {
  const { data: members } = useTeamMembers(team.id)
  const [manage, setManage] = useState(false)
  const [settings, setSettings] = useState(false)

  return (
    <>
      <Card>
        <CardContent className="pt-4 pb-4">
          <button onClick={() => setManage(true)} className="w-full text-left">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-medium">{team.name}</p>
                {team.description && <p className="text-xs text-muted-foreground mt-1">{team.description}</p>}
              </div>
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <Users className="h-3.5 w-3.5" />
                {members?.length ?? 0}
              </div>
            </div>
            {members && members.length > 0 && (
              <div className="mt-3 flex -space-x-1.5">
                {members.slice(0, 5).map((m) => (
                  <Avatar key={m.id} name={m.profile?.name} size="xs" className="ring-2 ring-background" />
                ))}
                {members.length > 5 && (
                  <div className="flex h-6 w-6 items-center justify-center rounded-full ring-2 ring-background bg-muted text-xs">
                    +{members.length - 5}
                  </div>
                )}
              </div>
            )}
          </button>
          <div className="mt-3 flex gap-2">
            <Button variant="outline" size="sm" className="flex-1" onClick={() => setManage(true)}>
              <UserPlus className="h-3 w-3 mr-1" />Members
            </Button>
            <Button variant="outline" size="sm" onClick={() => setSettings(true)} aria-label="Team settings">
              <Settings2 className="h-3 w-3" />
            </Button>
          </div>
        </CardContent>
      </Card>
      {manage && <ManageTeamDialog team={team} onClose={() => setManage(false)} />}
      {settings && <TeamSettingsDialog team={team} onClose={() => setSettings(false)} />}
    </>
  )
}

function TeamSettingsDialog({ team, onClose }: { team: Team; onClose: () => void }) {
  const { data: orgs } = useOrganizations()
  const { data: members } = useMembers()
  const update = useUpdateTeam(team.id)
  const [name, setName] = useState(team.name)
  const [description, setDescription] = useState(team.description ?? '')
  const [organizationId, setOrganizationId] = useState(team.organizationId ?? '')
  const [leadMemberId, setLeadMemberId] = useState(team.leadMemberId ?? '')

  const submit = () => {
    update.mutate(
      {
        name: name.trim() || undefined,
        description: description.trim() || undefined,
        organizationId: organizationId || undefined,
        leadMemberId: leadMemberId || undefined,
      },
      { onSuccess: onClose },
    )
  }

  return (
    <Dialog open onClose={onClose} title={`Settings — ${team.name}`}>
      <div className="space-y-4">
        <FormField label="Team name">
          <Input value={name} onChange={(e) => setName(e.target.value)} />
        </FormField>
        <FormField label="Description">
          <Input value={description} onChange={(e) => setDescription(e.target.value)} />
        </FormField>
        <FormField label="Organization">
          <Select
            value={organizationId}
            onValueChange={setOrganizationId}
            placeholder="None"
            options={(orgs ?? []).map((o) => ({ value: o.id, label: o.name }))}
          />
        </FormField>
        <FormField label="Team lead">
          <Select
            value={leadMemberId}
            onValueChange={setLeadMemberId}
            placeholder="None"
            options={(members ?? []).map((m) => ({ value: m.id, label: m.profile?.name ?? m.profileId }))}
          />
        </FormField>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} isLoading={update.isPending}>Save</Button>
        </div>
      </div>
    </Dialog>
  )
}

function CreateTeamModal({ onClose }: { onClose: () => void }) {
  const create = useCreateTeam()
  const { register, handleSubmit, formState: { errors } } = useForm<FormValues>({ resolver: zodResolver(schema) })

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <Card className="w-full max-w-md mx-4">
        <CardHeader><CardTitle>New Team</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit((d) => create.mutate(d, { onSuccess: onClose }))} className="space-y-4">
            <FormField label="Team name" error={errors.name?.message} required>
              <Input placeholder="Engineering Team" {...register('name')} />
            </FormField>
            <FormField label="Description">
              <Input placeholder="What does this team do?" {...register('description')} />
            </FormField>
            <div className="flex gap-2 justify-end">
              <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
              <Button type="submit" isLoading={create.isPending}>Create Team</Button>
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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Teams</h1>
          <p className="text-sm text-muted-foreground">{teams?.length ?? 0} teams</p>
        </div>
        <Button onClick={() => setShowCreate(true)}><Plus className="h-4 w-4 mr-1" />New Team</Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Spinner size="lg" /></div>
      ) : teams?.length === 0 ? (
        <EmptyState icon={Building2} title="No teams yet" description="Create teams to organize your members"
          action={<Button onClick={() => setShowCreate(true)}><Plus className="h-4 w-4 mr-1" />New Team</Button>} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {teams?.map((t) => <TeamCard key={t.id} team={t} />)}
        </div>
      )}

      {showCreate && <CreateTeamModal onClose={() => setShowCreate(false)} />}
    </div>
  )
}
