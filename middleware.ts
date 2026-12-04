import { NextResponse } from 'next/server'
import { auth } from '@/auth'

const bypass = process.env.NODE_ENV === 'development' && !!process.env.DEV_USER_EMAIL

export default auth((req) => {
  if (bypass) return NextResponse.next()
  if (req.nextUrl.pathname.startsWith('/login')) return NextResponse.next()
  if (!req.auth?.user) return NextResponse.redirect(new URL('/login', req.url))
  return NextResponse.next()
})

export const config = {
  // API routes check the session themselves and answer 401 instead of redirecting.
  matcher: ['/((?!api|_next/static|_next/image|icons|sw.js|manifest.webmanifest|app-icon|favicon.ico).*)'],
}
