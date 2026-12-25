import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { authCookieName, supabaseAnonKey, supabaseServerUrl } from '@/lib/env'
import type { Database } from '../../../../supabase/types/database.types'

export interface CookieToSet {
  name: string
  value: string
  options: CookieOptions
}

interface CookieAdapter {
  getAll: () => { name: string; value: string }[]
  setAll: (cookies: CookieToSet[]) => void
}

/** A client that acts as the signed-in person, with cookies from anywhere. */
export function createSessionClient(cookies: CookieAdapter) {
  const url = supabaseServerUrl()
  const key = supabaseAnonKey()
  if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_ANON_KEY must be set.')
  return createServerClient<Database>(url, key, { cookies, cookieOptions: { name: authCookieName() } })
}

export async function createClient() {
  const { cookies } = await import('next/headers')
  const cookieStore = await cookies()
  return createSessionClient({
    getAll: () => cookieStore.getAll(),
    setAll: (cookiesToSet) => {
      try {
        cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
      } catch {
        // Server Components cannot set cookies. The proxy refreshes the session.
      }
    },
  })
}
