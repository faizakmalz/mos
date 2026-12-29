'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Settings, LogOut, ChevronDown, Check, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Avatar } from '@/components/ui/avatar'
import { useAuthStore } from '@/stores/auth.store'
import { useWorkspaceStore } from '@/stores/workspace.store'
import { useLogout } from '@/hooks/use-auth'
import { useWorkspaceSettings } from '@/hooks/use-workspace'
import { useProjects } from '@/hooks/use-projects'
import { useMyPermissions } from '@/hooks/use-members'
import {
  CORE_NAV,
  OPTIONAL_NAV,
  ADMIN_NAV,
  PERSONAL_NAV,
  isModuleEnabled,
  bestMatchHref,
  type OptionalModuleKey,
} from '@/lib/nav'

interface SidebarProps {
  mobileOpen?: boolean
  onCloseMobile?: () => void
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname()
  const user = useAuthStore((s) => s.user)
  const workspace = useWorkspaceStore((s) => s.currentWorkspace)
  const workspaces = useWorkspaceStore((s) => s.workspaces)
  const setCurrentWorkspace = useWorkspaceStore((s) => s.setCurrentWorkspace)
  const logout = useLogout()

  const { data: settings } = useWorkspaceSettings(workspace?.id ?? '')
  const { hasAnyPermission, isLoading: permsLoading } = useMyPermissions()
  const disabledModules = settings?.enabledModules ?? []

  const canShowNav = (required?: string[]) => {
    if (!required || required.length === 0) return true
    if (permsLoading) return false
    return hasAnyPermission(required)
  }

  const coreVisible = CORE_NAV.filter((n) => {
    if (n.key === 'docs' && !isModuleEnabled(disabledModules, 'docs')) return false
    if (n.key === 'finance' && !isModuleEnabled(disabledModules, 'finance')) return false
    return canShowNav(n.requiredPermissions)
  })
  const optionalVisible = OPTIONAL_NAV.filter(
    (n) =>
      isModuleEnabled(disabledModules, n.key as OptionalModuleKey) &&
      canShowNav(n.requiredPermissions),
  )
  const adminVisible = ADMIN_NAV.filter((n) => canShowNav(n.requiredPermissions))
  const personalDocs = PERSONAL_NAV.filter(
    (p) =>
      p.module === 'docs' &&
      isModuleEnabled(disabledModules, 'docs') &&
      canShowNav(['docs.read']),
  )
  const personalNotes = PERSONAL_NAV.filter(
    (p) =>
      p.module === 'notes' &&
      isModuleEnabled(disabledModules, 'notes') &&
      canShowNav(['note.read']),
  )

  const activeHref = bestMatchHref(pathname, [
    ...coreVisible.map((n) => n.href),
    ...optionalVisible.map((n) => n.href),
    ...adminVisible.map((n) => n.href),
    ...personalDocs.map((n) => n.href),
    ...personalNotes.map((n) => n.href),
  ])

  const [switcherOpen, setSwitcherOpen] = useState(false)
  const [advancedOpen, setAdvancedOpen] = useState(false)
  const isInsideProject = /^\/projects\/[^/]+/.test(pathname)
  const [projectsExpanded, setProjectsExpanded] = useState(isInsideProject)
  const switcherRef = useRef<HTMLDivElement>(null)

  const { data: projects } = useProjects()
  const shortcutProjects = useMemo(
    () => (projects ?? []).filter((p) => p.status !== 'archived' && p.status !== 'cancelled'),
    [projects],
  )

  useEffect(() => {
    if (isInsideProject) {
      setProjectsExpanded(true)
    }
  }, [isInsideProject])

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setSwitcherOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const primaryOptional = optionalVisible.filter((n) => n.key === 'notes' || n.key === 'ai')
  const advancedOptional = optionalVisible.filter((n) => n.key !== 'notes' && n.key !== 'ai')

