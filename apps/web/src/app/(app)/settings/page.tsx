'use client'
import { useState, useEffect } from 'react'
import { useMe, useUpdateProfile } from '@/hooks/use-auth'
import { useWorkspaceStore } from '@/stores/workspace.store'
import {
  useWorkspaceSettings,
  useWorkspaceUsage,
  useUpdateWorkspaceSettings,
  useWorkspace,
  useUpdateWorkspace,
} from '@/hooks/use-workspace'
import { useIsWorkspaceAdmin } from '@/hooks/use-workspace-admin'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { FormField } from '@/components/ui/form-field'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Avatar } from '@/components/ui/avatar'
import { Spinner } from '@/components/ui/spinner'
import { ThemeToggle } from '@/components/theme/theme-toggle'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { BRAND_COLOR_PRESETS } from '@/lib/brand-colors'
import { OPTIONAL_MODULE_KEYS, OPTIONAL_MODULE_LABELS, isModuleEnabled } from '@/lib/nav'
import { cn } from '@/lib/utils'

const profileSchema = z.object({
  name: z.string().min(2),
  bio: z.string().optional(),
  timezone: z.string().optional(),
})
type ProfileValues = z.infer<typeof profileSchema>

function SaveIndicator({ saved }: { saved: boolean }) {
  return saved ? <span className="text-sm text-green-600">Saved!</span> : null
}

function ProfileSection() {
  const { data: me, isLoading } = useMe()
  const updateProfile = useUpdateProfile()
  const [saved, setSaved] = useState(false)

  const { register, handleSubmit, formState: { errors } } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    values: { name: me?.profile?.name ?? '', bio: me?.profile?.bio ?? '', timezone: me?.profile?.timezone ?? '' },
  })

  if (isLoading) return <Spinner className="mx-auto" />

  return (
    <Card>
      <CardHeader>
        <CardTitle>Profile</CardTitle>
        <CardDescription>Your personal information</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-4 mb-6">
          <Avatar name={me?.profile?.name} size="xl" />
          <div>
            <p className="font-medium">{me?.profile?.name}</p>
            <p className="text-sm text-muted-foreground">{me?.email}</p>
          </div>
        </div>
        <form onSubmit={handleSubmit((d) => updateProfile.mutate(d, { onSuccess: () => { setSaved(true); setTimeout(() => setSaved(false), 2000) } }))} className="space-y-4">
          <FormField label="Full name" error={errors.name?.message} required>
            <Input {...register('name')} />
          </FormField>
          <FormField label="Bio">
            <Input placeholder="A short bio about yourself" {...register('bio')} />
          </FormField>
          <FormField label="Timezone">
            <Input placeholder="UTC" {...register('timezone')} />
          </FormField>
          <div className="flex items-center gap-3">
            <Button type="submit" isLoading={updateProfile.isPending}>Save Changes</Button>
            <SaveIndicator saved={saved} />
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

function AppearanceSection() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Appearance</CardTitle>
        <CardDescription>Choose your interface theme</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium">Theme</p>
            <p className="text-sm text-muted-foreground">Light, dark, or follow your system</p>
          </div>
          <ThemeToggle />
        </div>
      </CardContent>
    </Card>
  )
}

