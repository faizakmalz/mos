'use client'
import { useState } from 'react'
import { Shield, Plus, Pencil, Trash2 } from 'lucide-react'
import { useRoles, useCreateRole, useUpdateRole, useDeleteRole } from '@/hooks/use-members'
import { useMembers, useAssignRole, useUnassignRole } from '@/hooks/use-members'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'

import { FormField } from '@/components/ui/form-field'
import { Dialog } from '@/components/ui/dialog'
import { Select } from '@/components/ui/select'
import { EmptyState } from '@/components/shared/empty-state'
import { Spinner } from '@/components/ui/spinner'
import { ALL_PERMISSIONS } from '@/lib/api/permissions'
import type { Role } from '@/lib/api/members'

export default function RolesPage() {
  const { data: roles, isLoading } = useRoles()
  const createRole = useCreateRole()
  const [showCreate, setShowCreate] = useState(false)
  const [editing, setEditing] = useState<Role | null>(null)
  const editingUpdate = useUpdateRole(editing?.id ?? '')

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Roles & Permissions</h1>
          <p className="text-sm text-muted-foreground">Manage access levels for your workspace</p>
        </div>
        <Button onClick={() => setShowCreate(true)}><Plus className="h-4 w-4 mr-1" />New Role</Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Spinner size="lg" /></div>
      ) : roles?.length === 0 ? (
        <EmptyState icon={Shield} title="No roles yet" description="Create custom roles to control permissions"
          action={<Button onClick={() => setShowCreate(true)}><Plus className="h-4 w-4 mr-1" />New Role</Button>} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {roles?.map((r) => (
            <RoleCard key={r.id} role={r} onEdit={setEditing} />
          ))}
        </div>
      )}

      {showCreate && (
        <RoleDialog open onClose={() => setShowCreate(false)} isPending={createRole.isPending}
          onSubmit={(d) => createRole.mutate(d, { onSuccess: () => setShowCreate(false) })} />
      )}
      {editing && (
        <RoleDialog
          open
          role={editing}
          onClose={() => setEditing(null)}
          isPending={editingUpdate.isPending}
          onSubmit={(d) => editingUpdate.mutate(d, { onSuccess: () => setEditing(null) })}
        />
      )}
    </div>
  )
}

function RoleCard({ role, onEdit }: { role: Role; onEdit: (r: Role) => void }) {
  const del = useDeleteRole()
  return (
    <Card>
      <CardContent className="pt-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <p className="font-medium">{role.name}</p>
              {role.isSystem && <Badge variant="secondary" className="text-xs">System</Badge>}
            </div>
            {role.description && <p className="mt-1 text-xs text-muted-foreground">{role.description}</p>}
          </div>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" onClick={() => onEdit(role)} aria-label="Edit">
              <Pencil className="h-4 w-4" />
            </Button>
            {!role.isSystem && (
              <Button variant="ghost" size="icon" aria-label="Delete" onClick={() => del.mutate(role.id)}>
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            )}
          </div>
        </div>
        <div className="mt-3">
          <p className="text-xs font-medium text-muted-foreground mb-1">{role.permissions?.length ?? 0} permissions</p>
          <div className="flex flex-wrap gap-1">
            {(role.permissions ?? []).slice(0, 6).map((p) => (
              <Badge key={p} variant="outline" className="text-[10px]">{p}</Badge>
            ))}
            {(role.permissions?.length ?? 0) > 6 && (
              <Badge variant="outline" className="text-[10px]">+{(role.permissions?.length ?? 0) - 6}</Badge>
            )}
          </div>
        </div>
        <RoleMembers roleId={role.id} />
      </CardContent>
    </Card>
  )
}

function RoleMembers({ roleId }: { roleId: string }) {
  const { data: members } = useMembers()
  const assign = useAssignRole()
  const unassign = useUnassignRole()
  const [selected, setSelected] = useState('')
  const [showPicker, setShowPicker] = useState(false)

  // Determine which members have this role.
  const memberRolesByMember = members?.filter((m) => m.roleIds?.includes(roleId)) ?? []
  const available = (members ?? []).filter((m) => !m.roleIds?.includes(roleId))

  const assignTo = (memberId: string) => {
    assign.mutate({ memberId, roleId })
    setSelected('')
  }

  return (
    <div className="mt-3 border-t pt-3">
      <p className="text-xs font-medium text-muted-foreground mb-2">Assigned members</p>
      {memberRolesByMember.length === 0 ? (
        <p className="text-xs text-muted-foreground">No members assigned.</p>
      ) : (
        <div className="space-y-1">
          {memberRolesByMember.map((m) => (
            <div key={m.id} className="flex items-center justify-between text-sm">
              <span>{m.profile?.name ?? 'Member'}</span>
              <Button variant="ghost" size="sm" onClick={() => unassign.mutate({ memberId: m.id, roleId })}>
                Remove
              </Button>
            </div>
          ))}
        </div>
      )}
      {showPicker ? (
        <div className="mt-2 space-y-2">
          <Select
            value={selected}
            onValueChange={setSelected}
            placeholder="Select member"
            options={available.map((m) => ({ value: m.id, label: m.profile?.name ?? 'Member' }))}
          />
          <div className="flex gap-2">
            <Button size="sm" disabled={!selected} onClick={() => assignTo(selected)}>Assign</Button>
            <Button size="sm" variant="ghost" onClick={() => setShowPicker(false)}>Cancel</Button>
          </div>
        </div>
      ) : (
        <Button variant="outline" size="sm" onClick={() => setShowPicker(true)}>+ Assign member</Button>
      )}
    </div>
  )
}

