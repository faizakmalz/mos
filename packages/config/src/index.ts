/** Shared config package — consumed by apps via tsconfig paths */
export const APP_NAME = 'ManagementOS'
export const API_VERSION = 'v1'

/** Default pagination */
export const DEFAULT_PAGE_SIZE = 20
export const MAX_PAGE_SIZE = 100

/** Auth cookie name (matches middleware.ts) */
export const AUTH_COOKIE_NAME = 'mos_access_token'
export const REFRESH_COOKIE_NAME = 'mos_refresh_token'
export const WORKSPACE_STORAGE_KEY = 'mos_workspace_id'
