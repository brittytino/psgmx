// Where the backend lives. Values are read when the server runs, not when it is
// built, so one Docker image works for every college. The NEXT_PUBLIC_ names are
// still accepted for hosted deployments such as Vercel.

export interface PublicEnv {
  supabaseUrl: string
  supabaseAnonKey: string
}

declare global {
  interface Window {
    __APP_ENV__?: PublicEnv
  }
}

const read = (name: string) => process.env[name]?.trim() || ''

/** The address browsers use. */
export function supabasePublicUrl(): string {
  return read('SUPABASE_PUBLIC_URL') || read('NEXT_PUBLIC_SUPABASE_URL') || read('SUPABASE_URL')
}

/** The address this server uses. In Docker that is an internal hostname. */
export function supabaseServerUrl(): string {
  return read('SUPABASE_URL') || supabasePublicUrl()
}

export function supabaseAnonKey(): string {
  return read('SUPABASE_ANON_KEY') || read('NEXT_PUBLIC_SUPABASE_ANON_KEY')
}

export function publicEnv(): PublicEnv {
  if (typeof window !== 'undefined' && window.__APP_ENV__) return window.__APP_ENV__
  return { supabaseUrl: supabasePublicUrl(), supabaseAnonKey: supabaseAnonKey() }
}

/** The address people open, used in emails. */
export function appUrl(requestOrigin?: string): string {
  const configured = read('APP_URL') || read('NEXT_PUBLIC_APP_URL')
  return (configured || requestOrigin || 'http://localhost:3000').replace(/\/+$/, '')
}

/**
 * Supabase derives the session cookie's name from its URL. Server and browser
 * may use different URLs for the same backend, so the name is always derived
 * from the public one.
 */
export function authCookieName(): string {
  const { supabaseUrl } = publicEnv()
  try {
    return `sb-${new URL(supabaseUrl).hostname.split('.')[0]}-auth-token`
  } catch {
    return 'sb-placement-auth-token'
  }
}
