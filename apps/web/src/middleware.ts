import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

/**
 * Route protection middleware.
 *
 * Auth pages redirect already-signed-in users to /dashboard.
 * Other public routes (such as /invite/[token]) stay reachable both before
 * and after authentication so invite acceptance completes cleanly.
 */
const AUTH_PAGES = ['/login', '/register', '/forgot-password', '/reset-password']
const PUBLIC_ROUTES = [...AUTH_PAGES, '/invite', '/portal', '/privacy']
const ACCESS_COOKIE = 'mos_access_token'
const REFRESH_COOKIE = 'mos_refresh_token'

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Allow public assets and API routes through
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname.startsWith('/favicon') ||
    pathname.includes('.')
  ) {
    return NextResponse.next()
  }

  const isPublicRoute = PUBLIC_ROUTES.some((route) => pathname.startsWith(route))
  const isAuthPage = AUTH_PAGES.some((route) => pathname.startsWith(route))
  const hasSessionCookie = Boolean(
    request.cookies.get(ACCESS_COOKIE)?.value || request.cookies.get(REFRESH_COOKIE)?.value,
  )

  // Redirect unauthenticated users from protected routes to login
  if (!isPublicRoute && !hasSessionCookie) {
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('callbackUrl', pathname)
    return NextResponse.redirect(loginUrl)
  }

  // Redirect authenticated users away from auth pages (but NOT /invite)
  if (isAuthPage && hasSessionCookie) {
    return NextResponse.redirect(new URL('/home', request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization)
     * - favicon.ico
     */
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
}
