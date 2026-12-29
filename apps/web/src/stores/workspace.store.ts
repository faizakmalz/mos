import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { writeWorkspaceId, TOKEN_KEYS } from '@/lib/api/client'

export interface WorkspaceSummary {
  id: string
  name: string
  slug: string
  logoUrl?: string | null
  plan: string
  industry?: string | null
}

interface WorkspaceState {
  currentWorkspace: WorkspaceSummary | null
  workspaces: WorkspaceSummary[]

  // Actions
  setCurrentWorkspace: (workspace: WorkspaceSummary) => void
  setWorkspaces: (workspaces: WorkspaceSummary[]) => void
  clearWorkspace: () => void
}

/**
 * Check if the stored workspace id is still present in the loaded list.
 * If not, we should prompt the user to pick another one.
 */
export function isStoredWorkspaceStillValid(
  workspaces: WorkspaceSummary[],
  storedId: string | null,
): boolean {
  if (!storedId) return false
  return workspaces.some((w) => w.id === storedId)
}

/**
 * Workspace store — tracks the active workspace context.
 * The current workspace ID is written to localStorage + cookie so:
 *   1) API client can inject X-Workspace-ID header
 *   2) Next.js middleware can optionally inspect it during SSR
 */
export const useWorkspaceStore = create<WorkspaceState>()(
  persist(
    (set) => ({
      currentWorkspace: null,
      workspaces: [],

      setCurrentWorkspace: (workspace) => {
        writeWorkspaceId(workspace.id)
        set({ currentWorkspace: workspace })
      },

      setWorkspaces: (workspaces) => set({ workspaces }),

      clearWorkspace: () => {
        // Remove just workspace cookie, keep auth cookies/tokens
        if (typeof window !== 'undefined') {
          window.localStorage.removeItem(TOKEN_KEYS.WORKSPACE)
          document.cookie = `${TOKEN_KEYS.WORKSPACE}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT`
        }
        set({ currentWorkspace: null })
      },
    }),
    {
      name: 'mos-workspace',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        currentWorkspace: state.currentWorkspace,
        workspaces: state.workspaces,
      }),
    },
  ),
)
