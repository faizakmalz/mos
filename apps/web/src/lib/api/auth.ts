import { apiClient } from './client'
import type { ApiSuccessResponse } from './types'

export interface AuthUser {
  id: string
  email: string
  status: string
  emailVerifiedAt: string | null
  profile: {
    name: string
    avatarUrl: string | null
    bio: string | null
    timezone: string
    locale: string
  } | null
  createdAt: string
}

export interface AuthTokens {
  accessToken: string
  refreshToken: string
  expiresIn: number
}

export interface AuthResult {
  user: AuthUser
  tokens: AuthTokens
}

export const authApi = {
  register: (data: { email: string; name: string; password: string }) =>
    apiClient.post<ApiSuccessResponse<AuthResult>>('/auth/register', data),

  login: (data: { email: string; password: string }) =>
    apiClient.post<ApiSuccessResponse<AuthResult>>('/auth/login', data),

  logout: () => apiClient.post<ApiSuccessResponse<null>>('/auth/logout'),

  me: () => apiClient.get<ApiSuccessResponse<AuthUser>>('/auth/me'),

  updateProfile: (data: { name?: string; bio?: string; timezone?: string; locale?: string }) =>
    apiClient.patch<ApiSuccessResponse<AuthUser>>('/auth/profile', data),

  forgotPassword: (email: string) =>
    apiClient.post<ApiSuccessResponse<{ message: string }>>('/auth/forgot-password', { email }),

  resetPassword: (data: { email: string; token: string; newPassword: string }) =>
    apiClient.post<ApiSuccessResponse<{ message: string }>>('/auth/reset-password', data),
}
