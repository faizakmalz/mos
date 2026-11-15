import axios, { type AxiosInstance, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'

/**
 * API origin for the browser.
 *
 * Empty by default: requests go to the current origin's `/api/*`, which
 * `next.config.ts` rewrites server-side to `API_INTERNAL_URL`. That keeps the
 * app origin-agnostic (localhost, tailnet, VPS) and avoids cross-origin CORS.
 *
 * An absolute value may still be set (e.g. for API-only consumers in tests);
 * a trailing slash or `/api` suffix is stripped so the `/api/v1` paths below
 * never double up.
 */
const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL ?? '').replace(/\/+$/, '').replace(/\/api$/, '')

export const TOKEN_KEYS = {
  ACCESS: 'mos_access_token',
  REFRESH: 'mos_refresh_token',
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
  // Also write cookie so Next.js middleware can read it during SSR
  const expires = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toUTCString()
  document.cookie = `${key}=${encodeURIComponent(value)}; path=/; expires=${expires}; SameSite=Lax`
}

export function browserClearAuth(): void {
  if (typeof window === 'undefined') return
  // Clear only credentials — keep the workspace selection so the user
  // returns to their workspace on the next login.
  for (const k of [TOKEN_KEYS.ACCESS, TOKEN_KEYS.REFRESH]) {
    window.localStorage.removeItem(k)
    document.cookie = `${k}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT`
  }
}

export function writeTokens(tokens: AuthTokens): void {
  browserSet(TOKEN_KEYS.ACCESS, tokens.accessToken)
  browserSet(TOKEN_KEYS.REFRESH, tokens.refreshToken)
}

export function writeWorkspaceId(workspaceId: string): void {
  browserSet(TOKEN_KEYS.WORKSPACE, workspaceId)
}

export function getStoredWorkspaceId(): string | null {
  return browserGet(TOKEN_KEYS.WORKSPACE)
}

export function getStoredAccessToken(): string | null {
  return browserGet(TOKEN_KEYS.ACCESS)
}

/**
 * In-flight refresh promise, shared by every request that hits a 401.
 *
 * Without this, several parallel requests would each start their own refresh.
 * They raced: the first to return rotated the refresh token, and the others then
 * replayed with either a stale token or a token the server had already rotated
 * away -- surfacing as spurious logouts and failed requests.
 *
 * Concurrent callers await the same refresh, and `_retry` on the original
 * request stops the replayed request from looping.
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
 *   - Base URL
 *   - Authorization header injection
 *   - X-Workspace-ID header injection
 *   - 401 → token refresh flow (serialised, see ensureRefresh)
 *   - 400 with workspace-required message → window event (app redirects)
 *   - Standard error unwrapping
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

  // Request interceptor — attach auth token + workspace context
  client.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
      const token = getStoredAccessToken()
      if (token) {
        config.headers.Authorization = `Bearer ${token}`
      }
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
        !originalRequest.url?.includes('/auth/refresh')
      ) {
        originalRequest._retry = true
        try {
          await ensureRefresh()
          const newToken = getStoredAccessToken()
          if (newToken) {
            originalRequest.headers.Authorization = `Bearer ${newToken}`
          }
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
  const refreshToken = browserGet(TOKEN_KEYS.REFRESH)
  if (!refreshToken) throw new Error('No refresh token')

  const response = await axios.post<{ data: AuthTokens }>(
    `${API_BASE_URL}/api/v1/auth/refresh`,
    null,
    { headers: { Authorization: `Bearer ${refreshToken}` } },
  )

  writeTokens(response.data.data)
}
