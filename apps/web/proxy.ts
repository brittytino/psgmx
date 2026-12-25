// Runs before every page: refreshes the session, and sends people to the portal
// they may open. The database checks every read and write again.
import { NextResponse, type NextRequest } from 'next/server'
import { canOpen, dashboardPath, type RoleFlags } from '@/lib/access'
import { isPathEnabled } from '@/lib/settings/schema'
import { getSettings } from '@/lib/settings/server'
import { createSessionClient } from '@/lib/supabase/server'

const PUBLIC_PAGES = ['/', '/login', '/setup', '/download', '/privacy', '/terms']

const isPublic = (pathname: string) =>
  PUBLIC_PAGES.some((page) => pathname === page || (page !== '/' && pathname.startsWith(`${page}/`)))

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  // API routes check the caller themselves; the mobile app uses bearer tokens.
  if (pathname.startsWith('/api/')) {
    return request.method === 'OPTIONS' ? new NextResponse(null, { status: 204 }) : NextResponse.next()
  }

  const redirectTo = (path: string, response?: NextResponse) => {
    const redirect = NextResponse.redirect(new URL(path, request.url))
    response?.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie))
    return redirect
  }

  const settings = await getSettings()
  if (isPublic(pathname)) {
    return isPathEnabled(pathname, settings) ? NextResponse.next() : redirectTo('/')
  }

  let response = NextResponse.next({ request })
  const supabase = createSessionClient({
    getAll: () => request.cookies.getAll(),
    setAll: (cookies) => {
      cookies.forEach(({ name, value }) => request.cookies.set(name, value))
      response = NextResponse.next({ request })
      cookies.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
    },
  })

  const { data: { user } } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }))
  if (!user) return redirectTo(`/login?redirect=${encodeURIComponent(pathname)}`)

  const { data: rows, error } = await supabase.rpc('get_my_profile')
  if (error) return new NextResponse('The server cannot reach its database. Please try again shortly.', { status: 503 })
  const profile = rows?.[0]
  if (!profile) return redirectTo('/login?error=not-on-roster', response)

  const roleLabel = profile.role_label
  const roles = profile.roles as RoleFlags
  const home = dashboardPath(roleLabel, roles)

  const onboarding = pathname.startsWith('/onboarding')
  if (roleLabel === 'Student' && !profile.onboarding_complete && !onboarding) {
    return redirectTo('/onboarding/first-login', response)
  }
  if (pathname !== home && (!canOpen(pathname, { roleLabel, roles }) || !isPathEnabled(pathname, settings))) {
    return redirectTo(home, response)
  }
  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|monaco/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|webmanifest)$).*)'],
}
