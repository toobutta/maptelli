import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

// Routes that require authentication
const protectedRoutes = ['/dashboard', '/map', '/settings']

// Routes that should redirect to dashboard if already authenticated
const authRoutes = ['/login', '/signup']

// Token cookie name
const TOKEN_COOKIE = 'auth_token'

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Check if this is a protected route
  const isProtectedRoute = protectedRoutes.some((route) =>
    pathname.startsWith(route)
  )

  // Check if this is an auth route (login/signup)
  const isAuthRoute = authRoutes.some((route) => pathname.startsWith(route))

  // Get token from cookies
  const token = request.cookies.get(TOKEN_COOKIE)?.value

  // If accessing protected route without token, redirect to login
  if (isProtectedRoute && !token) {
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('redirect', pathname)
    return NextResponse.redirect(loginUrl)
  }

  // If already authenticated and accessing auth routes, redirect to dashboard
  if (isAuthRoute && token) {
    const redirectUrl = new URL('/dashboard', request.url)
    return NextResponse.redirect(redirectUrl)
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/map',
    '/settings/:path*',
    '/login',
    '/signup',
  ],
}
