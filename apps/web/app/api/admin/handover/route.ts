import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/** Passes the superadmin role from a graduating batch to the next. The database checks the caller. */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null) as Record<string, unknown> | null
  const text = (key: string) => (typeof body?.[key] === 'string' ? (body[key] as string).trim() : '')
  if (!text('from_batch') || !text('to_batch') || !text('new_representative')) {
    return NextResponse.json({ error: 'Choose both batches and the new representative.' }, { status: 400 })
  }
  const supabase = await createClient()
  const { error } = await supabase.rpc('handover_placement_rep', {
    p_outgoing_batch_code: text('from_batch'),
    p_incoming_batch_code: text('to_batch'),
    p_incoming_identity: text('new_representative'),
  })
  if (error) return NextResponse.json({ error: error.message }, { status: error.code === '42501' ? 403 : 409 })
  return NextResponse.json({ success: true })
}
