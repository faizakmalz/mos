'use client'
import { useEffect } from 'react'
import { useWorkspaceSettings } from '@/hooks/use-workspace'
import { useWorkspaceStore } from '@/stores/workspace.store'

/**
 * Applies the workspace brand color to the app's primary/ring CSS variables.
 * Only reads the workspace-level setting; individual users cannot override.
 */
export function BrandColorProvider({ children }: { children: React.ReactNode }) {
  const currentWorkspace = useWorkspaceStore((s) => s.currentWorkspace)
  const { data: settings } = useWorkspaceSettings(currentWorkspace?.id ?? '')

  useEffect(() => {
    const root = document.documentElement
    const color = settings?.brandColor
    if (color) {
      root.style.setProperty('--primary', color)
      root.style.setProperty('--ring', color)
    } else {
      root.style.removeProperty('--primary')
      root.style.removeProperty('--ring')
    }
  }, [settings?.brandColor])

  return <>{children}</>
}