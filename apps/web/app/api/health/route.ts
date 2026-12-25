import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { version } from '../../../package.json'

export const dynamic = 'force-dynamic'

/** For monitoring and the container health check. Details go to the log only. */
export async function GET() {
  const started = Date.now()
  const { error } = await supabaseAdmin.from('org_settings').select('key', { count: 'exact', head: true })
    .then((result) => result, (cause: unknown) => ({ error: cause as Error }))
  if (error) console.error('[health]', error.message)
  return NextResponse.json({ status: error ? 'degraded' : 'healthy', version, database_ms: Date.now() - started }, { status: error ? 503 : 200 })
}
