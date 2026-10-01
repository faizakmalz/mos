'use client'
import { useWorkspaceMembers } from '@/hooks/use-workspace'
import { useWorkspaceStore } from '@/stores/workspace.store'
import { useAuthStore } from '@/stores/auth.store'

/**
 * True if the current user is an owner or admin of the active workspace.
 * Used to gate workspace-level settings (branding, modules, etc.).
 */
export function useIsWorkspaceAdmin() {
  const workspaceId = useWorkspaceStore((s) => s.currentWorkspace?.id ?? '')
  const userId = useAuthStore((s) => s.user?.id)
  const { data: members, isLoading } = useWorkspaceMembers(workspaceId)

  const me = members?.find((m) => m.userId === userId)
  const isAdmin = !!me && (me.role === 'owner' || me.role === 'admin')

  return { isAdmin, isLoading }
}