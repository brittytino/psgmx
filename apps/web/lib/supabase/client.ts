import { createBrowserClient } from '@supabase/ssr'
import { authCookieName, publicEnv } from '@/lib/env'
import type { Database } from '../../../../supabase/types/database.types'

export function createClient() {
  const { supabaseUrl, supabaseAnonKey } = publicEnv()
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('SUPABASE_PUBLIC_URL and SUPABASE_ANON_KEY must be set on the server.')
  }
  return createBrowserClient<Database>(supabaseUrl, supabaseAnonKey, {
    cookieOptions: { name: authCookieName() },
  })
}