  return (
    <>
      {/* Workspace switcher */}
      <div className="relative h-16 shrink-0 border-b border-sidebar-border px-4" ref={switcherRef}>
        <div className="flex h-full items-center gap-2">
          <button
            onClick={() => setSwitcherOpen((v) => !v)}
            className="flex h-full min-w-0 flex-1 items-center gap-2.5 text-left"
            aria-label="Switch workspace"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary text-xs font-bold text-primary-foreground">
              {workspace?.name?.[0]?.toUpperCase() ?? 'M'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-sidebar-foreground">
                {workspace?.name ?? 'ManagementOS'}
              </p>
              <p className="text-xs text-sidebar-foreground/60 capitalize">{workspace?.plan ?? 'free'}</p>
            </div>
            <ChevronDown
              className={cn(
                'h-4 w-4 shrink-0 text-sidebar-foreground/60 transition-transform',
                switcherOpen && 'rotate-180',
              )}
            />
          </button>
          {onNavigate && (
            <button
              type="button"
              onClick={onNavigate}
              className="rounded-md p-1.5 text-sidebar-foreground/70 hover:bg-sidebar-accent lg:hidden"
              aria-label="Tutup menu"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {switcherOpen && (
          <div className="absolute left-3 right-3 top-16 z-30 rounded-lg border bg-popover p-1 shadow-lg">
            <p className="px-2 py-1 text-xs font-medium text-muted-foreground">Pilih workspace</p>
            {workspaces.map((w) => (
              <button
                key={w.id}
                onClick={() => {
                  setCurrentWorkspace({
                    id: w.id,
                    name: w.name,
                    slug: w.slug,
                    logoUrl: w.logoUrl,
                    plan: w.plan,
                    industry: w.industry,
                  })
                  setSwitcherOpen(false)
                  onNavigate?.()
                }}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded bg-primary/10 text-xs font-bold text-primary">
                  {w.name?.[0]?.toUpperCase() ?? 'M'}
                </span>
                <span className="min-w-0 flex-1 truncate text-left">{w.name}</span>
                {w.id === workspace?.id && <Check className="h-4 w-4 text-primary" />}
              </button>
            ))}
            <Link
              href="/workspaces/new?create=1"
              onClick={() => {
                setSwitcherOpen(false)
                onNavigate?.()
              }}
              className="mt-1 block rounded-md px-2 py-1.5 text-sm text-primary hover:bg-accent"
            >
              + Buat workspace baru
            </Link>
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground/50">
          Menu Utama
        </p>
        {coreVisible.map(({ href, icon: Icon, label, key }) => {
          const active = activeHref === href
          const isProjectsItem = key === 'projects'
          const showProjectDrawer =
            isProjectsItem && projectsExpanded && shortcutProjects.length > 0

          return (
            <div key={href}>
              <div className="flex items-center gap-1">
                <Link
                  href={href}
                  onClick={onNavigate}
                  className={cn(
                    'flex flex-1 min-w-0 items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors',
                    active
                      ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium'
                      : 'text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground',
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{label}</span>
                </Link>
                {isProjectsItem && shortcutProjects.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setProjectsExpanded((v) => !v)}
                    aria-label="Toggle shortcut proyek"
                    aria-expanded={projectsExpanded}
                    className="rounded-md p-1.5 text-sidebar-foreground/60 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground transition-colors shrink-0"
                  >
                    <ChevronDown
                      className={cn(
                        'h-3.5 w-3.5 transition-transform duration-200',
                        projectsExpanded && 'rotate-180',
                      )}
                    />
                  </button>
                )}
              </div>

              {showProjectDrawer && (
                <div
                  data-testid="sidebar-project-shortcuts"
                  className="ml-4 mt-0.5 max-h-44 space-y-0.5 overflow-y-auto border-l border-sidebar-border pl-2 pr-1"
                >
                  {shortcutProjects.map((p) => {
                    const projHref = `/projects/${p.id}`
                    const isCurrentProj =
                      pathname === projHref || pathname.startsWith(`${projHref}/`)
                    const pct = Math.max(0, Math.min(100, Math.round(Number(p.progress) || 0)))
                    return (
                      <Link
                        key={p.id}
                        href={projHref}
                        onClick={onNavigate}
                        className={cn(
                          'flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-xs transition-colors',
                          isCurrentProj
                            ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium'
                            : 'text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground',
                        )}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            className={cn(
                              'h-1.5 w-1.5 rounded-full shrink-0',
                              isCurrentProj ? 'bg-primary' : 'bg-sidebar-foreground/40',
                            )}
                          />
                          <span className="truncate">{p.name}</span>
                        </span>
                        <span className="text-[10px] text-sidebar-foreground/55 tabular-nums shrink-0">
                          {pct}%
                        </span>
                      </Link>
                    )
                  })}
                </div>
              )}

              {key === 'docs' && personalDocs.length > 0 && (
                <div className="ml-4 mt-0.5 border-l border-sidebar-border pl-2">
                  {personalDocs.map((p) => (
                    <Link
                      key={p.href}
                      href={p.href}
                      onClick={onNavigate}
                      className={cn(
                        'flex items-center gap-2.5 rounded-md px-3 py-1.5 text-xs transition-colors',
                        activeHref === p.href
                          ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium'
                          : 'text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground',
                      )}
                    >
                      <p.icon className="h-3.5 w-3.5 shrink-0" />
                      {p.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )
        })}

        {primaryOptional.length > 0 && (
          <div className="pt-3 space-y-1">
            <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground/50">
              Kolaborasi
            </p>
            {primaryOptional.map(({ href, icon: Icon, label, key }) => (
              <div key={href}>
                <Link
                  href={href}
                  onClick={onNavigate}
                  className={cn(
                    'flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors',
                    activeHref === href
                      ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium'
                      : 'text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground',
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {label}
                </Link>
                {key === 'notes' && personalNotes.length > 0 && (
                  <div className="ml-4 mt-0.5 border-l border-sidebar-border pl-2">
                    {personalNotes.map((p) => (
                      <Link
                        key={p.href}
                        href={p.href}
                        onClick={onNavigate}
                        className={cn(
                          'flex items-center gap-2.5 rounded-md px-3 py-1.5 text-xs transition-colors',
                          activeHref === p.href
                            ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium'
                            : 'text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground',
                        )}
                      >
                        <p.icon className="h-3.5 w-3.5 shrink-0" />
                        {p.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {(advancedOptional.length > 0 || adminVisible.length > 0) && (
          <div className="pt-3">
            <button
              type="button"
              onClick={() => setAdvancedOpen((v) => !v)}
              className="flex w-full items-center justify-between px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground/50 hover:text-sidebar-foreground/80"
            >
              <span>Lanjutan</span>
              <ChevronDown
                className={cn('h-3.5 w-3.5 transition-transform', advancedOpen && 'rotate-180')}
              />
            </button>
            {advancedOpen && (
              <div className="mt-1 space-y-1">
                {[...advancedOptional, ...adminVisible].map(({ href, icon: Icon, label }) => (
                  <Link
                    key={href}
                    href={href}
                    onClick={onNavigate}
                    className={cn(
                      'flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors',
                      activeHref === href
                        ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium'
                        : 'text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground',
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {label}
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}
      </nav>

      {/* Bottom — user + settings */}
      <div className="border-t border-sidebar-border p-3 space-y-1">
        <Link
          href="/settings"
          onClick={onNavigate}
          className={cn(
            'flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors',
            pathname.startsWith('/settings')
              ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium'
              : 'text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground',
          )}
        >
          <Settings className="h-4 w-4" />
          Pengaturan
        </Link>
        <div className="flex items-center gap-3 rounded-md px-3 py-2">
          <Avatar name={user?.name} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-sidebar-foreground">{user?.name}</p>
            <p className="truncate text-xs text-sidebar-foreground/60">{user?.email ?? ''}</p>
          </div>
          <button
            onClick={() => logout.mutate()}
            className="text-sidebar-foreground/60 hover:text-sidebar-foreground transition-colors"
            aria-label="Sign out"
            title="Keluar"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </>
  )
}

export function Sidebar({ mobileOpen = false, onCloseMobile }: SidebarProps) {
  return (
    <>
      <aside className="hidden lg:flex h-screen w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar">
        <SidebarContent />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-50 flex h-screen w-64 flex-col border-r border-sidebar-border bg-sidebar shadow-xl">
            <SidebarContent onNavigate={onCloseMobile} />
          </aside>
        </div>
      )}
    </>
  )
}
