'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Settings, LogOut, ChevronDown, Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Avatar } from '@/components/ui/avatar'
import { useAuthStore } from '@/stores/auth.store'
import { useWorkspaceStore } from '@/stores/workspace.store'
import { useLogout } from '@/hooks/use-auth'
import { useWorkspaceSettings } from '@/hooks/use-workspace'
import { CORE_NAV, OPTIONAL_NAV, PERSONAL_NAV, isModuleEnabled, bestMatchHref, type OptionalModuleKey } from '@/lib/nav'

export function Sidebar() {
  const pathname = usePathname()
  const user = useAuthStore((s) => s.user)
  const workspace = useWorkspaceStore((s) => s.currentWorkspace)
  const workspaces = useWorkspaceStore((s) => s.workspaces)
  const setCurrentWorkspace = useWorkspaceStore((s) => s.setCurrentWorkspace)
  const logout = useLogout()

  const { data: settings } = useWorkspaceSettings(workspace?.id ?? '')
  const disabledModules = settings?.enabledModules ?? []
  const optionalVisible = OPTIONAL_NAV.filter((n) => isModuleEnabled(disabledModules, n.key as OptionalModuleKey))
  const personalVisible = PERSONAL_NAV.filter((n) => isModuleEnabled(disabledModules, n.module))

  // Longest-match wins so /notes/personal highlights "My Notes" and not "Notes".
  const activeHref = bestMatchHref(pathname, [
    ...CORE_NAV.map((n) => n.href),
    ...optionalVisible.map((n) => n.href),
    ...personalVisible.map((n) => n.href),
  ])

  const [switcherOpen, setSwitcherOpen] = useState(false)
  const switcherRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setSwitcherOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  return (
    <aside className="flex h-screen w-64 flex-col border-r bg-sidebar">
      {/* Workspace switcher */}
      <div className="relative h-16 shrink-0 border-b border-sidebar-border px-4" ref={switcherRef}>
        <button
          onClick={() => setSwitcherOpen((v) => !v)}
          className="flex h-full w-full items-center gap-2 text-left"
          aria-label="Switch workspace"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-xs font-bold text-primary-foreground">
            {workspace?.name?.[0]?.toUpperCase() ?? 'M'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-sidebar-foreground">
              {workspace?.name ?? 'ManagementOS'}
            </p>
            <p className="text-xs text-sidebar-foreground/60 capitalize">{workspace?.plan ?? 'free'}</p>
          </div>
          <ChevronDown className={cn('h-4 w-4 shrink-0 text-sidebar-foreground/60 transition-transform', switcherOpen && 'rotate-180')} />
        </button>

        {switcherOpen && (
          <div className="absolute left-3 right-3 top-16 z-20 rounded-lg border bg-popover p-1 shadow-lg">
            <p className="px-2 py-1 text-xs font-medium text-muted-foreground">Switch workspace</p>
            {workspaces.map((w) => (
              <button
                key={w.id}
                onClick={() => {
                  setCurrentWorkspace({ id: w.id, name: w.name, slug: w.slug, logoUrl: w.logoUrl, plan: w.plan })
                  setSwitcherOpen(false)
                }}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded bg-primary/10 text-xs font-bold text-primary">
                  {w.name?.[0]?.toUpperCase() ?? 'M'}
                </span>
                <span className="min-w-0 flex-1 truncate">{w.name}</span>
                {w.id === workspace?.id && <Check className="h-4 w-4 text-primary" />}
              </button>
            ))}
            <Link
              href="/workspaces/new"
              onClick={() => setSwitcherOpen(false)}
              className="mt-1 block rounded-md px-2 py-1.5 text-sm text-primary hover:bg-accent"
            >
              + Create workspace
            </Link>
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {CORE_NAV.map(({ href, icon: Icon, label }) => {
          const active = activeHref === href
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                'flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors',
                active
                  ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium'
                  : 'text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground',
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {label}
            </Link>
          )
        })}

        {optionalVisible.length > 0 && (
          <>
            <p className="px-3 pt-3 pb-1 text-xs font-medium uppercase tracking-wide text-sidebar-foreground/50">
              More
            </p>
            {optionalVisible.map(({ href, icon: Icon, label }) => {
              const active = activeHref === href
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    'flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors',
                    active
                      ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium'
                      : 'text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground',
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {label}
                </Link>
              )
            })}
            {personalVisible.length > 0 && (
              <div className="ml-4 border-l border-sidebar-border pl-2">
                {personalVisible.map(({ href, icon: Icon, label }) => (
                  <Link
                    key={href}
                    href={href}
                    className={cn(
                      'flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors',
                      activeHref === href
                        ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium'
                        : 'text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground',
                    )}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    {label}
                  </Link>
                ))}
              </div>
            )}
          </>
        )}
      </nav>

      {/* Bottom — user + settings */}
      <div className="border-t border-sidebar-border p-3 space-y-1">
        <Link
          href="/settings"
          className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground transition-colors"
        >
          <Settings className="h-4 w-4" />
          Settings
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
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  )
}