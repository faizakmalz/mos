'use client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { authApi } from '@/lib/api/auth'
import { useAuthStore } from '@/stores/auth.store'
import { useWorkspaceStore } from '@/stores/workspace.store'
import { getApiErrorMessage } from '@/lib/api/error'

export const authKeys = {
  me: ['auth', 'me'] as const,
}

function getSafeCallbackUrl(): string | null {
  if (typeof window === 'undefined') return null
  const raw = new URLSearchParams(window.location.search).get('callbackUrl')
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return null
  return raw
}

export function useMe() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  return useQuery({
    queryKey: authKeys.me,
    queryFn: () => authApi.me().then((r) => r.data.data),
    enabled: isAuthenticated,
    staleTime: 5 * 60 * 1000,
  })
}

export function useLogin() {
  const { setAuthenticated, setUser } = useAuthStore()
  const queryClient = useQueryClient()
  const router = useRouter()

  return useMutation({
    mutationFn: (data: { email: string; password: string }) =>
      authApi.login(data).then((r) => r.data.data),
    onSuccess: async (data) => {
      setUser({
        id: data.user.id,
        email: data.user.email,
        name: data.user.profile?.name ?? data.user.email,
        avatarUrl: data.user.profile?.avatarUrl,
      })
      setAuthenticated(true)
      queryClient.setQueryData(authKeys.me, data.user)

      router.push(getSafeCallbackUrl() ?? '/home')
    },
  })
}

export function useRegister() {
  const { setAuthenticated, setUser } = useAuthStore()
  const router = useRouter()

  return useMutation({
    mutationFn: (data: { email: string; name: string; password: string }) =>
      authApi.register(data).then((r) => r.data.data),
    onSuccess: (data) => {
      useWorkspaceStore.getState().clearWorkspace()
      setUser({
        id: data.user.id,
        email: data.user.email,
        name: data.user.profile?.name ?? data.user.email,
        avatarUrl: data.user.profile?.avatarUrl,
      })
      setAuthenticated(true)
      router.push(getSafeCallbackUrl() ?? '/workspaces/new')
    },
  })
}

export function useLogout() {
  const { logout } = useAuthStore()
  const queryClient = useQueryClient()
  const router = useRouter()

  return useMutation({
    mutationFn: () => authApi.logout(),
    onSettled: async () => {
      await queryClient.cancelQueries()
      logout()
      useWorkspaceStore.getState().clearWorkspace()
      queryClient.clear()
      router.push('/login')
    },
  })
}

export function useUpdateProfile() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: { name?: string; bio?: string; timezone?: string }) =>
      authApi.updateProfile(data).then((r) => r.data.data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: authKeys.me }),
  })
}

export function useForgotPassword() {
  return useMutation({
    mutationFn: (email: string) => authApi.forgotPassword(email).then((r) => r.data.data),
  })
}

export function useResetPassword() {
  const router = useRouter()
  return useMutation({
    mutationFn: (data: { email: string; token: string; newPassword: string }) =>
      authApi.resetPassword(data).then((r) => r.data.data),
    onSuccess: () => router.push('/login'),
  })
}

export { getApiErrorMessage }
