'use client'
import { useWorkspaceMembers } from '@/hooks/use-workspace'
import { useMyContext } from '@/hooks/use-members'
import { useWorkspaceStore } from '@/stores/workspace.store'
import { useAuthStore } from '@/stores/auth.store'

/**
 * True if the current user is an owner/admin of the active workspace,
 * either via workspace_members.role or RBAC Admin/Owner role/settings permission.
 */
export function useIsWorkspaceAdmin() {
  const workspaceId = useWorkspaceStore((s) => s.currentWorkspace?.id ?? '')
  const userId = useAuthStore((s) => s.user?.id)
  const { data: members, isLoading: wsLoading } = useWorkspaceMembers(workspaceId)
  const { data: myCtx, isLoading: ctxLoading } = useMyContext()

  const me = members?.find((m) => m.userId === userId)
  const isLegacyAdmin = !!me && (me.role === 'owner' || me.role === 'admin')
  const hasAdminRbac =
    (myCtx?.permissions ?? []).includes('workspace.settings') ||
    (myCtx?.roles ?? []).some((r) => {
      const n = r.name.toLowerCase()
      return n === 'owner' || n === 'admin'
    })

  return {
    isAdmin: isLegacyAdmin || hasAdminRbac,
    isLoading: wsLoading || ctxLoading,
  }
}