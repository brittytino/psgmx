import { NextRequest, NextResponse } from 'next/server'
import { isAuthorizedCron } from '@/lib/cron-auth'
import { sendPush } from '@/lib/push'
import { supabaseAdmin } from '@/lib/supabase/admin'

/** Every minute: sends new notifications and announcements to people's devices. */
export async function POST(request: NextRequest) {
  if (!isAuthorizedCron(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { data, error } = await supabaseAdmin.rpc('take_push_queue')
  if (error) return NextResponse.json({ error: 'The queue could not be read.' }, { status: 500 })
  return NextResponse.json(await sendPush(data))
}
