import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { supabaseServerUrl } from '@/lib/env'
import type { Database } from '../../../../supabase/types/database.types'

let client: SupabaseClient<Database> | null = null

function connect(): SupabaseClient<Database> {
  if (client) return client
  const url = supabaseServerUrl()
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set.')
  client = createClient<Database>(url, key, { auth: { autoRefreshToken: false, persistSession: false } })
  return client
}

/**
 * Bypasses row level security: check who is asking before every use. Connects on
 * first use, so building the app needs no credentials.
 */
export const supabaseAdmin = new Proxy({} as SupabaseClient<Database>, {
  get(_target, property) {
    const target = connect()
    const value = Reflect.get(target, property, target)
    return typeof value === 'function' ? value.bind(target) : value
  },
})
