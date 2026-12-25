import { NextRequest, NextResponse } from 'next/server'
import { getSessionUser, isStudent } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import type { Json } from '../../../../../../supabase/types/database.types'

const signInFirst = () => NextResponse.json({ error: 'Sign in as a student first.' }, { status: 401 })

/** Today's questions, or today's result. The database picks and grades them. */
export async function GET() {
  const user = await getSessionUser()
  if (!user || !isStudent(user)) return signInFirst()
  const supabase = await createClient()
  const [{ data: streak }, questions] = await Promise.all([
    supabase.from('daily_five_streaks').select('current_streak, longest_streak, freezes_remaining').eq('user_id', user.id).maybeSingle(),
    supabase.rpc('get_daily_five_questions', { p_user_id: user.id }),
  ])
  if (!questions.error) return NextResponse.json({ completed: false, questions: questions.data, streak })
  if (questions.error.message.startsWith('Already completed')) {
    const { data: result } = await supabase.from('daily_five_attempts').select('submitted_at, correct_count, accuracy_rate, flagged, question_ids')
      .eq('user_id', user.id).not('submitted_at', 'is', null).order('attempt_date', { ascending: false }).limit(1).maybeSingle()
    return NextResponse.json({ completed: true, result: result && { ...result, total_questions: result.question_ids.length }, streak })
  }
  console.error('[GET /api/student/daily-five]', questions.error.message)
  const empty = questions.error.message.startsWith('At least five')
  return NextResponse.json({ error: empty ? 'The question bank has too few questions. Tell your placement team.' : 'Today’s questions could not be loaded.' }, { status: 503 })
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser()
  if (!user || !isStudent(user)) return signInFirst()
  const body = await request.json().catch(() => null) as { answers?: unknown } | null
  if (!body?.answers || typeof body.answers !== 'object' || Array.isArray(body.answers)) {
    return NextResponse.json({ error: 'Answers are required.' }, { status: 400 })
  }
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('submit_daily_five_answers', { p_user_id: user.id, p_answers: body.answers as Json })
  if (error) {
    console.error('[POST /api/student/daily-five]', error.message)
    return NextResponse.json({ error: 'Your answers could not be saved. Please try again.' }, { status: 503 })
  }
  return NextResponse.json({ success: true, result: data })
}
