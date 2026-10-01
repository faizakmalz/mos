import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

/**
 * Route protection middleware.
 * Per docs: Protected Route — user must be authenticated to access app routes.
 *
 * Public routes: /login, /register, /api/*
 * Protected routes: everything else
 *
 * Token validation against the API happens in Phase 1.
 * This middleware checks for the presence of the access token cookie.
 */

const PUBLIC_ROUTES = ['/login', '/register']
const AUTH_COOKIE = 'mos_access_token'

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
  const accessToken = request.cookies.get(AUTH_COOKIE)?.value

  // Redirect unauthenticated users from protected routes to login
  if (!isPublicRoute && !accessToken) {
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('callbackUrl', pathname)
    return NextResponse.redirect(loginUrl)
  }

  // Redirect authenticated users away from auth pages
  if (isPublicRoute && accessToken) {
    return NextResponse.redirect(new URL('/dashboard', request.url))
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
