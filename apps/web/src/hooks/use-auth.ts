'use client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { authApi } from '@/lib/api/auth'
import { useAuthStore } from '@/stores/auth.store'
import { getApiErrorMessage } from '@/lib/api/error'

export const authKeys = {
  me: ['auth', 'me'] as const,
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
  const { setTokens, setUser } = useAuthStore()
  const queryClient = useQueryClient()
  const router = useRouter()

  return useMutation({
    mutationFn: (data: { email: string; password: string }) =>
      authApi.login(data).then((r) => r.data.data),
    onSuccess: async (data) => {
      setTokens(data.tokens.accessToken, data.tokens.refreshToken)
      setUser({
        id: data.user.id,
        email: data.user.email,
        name: data.user.profile?.name ?? data.user.email,
        avatarUrl: data.user.profile?.avatarUrl,
      })
      queryClient.setQueryData(authKeys.me, data.user)

      // Let AppLayout decide the destination: it restores the stored
      // workspace, falls back to the first workspace, or redirects to
      // /workspaces/new only when the user truly has zero workspaces.
      router.push('/dashboard')
    },
  })
}

export function useRegister() {
  const { setTokens, setUser } = useAuthStore()
  const router = useRouter()

  return useMutation({
    mutationFn: (data: { email: string; name: string; password: string }) =>
      authApi.register(data).then((r) => r.data.data),
    onSuccess: (data) => {
      setTokens(data.tokens.accessToken, data.tokens.refreshToken)
      setUser({
        id: data.user.id,
        email: data.user.email,
        name: data.user.profile?.name ?? data.user.email,
        avatarUrl: data.user.profile?.avatarUrl,
      })
      router.push('/workspaces/new')
    },
  })
}

export function useLogout() {
  const { logout } = useAuthStore()
  const queryClient = useQueryClient()
  const router = useRouter()

  return useMutation({
    mutationFn: () => authApi.logout(),
    onSettled: () => {
      logout()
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
