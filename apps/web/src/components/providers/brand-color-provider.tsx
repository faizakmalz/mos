'use client'
import { useEffect } from 'react'
import { useWorkspaceSettings } from '@/hooks/use-workspace'
import { useWorkspaceStore } from '@/stores/workspace.store'
import { resolveVerticalMode } from '@/lib/vertical-presets'

/**
 * Applies the workspace brand color & vertical canvas theme to root CSS variables.
 */
export function BrandColorProvider({ children }: { children: React.ReactNode }) {
  const currentWorkspace = useWorkspaceStore((s) => s.currentWorkspace)
  const { data: settings } = useWorkspaceSettings(currentWorkspace?.id ?? '')

  useEffect(() => {
    const root = document.documentElement
    root.dataset.vertical = resolveVerticalMode(currentWorkspace?.industry)

    const color = settings?.brandColor
    if (color) {
      root.style.setProperty('--primary', color)
      root.style.setProperty('--ring', color)
    } else {
      root.style.removeProperty('--primary')
      root.style.removeProperty('--ring')
    }
  }, [settings?.brandColor, currentWorkspace?.industry])

  return <>{children}</>
}
