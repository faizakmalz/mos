'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { MailCheck, ArrowRight } from 'lucide-react'
import { useWorkspaces, workspaceKeys } from '@/hooks/use-workspace'
import { useMyInvitations } from '@/hooks/use-members'
import { useWorkspaceStore } from '@/stores/workspace.store'
import { workspaceApi } from '@/lib/api/workspace'
import { membersApi } from '@/lib/api/members'
import { VERTICAL_PRESETS } from '@/lib/vertical-presets'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { FormField } from '@/components/ui/form-field'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { getApiErrorMessage } from '@/lib/api/error'
import { Spinner } from '@/components/ui/spinner'

const schema = z.object({
  name: z.string().min(2, 'Nama workspace minimal 2 karakter'),
  slug: z.string().min(2).regex(/^[a-z0-9-]+$/, 'Hanya huruf kecil, angka, dan tanda hubung (-)').max(50),
  industry: z.enum(['agency', 'tax', 'construction']).default('agency'),
})
type FormValues = z.infer<typeof schema>

export default function NewWorkspacePage() {
  const router = useRouter()
  const qc = useQueryClient()
  const { setCurrentWorkspace } = useWorkspaceStore()
  const { data: workspaces, isLoading } = useWorkspaces()
  const { data: myInvitations } = useMyInvitations()
  const [explicitCreateMode, setExplicitCreateMode] = useState(false)

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const q = new URLSearchParams(window.location.search)
      if (q.get('create') === '1') setExplicitCreateMode(true)
    }
  }, [])

  const acceptInvite = useMutation({
    mutationFn: (token: string) => membersApi.acceptInvitation(token).then((r) => r.data.data),
    onSuccess: async (_member, token) => {
      const matched = (myInvitations ?? []).find((i) => i.token === token)
      if (matched) {
        setCurrentWorkspace({
          id: matched.workspaceId,
          name: matched.workspaceName,
          slug: matched.workspaceSlug,
          plan: 'free',
        })
      }
      await qc.invalidateQueries({ queryKey: workspaceKeys.all })
      await qc.invalidateQueries({ queryKey: ['members', 'my-invitations'] })
      router.push('/home')
    },
  })

  const create = useMutation({
    mutationFn: async (data: FormValues) => {
      const res = await workspaceApi.create({
        name: data.name,
        slug: data.slug,
        industry: data.industry,
        timezone: 'Asia/Jakarta',
        locale: 'id',
      })
      const ws = res.data.data
      // Immediately bind X-Workspace-ID to the newly created workspace before updating its settings
      setCurrentWorkspace({
        id: ws.id,
        name: ws.name,
        slug: ws.slug,
        logoUrl: ws.logoUrl,
        plan: ws.plan,
        industry: ws.industry,
      })
      await workspaceApi.updateSettings(ws.id, {
        enabledModules: [],
      })
      return ws
    },
    onSuccess: async (ws) => {
      setCurrentWorkspace({
        id: ws.id,
        name: ws.name,
        slug: ws.slug,
        logoUrl: ws.logoUrl,
        plan: ws.plan,
        industry: ws.industry,
      })
      await qc.invalidateQueries({ queryKey: workspaceKeys.all })
      router.push('/home')
    },
  })

  const { register, handleSubmit, setValue, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { industry: 'agency' },
  })

  useEffect(() => {
    if (!isLoading && workspaces && workspaces.length > 0 && !explicitCreateMode && !create.isPending) {
      router.replace('/dashboard')
    }
  }, [isLoading, workspaces, explicitCreateMode, create.isPending, router])

  if (!isLoading && workspaces && workspaces.length > 0 && !explicitCreateMode) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-muted/40">
        <Spinner size="lg" />
      </div>
    )
  }

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const slug = e.target.value.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')
    setValue('slug', slug)
  }

  const pendingInvites = myInvitations ?? []

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background py-8 space-y-5">
      {pendingInvites.length > 0 && (
        <Card className="w-full max-w-md mx-4 border-primary/40 shadow-xs">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <MailCheck className="h-4 w-4 text-primary" />
              Anda Punya Undangan Workspace
            </CardTitle>
            <CardDescription>
              Email Anda sudah diundang ke workspace tim berikut. Klik untuk langsung bergabung tanpa membuat workspace baru.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {pendingInvites.map((inv) => (
              <div
                key={inv.id}
                className="flex items-center justify-between gap-3 rounded-md border bg-muted/30 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{inv.workspaceName}</p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <Badge variant="outline" className="text-[10px]">
                      Peran: {inv.roleName ?? 'Member'}
                    </Badge>
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  isLoading={acceptInvite.isPending}
                  onClick={() => acceptInvite.mutate(inv.token)}
                >
                  Gabung <ArrowRight className="ml-1 h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
            {acceptInvite.error && (
              <p className="text-xs text-destructive">{getApiErrorMessage(acceptInvite.error)}</p>
            )}
          </CardContent>
        </Card>
      )}

      <Card className="w-full max-w-md mx-4 shadow-xs">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">Buat Workspace Anda</CardTitle>
          <CardDescription>Atur workspace untuk mengelola proyek, tugas, dan tim</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit((d) => create.mutate(d))} className="space-y-4">
            <FormField label="Nama Workspace" error={errors.name?.message} required>
              <Input
                placeholder="Studio Kreatif Nusantara"
                {...register('name')}
                onChange={(e) => { register('name').onChange(e); handleNameChange(e) }}
              />
            </FormField>
            <FormField label="Slug URL" error={errors.slug?.message} hint="Huruf kecil, angka, dan tanda hubung (-)" required>
              <Input placeholder="studio-kreatif" {...register('slug')} />
            </FormField>
            <FormField label="Bidang Usaha (Opsional)">
              <select
                {...register('industry')}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
              >
                {Object.values(VERTICAL_PRESETS).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </FormField>
            {create.error && (
              <p className="text-sm text-destructive">{getApiErrorMessage(create.error)}</p>
            )}
            <Button type="submit" className="w-full" isLoading={create.isPending}>
              Buat Workspace
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
