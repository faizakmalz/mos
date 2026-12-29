import axios, { type AxiosInstance, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'

/**
 * API origin for the browser.
 *
 * Empty by default: requests go to the current origin's `/api/*`, which
 * `next.config.ts` rewrites server-side to `API_INTERNAL_URL`. That keeps the
 * app origin-agnostic (localhost, tailnet, VPS) and avoids cross-origin CORS.
 */
const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL ?? '').replace(/\/+$/, '').replace(/\/api$/, '')

export const TOKEN_KEYS = {
  WORKSPACE: 'mos_workspace_id',
} as const

/**
 * Event dispatched on window when API client detects a
 * BAD_REQUEST due to missing workspace context — app shell can redirect.
 */
export const WORKSPACE_REQUIRED_EVENT = 'mos:workspace-required'

export interface AuthTokens {
  accessToken: string
  refreshToken: string
}

// --- Low-level storage helpers (browser only) ---

function browserGet(key: string): string | null {
  if (typeof window === 'undefined') return null
  return window.localStorage.getItem(key)
}

function browserSet(key: string, value: string, days = 7): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(key, value)
  const expires = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toUTCString()
  document.cookie = `${key}=${encodeURIComponent(value)}; path=/; expires=${expires}; SameSite=Lax`
}

export function browserClearAuth(): void {
  if (typeof window === 'undefined') return
  // Clean up any legacy client-stored tokens while preserving workspace selection.
  for (const k of ['mos_access_token', 'mos_refresh_token']) {
    window.localStorage.removeItem(k)
  }
}

export function writeWorkspaceId(workspaceId: string): void {
  browserSet(TOKEN_KEYS.WORKSPACE, workspaceId)
}

export function getStoredWorkspaceId(): string | null {
  return browserGet(TOKEN_KEYS.WORKSPACE)
}

/**
 * In-flight refresh promise, shared by every request that hits a 401.
 * Auth tokens live in httpOnly cookies managed by the API; refresh sends
 * credentials automatically without exposing tokens to JS/localStorage.
 */
let refreshInFlight: Promise<void> | null = null

function ensureRefresh(): Promise<void> {
  if (!refreshInFlight) {
    refreshInFlight = refreshTokens().finally(() => {
      refreshInFlight = null
    })
  }
  return refreshInFlight
}

/**
 * Axios instance for ManagementOS API.
 * Handles:
 *   - Base URL + httpOnly cookie credentials (`withCredentials: true`)
 *   - X-Workspace-ID header injection
 *   - 401 → token refresh flow (serialised, see ensureRefresh)
 *   - 400 with workspace-required message → window event (app redirects)
 */
export function createApiClient(): AxiosInstance {
  const client = axios.create({
    baseURL: `${API_BASE_URL}/api/v1`,
    headers: {
      'Content-Type': 'application/json',
    },
    withCredentials: true,
    timeout: 15000,
  })

  // Request interceptor — attach workspace context
  client.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
      const workspaceId = getStoredWorkspaceId()
      if (workspaceId) {
        config.headers['X-Workspace-ID'] = workspaceId
      }
      return config
    },
    (error) => Promise.reject(error),
  )

  // Response interceptor
  client.interceptors.response.use(
    (response: AxiosResponse) => response,
    async (error) => {
      const originalRequest = error.config ?? {}

      // Detect workspace-context errors and signal app shell
      if (
        typeof window !== 'undefined' &&
        error.response?.status === 400 &&
        typeof error.response?.data?.message === 'string' &&
        error.response.data.message.includes('Workspace context is required')
      ) {
        window.dispatchEvent(new CustomEvent(WORKSPACE_REQUIRED_EVENT))
      }

      if (
        error.response?.status === 401 &&
        !originalRequest._retry &&
        !originalRequest.url?.includes('/auth/refresh') &&
        !originalRequest.url?.includes('/auth/login') &&
        !originalRequest.url?.includes('/auth/register')
      ) {
        originalRequest._retry = true
        try {
          await ensureRefresh()
          return client(originalRequest)
        } catch {
          browserClearAuth()
          if (typeof window !== 'undefined') {
            window.location.href = '/login'
          }
        }
      }

      return Promise.reject(error)
    },
  )

  return client
}

export const apiClient = createApiClient()

async function refreshTokens(): Promise<void> {
  await axios.post(`${API_BASE_URL}/api/v1/auth/refresh`, null, {
    withCredentials: true,
  })
}