function BrandingSection() {
  const currentWorkspace = useWorkspaceStore((s) => s.currentWorkspace)
  const { data: settings } = useWorkspaceSettings(currentWorkspace?.id ?? '')
  const updateSettings = useUpdateWorkspaceSettings(currentWorkspace?.id ?? '')
  const { isAdmin, isLoading: checkingAdmin } = useIsWorkspaceAdmin()
  const [custom, setCustom] = useState('')
  const [saved, setSaved] = useState(false)

  if (!currentWorkspace) return null

  const active = settings?.brandColor

  const apply = (value: string) => {
    updateSettings.mutate(
      { brandColor: value },
      { onSuccess: () => { setSaved(true); setTimeout(() => setSaved(false), 2000) } },
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Branding</CardTitle>
        <CardDescription>
          Set the workspace accent color applied across the app
          {!isAdmin && !checkingAdmin && (
            <span className="mt-1 block text-sm text-muted-foreground">You need admin access to change this.</span>
          )}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div>
          <p className="mb-2 text-sm font-medium">Accent color</p>
          <div className="flex flex-wrap gap-3">
            {BRAND_COLOR_PRESETS.map((preset) => (
              <button
                key={preset.name}
                disabled={!isAdmin}
                onClick={() => apply(preset.value)}
                title={preset.name}
                aria-label={preset.name}
                className={cn(
                  'h-9 w-9 rounded-full ring-offset-2 ring-offset-background transition-all',
                  active === preset.value && 'ring-2 ring-foreground',
                  !isAdmin && 'cursor-not-allowed opacity-60',
                )}
                style={{ backgroundColor: `hsl(${preset.value})` }}
              />
            ))}
            <input
              type="color"
              disabled={!isAdmin}
              value="#6366f1"
              onChange={(e) => {
                setCustom(e.target.value)
                apply(toHsl(e.target.value))
              }}
              className="h-9 w-9 cursor-pointer rounded-full border disabled:cursor-not-allowed"
              title="Custom color"
              aria-label="Custom color"
            />
            {custom && <span className="text-xs text-muted-foreground">Custom</span>}
          </div>
        </div>
        {saved && <p className="text-sm text-green-600">Saved!</p>}
      </CardContent>
    </Card>
  )
}

function WorkspaceSection() {
  const currentWorkspace = useWorkspaceStore((s) => s.currentWorkspace)
  const { data: workspace } = useWorkspace(currentWorkspace?.id ?? '')
  const { data: settings } = useWorkspaceSettings(currentWorkspace?.id ?? '')
  const { data: usageData } = useWorkspaceUsage(currentWorkspace?.id ?? '')
  const updateWorkspace = useUpdateWorkspace(currentWorkspace?.id ?? '')
  const updateSettings = useUpdateWorkspaceSettings(currentWorkspace?.id ?? '')
  const { isAdmin, isLoading: checkingAdmin } = useIsWorkspaceAdmin()
  const [saved, setSaved] = useState(false)

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [dateFormat, setDateFormat] = useState('YYYY-MM-DD')
  const [workingDays, setWorkingDays] = useState<number[]>([1, 2, 3, 4, 5])
  const [businessStart, setBusinessStart] = useState('09:00')
  const [businessEnd, setBusinessEnd] = useState('18:00')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setName(workspace?.name ?? '')
    setDescription(workspace?.description ?? '')
    setDateFormat(settings?.dateFormat ?? 'YYYY-MM-DD')
    setWorkingDays(settings?.workingDays?.length ? settings.workingDays : [1, 2, 3, 4, 5])
    setBusinessStart(settings?.businessHoursStart ?? '09:00')
    setBusinessEnd(settings?.businessHoursEnd ?? '18:00')
  }, [workspace, settings])

  if (!currentWorkspace) return null

  const days = [
    { label: 'Mon', value: 1 }, { label: 'Tue', value: 2 }, { label: 'Wed', value: 3 },
    { label: 'Thu', value: 4 }, { label: 'Fri', value: 5 }, { label: 'Sat', value: 6 }, { label: 'Sun', value: 0 },
  ]

  const toggleDay = (day: number) => {
    setWorkingDays((prev) => prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day])
  }

  const save = () => {
    setBusy(true)
    updateWorkspace.mutate({ name, description }, {
      onSuccess: () => {
        updateSettings.mutate({ dateFormat, workingDays, businessHoursStart: businessStart, businessHoursEnd: businessEnd }, {
          onSuccess: () => { setBusy(false); setSaved(true); setTimeout(() => setSaved(false), 2000) },
          onError: () => setBusy(false),
        })
      },
      onError: () => setBusy(false),
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Workspace</CardTitle>
        <CardDescription>
          Workspace details and scheduling preferences
          {!isAdmin && !checkingAdmin && (
            <span className="mt-1 block text-sm text-muted-foreground">You need admin access to change these.</span>
          )}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <FormField label="Workspace name">
          <Input value={name} onChange={(e) => setName(e.target.value)} disabled={!isAdmin} />
        </FormField>
        <FormField label="Description">
          <Input value={description} onChange={(e) => setDescription(e.target.value)} disabled={!isAdmin} />
        </FormField>
        <div className="grid grid-cols-2 gap-4">
          <FormField label="Date format">
            <Input value={dateFormat} onChange={(e) => setDateFormat(e.target.value)} disabled={!isAdmin} />
          </FormField>
          <FormField label="Business hours">
            <div className="flex items-center gap-2">
              <Input type="time" value={businessStart} onChange={(e) => setBusinessStart(e.target.value)} disabled={!isAdmin} />
              <span className="text-muted-foreground">to</span>
              <Input type="time" value={businessEnd} onChange={(e) => setBusinessEnd(e.target.value)} disabled={!isAdmin} />
            </div>
          </FormField>
        </div>
        <div>
          <p className="mb-2 text-sm font-medium">Working days</p>
          <div className="flex flex-wrap gap-2">
            {days.map((d) => (
              <button
                key={d.value}
                disabled={!isAdmin}
                onClick={() => toggleDay(d.value)}
                className={cn(
                  'rounded-md border px-3 py-1 text-sm transition-colors',
                  workingDays.includes(d.value)
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'text-muted-foreground hover:bg-accent',
                  !isAdmin && 'cursor-not-allowed opacity-60',
                )}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Button onClick={save} isLoading={busy} disabled={!isAdmin}>Save Settings</Button>
          <SaveIndicator saved={saved} />
        </div>

        {usageData && (
          <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold">
                  Paket &amp; Kuota Workspace ({usageData.planLabel})
                </p>
                <p className="text-xs text-muted-foreground">
                  {usageData.monthlyPriceIdr > 0
                    ? `Rp ${usageData.monthlyPriceIdr.toLocaleString('id-ID')} / bulan`
                    : 'Paket gratis aktif'}
                </p>
              </div>
              <span className="rounded-full border bg-background px-2.5 py-0.5 text-xs font-medium capitalize">
                {usageData.plan}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
              <div className="rounded-md border bg-background p-2.5">
                <p className="text-muted-foreground">Anggota Aktif</p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums">
                  {usageData.usage.activeMembers} / {usageData.limits.maxMembers}
                </p>
              </div>
              <div className="rounded-md border bg-background p-2.5">
                <p className="text-muted-foreground">Proyek Aktif</p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums">
                  {usageData.usage.activeProjects} /{' '}
                  {usageData.limits.maxActiveProjects ?? 'Unlimited'}
                </p>
              </div>
              <div className="rounded-md border bg-background p-2.5">
                <p className="text-muted-foreground">Kapasitas Storage</p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums">
                  {usageData.limits.storageLimitGb} GB
                </p>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Butuh kapasitas lebih besar? Upgrade paket Studio atau Business melalui{' '}
              <span className="font-medium text-foreground">QRIS / Transfer Invoice Manual</span>{' '}
              dengan menghubungi tim dukungan kami.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function ModulesSection() {
  const currentWorkspace = useWorkspaceStore((s) => s.currentWorkspace)
  const { data: settings } = useWorkspaceSettings(currentWorkspace?.id ?? '')
  const updateSettings = useUpdateWorkspaceSettings(currentWorkspace?.id ?? '')
  const { isAdmin, isLoading: checkingAdmin } = useIsWorkspaceAdmin()

  if (!currentWorkspace) return null

  const disabled = settings?.enabledModules ?? []

  const toggle = (key: (typeof OPTIONAL_MODULE_KEYS)[number]) => {
    const next = disabled.includes(key)
      ? disabled.filter((k) => k !== key)
      : [...disabled, key]
    updateSettings.mutate({ enabledModules: next })
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Modul</CardTitle>
          <CardDescription>
            Sembunyikan atau tampilkan fitur opsional di sidebar
            {!isAdmin && !checkingAdmin && (
              <span className="mt-1 block text-sm text-muted-foreground">Hanya admin yang dapat mengubah pengaturan ini.</span>
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-1">
          {OPTIONAL_MODULE_KEYS.map((key) => {
            const enabled = isModuleEnabled(disabled, key)
            return (
              <div key={key} className="flex items-center justify-between border-b py-3 last:border-0">
                <div>
                  <p className="text-sm font-medium">{OPTIONAL_MODULE_LABELS[key]}</p>
                  <p className="text-sm text-muted-foreground">{enabled ? 'Tampil di sidebar' : 'Disembunyikan'}</p>
                </div>
                <Switch checked={enabled} onCheckedChange={() => toggle(key)} disabled={!isAdmin} />
              </div>
            )
          })}
        </CardContent>
      </Card>
    </div>
  )
}

/** Convert a hex color to an HSL triplet string matching app CSS tokens. */
function toHsl(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16) / 255
  const g = parseInt(hex.slice(3, 5), 16) / 255
  const b = parseInt(hex.slice(5, 7), 16) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  let h = 0
  let s = 0
  const l = (max + min) / 2
  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break
      case g: h = (b - r) / d + 2; break
      default: h = (r - g) / d + 4
    }
    h *= 60
  }
  return `${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`
}

export default function SettingsPage() {
  const [tab, setTab] = useState('profile')

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-xl font-semibold">Settings</h1>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="appearance">Appearance</TabsTrigger>
          <TabsTrigger value="workspace">Workspace</TabsTrigger>
          <TabsTrigger value="branding">Branding</TabsTrigger>
          <TabsTrigger value="modules">Modules</TabsTrigger>
        </TabsList>
        <div className="mt-6">
          <TabsContent value="profile"><ProfileSection /></TabsContent>
          <TabsContent value="appearance"><AppearanceSection /></TabsContent>
          <TabsContent value="workspace"><WorkspaceSection /></TabsContent>
          <TabsContent value="branding"><BrandingSection /></TabsContent>
          <TabsContent value="modules"><ModulesSection /></TabsContent>
        </div>
      </Tabs>
    </div>
  )
}