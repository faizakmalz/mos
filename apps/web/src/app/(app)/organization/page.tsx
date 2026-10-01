'use client'
import { useState } from 'react'
import { Building2, Plus, ChevronRight, ChevronDown, Users, Boxes } from 'lucide-react'
import { useOrganizationTree, useCreateOrganization, useMembers, useTeams } from '@/hooks/use-members'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { FormField } from '@/components/ui/form-field'
import { Dialog } from '@/components/ui/dialog'
import { EmptyState } from '@/components/shared/empty-state'
import { Spinner } from '@/components/ui/spinner'
import { Badge } from '@/components/ui/badge'
import type { Organization } from '@/lib/api/members'

export default function OrganizationPage() {
  const { data: tree, isLoading } = useOrganizationTree()
  const create = useCreateOrganization()
  const { data: members } = useMembers()
  const { data: teams } = useTeams()
  const [showCreate, setShowCreate] = useState(false)
  const [parentId, setParentId] = useState('')

  const memberByOrg = (orgId: string) => (members ?? []).filter((m) => m.organizationId === orgId)
  const teamsByOrg = (orgId: string) => (teams ?? []).filter((t) => t.organizationId === orgId)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Organization</h1>
          <p className="text-sm text-muted-foreground">Your company structure</p>
        </div>
        <Button onClick={() => setShowCreate(true)}><Plus className="h-4 w-4 mr-1" />New Unit</Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Spinner size="lg" /></div>
      ) : !tree || tree.length === 0 ? (
        <EmptyState icon={Building2} title="No organization structure yet"
          description="Add units to represent your company hierarchy"
          action={<Button onClick={() => setShowCreate(true)}><Plus className="h-4 w-4 mr-1" />New Unit</Button>} />
      ) : (
        <Card>
          <CardContent className="pt-4">
            {tree.map((node) => (
              <OrgNode key={node.id} node={node} memberByOrg={memberByOrg} teamsByOrg={teamsByOrg} />
            ))}
          </CardContent>
        </Card>
      )}

      <CreateOrgDialog
        open={showCreate}
        onClose={() => setShowCreate(false)}
        parentId={parentId}
        setParentId={setParentId}
        tree={tree ?? []}
        isPending={create.isPending}
        onSubmit={(d) => create.mutate(d, { onSuccess: () => setShowCreate(false) })}
      />
    </div>
  )
}

function OrgNode({ node, memberByOrg, teamsByOrg }: {
  node: Organization & { children?: Organization[] }
  memberByOrg: (orgId: string) => Array<{ id: string; profile?: { name: string } | null; profileId: string }>
  teamsByOrg: (orgId: string) => Array<{ id: string; name: string }>
}) {
  const [open, setOpen] = useState(true)
  const [details, setDetails] = useState(false)
  const hasChildren = (node.children?.length ?? 0) > 0
  const orgMembers = memberByOrg(node.id)
  const orgTeams = teamsByOrg(node.id)

  return (
    <div className="ml-3">
      <div className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-accent/50">
        {hasChildren ? (
          <button onClick={() => setOpen(!open)} className="text-muted-foreground">
            {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
        ) : (
          <span className="w-4" />
        )}
        <Building2 className="h-4 w-4 text-muted-foreground" />
        <button onClick={() => setDetails(!details)} className="text-sm font-medium hover:underline">
          {node.name}
        </button>
        {node.type && (
          <span className="text-xs text-muted-foreground capitalize">· {node.type}</span>
        )}
        <Badge variant="outline" className="ml-auto text-[10px] gap-1">
          <Users className="h-3 w-3" />{orgMembers.length}
          <span className="mx-0.5" />
          <Boxes className="h-3 w-3" />{orgTeams.length}
        </Badge>
      </div>

      {details && (
        <div className="ml-4 rounded-md border p-3 text-sm">
          <div className="mb-2">
            <p className="text-xs font-medium text-muted-foreground mb-1">Teams ({orgTeams.length})</p>
            {orgTeams.length === 0 ? (
              <p className="text-xs text-muted-foreground">No teams assigned</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {orgTeams.map((t) => <Badge key={t.id} variant="secondary" className="text-xs">{t.name}</Badge>)}
              </div>
            )}
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-1">Members ({orgMembers.length})</p>
            {orgMembers.length === 0 ? (
              <p className="text-xs text-muted-foreground">No members assigned</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {orgMembers.map((m) => <Badge key={m.id} variant="outline" className="text-xs">{m.profile?.name ?? m.profileId}</Badge>)}
              </div>
            )}
          </div>
        </div>
      )}

      {open && hasChildren && (
        <div className="ml-2 border-l pl-2">
          {node.children!.map((child) => (
            <OrgNode key={child.id} node={child as any} memberByOrg={memberByOrg} teamsByOrg={teamsByOrg} />
          ))}
        </div>
      )}
    </div>
  )
}

function CreateOrgDialog({ open, onClose, parentId, setParentId, tree, isPending, onSubmit }: {
  open: boolean
  onClose: () => void
  parentId: string
  setParentId: (id: string) => void
  tree: Array<Organization & { children?: Organization[] }>
  isPending: boolean
  onSubmit: (d: { name: string; type?: string; parentId?: string }) => void
}) {
  const [name, setName] = useState('')
  const [type, setType] = useState('department')

  const flatten = (nodes: Array<Organization & { children?: Organization[] }>, depth = 0): Array<{ value: string; label: string }> => {
    const out: Array<{ value: string; label: string }> = []
    for (const n of nodes) {
      out.push({ value: n.id, label: `${'  '.repeat(depth)}${n.name}` })
      if (n.children) out.push(...flatten(n.children as any, depth + 1))
    }
    return out
  }

  const submit = () => {
    if (!name.trim()) return
    onSubmit({ name: name.trim(), type: type || undefined, parentId: parentId || undefined })
    setName('')
    setParentId('')
  }

  return (
    <Dialog open={open} onClose={onClose} title="New Organization Unit">
      <div className="space-y-4">
        <FormField label="Name" required>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Engineering" />
        </FormField>
        <FormField label="Type">
          <Select
            value={type}
            onValueChange={setType}
            options={[
              { value: 'company', label: 'Company' },
              { value: 'department', label: 'Department' },
              { value: 'division', label: 'Division' },
              { value: 'team', label: 'Team' },
            ]}
          />
        </FormField>
        <FormField label="Parent unit">
          <Select
            value={parentId}
            onValueChange={setParentId}
            placeholder="None (top level)"
            options={flatten(tree)}
          />
        </FormField>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} isLoading={isPending}>Create Unit</Button>
        </div>
      </div>
    </Dialog>
  )
}