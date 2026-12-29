'use client'
import { Suspense, useEffect, useRef, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { Sidebar } from '@/components/layout/sidebar'
import { Topbar } from '@/components/layout/topbar'
import { NavigationProgress } from '@/components/layout/navigation-progress'
import { BrandColorProvider } from '@/components/providers/brand-color-provider'
import { useWorkspaces } from '@/hooks/use-workspace'
import { useWorkspaceStore, isStoredWorkspaceStillValid } from '@/stores/workspace.store'
import { getStoredWorkspaceId, WORKSPACE_REQUIRED_EVENT } from '@/lib/api/client'
import { Spinner } from '@/components/ui/spinner'

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const initialized = useRef(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)

  const { data: workspaces, isLoading, isError } = useWorkspaces()
  const { currentWorkspace, setCurrentWorkspace, setWorkspaces, clearWorkspace } = useWorkspaceStore()

  // 1) Load workspaces into store & pick a valid current workspace
  useEffect(() => {
    if (!workspaces || initialized.current) return
    initialized.current = true
    setWorkspaces(workspaces)

    // No workspaces at all -> redirect to creation
    if (workspaces.length === 0) {
      clearWorkspace()
      router.replace('/workspaces/new')
      return
    }

    const storedId = getStoredWorkspaceId()

    // Keep stored workspace if it's still valid
    if (storedId && isStoredWorkspaceStillValid(workspaces, storedId)) {
      if (!currentWorkspace || currentWorkspace.id !== storedId) {
        const match = workspaces.find((w) => w.id === storedId)!
        setCurrentWorkspace({
          id: match.id,
          name: match.name,
          slug: match.slug,
          logoUrl: match.logoUrl,
          plan: match.plan,
          industry: match.industry,
        })
      }
      return
    }

    // Fallback: pick first workspace in list
    const first = workspaces[0]
    setCurrentWorkspace({
      id: first.id,
      name: first.name,
      slug: first.slug,
      logoUrl: first.logoUrl,
      plan: first.plan,
      industry: first.industry,
    })
  }, [workspaces, currentWorkspace, setCurrentWorkspace, setWorkspaces, clearWorkspace, router])

  // 2) Reset init flag on re-load
  useEffect(() => {
    if (isLoading) initialized.current = false
  }, [isLoading])

  // 3) Catch WORKSPACE_REQUIRED_EVENT from API client interceptor
  useEffect(() => {
    function handleWorkspaceRequired() {
      clearWorkspace()
      router.replace('/workspaces/new')
    }
    window.addEventListener(WORKSPACE_REQUIRED_EVENT, handleWorkspaceRequired)
    return () => window.removeEventListener(WORKSPACE_REQUIRED_EVENT, handleWorkspaceRequired)
  }, [clearWorkspace, router])

  // 4) Safety: kick user out of /workspaces/new if they already have workspaces
  useEffect(() => {
    if (workspaces && workspaces.length > 0 && pathname === '/workspaces/new') {
      router.replace('/home')
    }
  }, [workspaces, pathname, router])

  const showLoading =
    isLoading || !workspaces || (!currentWorkspace && workspaces && workspaces.length > 0)
  const showRedirect = isError || (workspaces && workspaces.length === 0)

  if (showRedirect) return null

  // Wait for workspace context + X-Workspace-ID to be written before mounting
  // Sidebar/Topbar/children so workspace-scoped queries don't trigger 400.
  if (showLoading) {
    return (
      <BrandColorProvider>
        <div className="flex h-screen w-screen items-center justify-center bg-background">
          <Spinner size="lg" />
        </div>
      </BrandColorProvider>
    )
  }

  const isFullDocEditor = /^\/docs\/(?!personal$)[^/]+$/.test(pathname)

  if (isFullDocEditor) {
    return (
      <BrandColorProvider>
        <Suspense fallback={null}>
          <NavigationProgress />
        </Suspense>
        <main className="h-screen w-screen overflow-hidden bg-background">
          {children}
        </main>
      </BrandColorProvider>
    )
  }

  return (
    <BrandColorProvider>
      <Suspense fallback={null}>
        <NavigationProgress />
      </Suspense>
      <div className="flex h-screen overflow-hidden bg-background">
        <Sidebar mobileOpen={mobileNavOpen} onCloseMobile={() => setMobileNavOpen(false)} />
        <div className="flex flex-1 flex-col overflow-hidden min-w-0">
          <Topbar onMenuClick={() => setMobileNavOpen(true)} />
          <main className="flex-1 overflow-y-auto p-4 sm:p-6">
            {children}
          </main>
        </div>
      </div>
    </BrandColorProvider>
  )
}
