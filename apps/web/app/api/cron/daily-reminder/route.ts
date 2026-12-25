import { NextRequest, NextResponse } from 'next/server'
import { isAuthorizedCron } from '@/lib/cron-auth'
import { sendPush } from '@/lib/push'
import { supabaseAdmin } from '@/lib/supabase/admin'

/** Early evening: a nudge for students who have not done today's five questions. */
export async function POST(request: NextRequest) {
  if (!isAuthorizedCron(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { data, error } = await supabaseAdmin.rpc('daily_five_reminder_devices')
  if (error) return NextResponse.json({ error: 'The devices could not be read.' }, { status: 500 })
  return NextResponse.json(await sendPush(data.map(({ streak, ...device }) => ({
    ...device,
    title: streak > 1 ? `Keep your ${streak}-day streak` : 'Your five questions are waiting',
    body: 'They take about five minutes.',
    path: '/student/train',
  }))))
}
