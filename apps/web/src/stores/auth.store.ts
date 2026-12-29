import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { browserClearAuth } from '@/lib/api/client'

export interface AuthUser {
  id: string
  email: string
  name: string
  avatarUrl?: string | null
}

interface AuthState {
  user: AuthUser | null
  isAuthenticated: boolean

  // Actions
  setAuthenticated: (isAuthenticated: boolean) => void
  setUser: (user: AuthUser) => void
  logout: () => void
}

/**
 * Auth store — persists only non-sensitive profile summary to localStorage.
 * Access & refresh JWTs live strictly in httpOnly cookies set by the API.
 */
export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,

      setAuthenticated: (isAuthenticated) => set({ isAuthenticated }),

      setUser: (user) => set({ user }),

      logout: () => {
        browserClearAuth()
        set({ user: null, isAuthenticated: false })
      },
    }),
    {
      name: 'mos-auth',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
      }),
    },
  ),
)