const ROLE_PRESETS: Array<{
  id: string
  label: string
  name: string
  description: string
  permissions: string[]
}> = [
  {
    id: 'pm-lead',
    label: 'PM / Team Lead',
    name: 'PM / Team Lead',
    description: 'Kelola proyek, jadwal, alur review, dokumen, dan target tim tanpa pengaturan billing.',
    permissions: ALL_PERMISSIONS.filter(
      (p) => !p.startsWith('workspace.') && !p.startsWith('role.') && !p.endsWith('.remove'),
    ),
  },
  {
    id: 'finance-qs',
    label: 'Finance / QS',
    name: 'Finance / QS',
    description: 'Kelola nilai kontrak RAB, termin penagihan, spreadsheet keuangan, dan pantau progres proyek.',
    permissions: ALL_PERMISSIONS.filter(
      (p) =>
        p === 'workspace.read' ||
        p === 'member.read' ||
        p === 'role.read' ||
        p === 'team.read' ||
        p === 'project.read' ||
        p === 'project.update' ||
        p === 'task.read' ||
        p === 'goal.read' ||
        p === 'dashboard.read' ||
        p === 'dashboard.metrics' ||
        p === 'activity.read' ||
        p === 'portal.read' ||
        p.startsWith('docs.') ||
        p.startsWith('note.'),
    ),
  },
  {
    id: 'executor',
    label: 'Eksekutor (Drafter / Designer / Dev)',
    name: 'Eksekutor',
    description: 'Kerjakan tugas, checklist, dokumen gambar/spec, catatan proyek, dan ajukan ke Review.',
    permissions: ALL_PERMISSIONS.filter(
      (p) =>
        p === 'workspace.read' ||
        p === 'project.read' ||
        p === 'team.read' ||
        p === 'member.read' ||
        p === 'workflow.read' ||
        p === 'timeline.read' ||
        p === 'dashboard.read' ||
        p === 'goal.read' ||
        p === 'task.read' ||
        p === 'task.create' ||
        p === 'task.update' ||
        p === 'task.move' ||
        p === 'task.status_change' ||
        p.startsWith('comment.') ||
        p.startsWith('note.') ||
        p === 'docs.create' ||
        p === 'docs.read' ||
        p === 'docs.update',
    ),
  },
]

function RoleDialog({ open, role, onClose, isPending, onSubmit }: {
  open: boolean
  role?: Role
  onClose: () => void
  isPending: boolean
  onSubmit: (d: { name: string; description?: string; permissions: string[] }) => void
}) {
  const [name, setName] = useState(role?.name ?? '')
  const [description, setDescription] = useState(role?.description ?? '')
  const [permissions, setPermissions] = useState<string[]>(role?.permissions ?? [])

  const applyPreset = (presetId: string) => {
    const found = ROLE_PRESETS.find((p) => p.id === presetId)
    if (!found) return
    setName(found.name)
    setDescription(found.description)
    setPermissions(found.permissions)
  }

  const toggle = (p: string) => {
    setPermissions((prev) => prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p])
  }

  const submit = () => {
    if (!name.trim()) return
    onSubmit({ name: name.trim(), description: description || undefined, permissions })
  }

  return (
    <Dialog open={open} onClose={onClose} title={role ? 'Edit Role' : 'New Role'} size="lg">
      <div className="space-y-4">
        {!role && (
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground">Template Role</p>
            <div className="flex flex-wrap gap-1.5">
              {ROLE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset.id)}
                  className="rounded-md border bg-muted/40 px-2.5 py-1 text-xs font-medium hover:border-primary hover:bg-primary/5 transition-colors"
                >
                  + {preset.label}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Role name" required>
            <Input value={name} onChange={(e) => setName(e.target.value)} disabled={role?.isSystem} />
          </FormField>
          <FormField label="Description">
            <Input value={description} onChange={(e) => setDescription(e.target.value)} />
          </FormField>
        </div>
        <FormField label="Permissions">
          <div className="grid grid-cols-1 gap-1 max-h-64 overflow-y-auto rounded-md border p-3 sm:grid-cols-2">
            {ALL_PERMISSIONS.map((p) => (
              <label key={p} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={permissions.includes(p)}
                  onChange={() => toggle(p)}
                  className="h-3.5 w-3.5"
                />
                {p}
              </label>
            ))}
          </div>
        </FormField>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} isLoading={isPending}>{role ? 'Save' : 'Create Role'}</Button>
        </div>
      </div>
    </Dialog>
  )
}