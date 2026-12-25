import { NextRequest, NextResponse } from 'next/server'
import { clearSettingsCache } from '@/lib/settings/server'
import { createClient } from '@/lib/supabase/server'
import type { Json } from '../../../../../../supabase/types/database.types'

/** Saves one section. The database checks the caller's role and every value. */
export async function PUT(request: NextRequest) {
  const body = await request.json().catch(() => null) as { section?: unknown; values?: unknown } | null
  if (typeof body?.section !== 'string' || !body.values || typeof body.values !== 'object') {
    return NextResponse.json({ error: 'The request was not valid.' }, { status: 400 })
  }
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('update_org_settings', { p_section: body.section, p_values: body.values as Json })
  if (error) {
    const status = error.code === '42501' ? 403 : error.code === '22023' ? 400 : 500
    return NextResponse.json({ error: error.message }, { status })
  }
  clearSettingsCache()
  return NextResponse.json({ success: true, values: data })
}
