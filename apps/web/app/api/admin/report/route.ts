import { NextRequest, NextResponse } from 'next/server'
import { canManage, getUserFromRequest } from '@/lib/auth'
import { supabaseAdmin } from '@/lib/supabase/admin'

export interface ReportRow {
  id: string
  regNo: string
  name: string
  section: string
  attendancePct: number | null
  dailyFive: number
  tasksDone: number
  leetcode: number | null
}

const DAYS = 30

/** What each student of a batch did in the last 30 days. */
export async function GET(request: NextRequest) {
  const user = await getUserFromRequest(request)
  if (!user) return NextResponse.json({ error: 'Sign in again.' }, { status: 401 })
  const batchId = request.nextUrl.searchParams.get('batch_id') ?? ''
  if (!batchId || !(await canManage(user, 'view_batch_analytics', batchId))) {
    return NextResponse.json({ error: 'You cannot see reports of this batch.' }, { status: 403 })
  }

  const since = new Date(Date.now() - DAYS * 86_400_000).toISOString().slice(0, 10)
  const [students, attempts, tasks, attendance, leetcode] = await Promise.all([
    supabaseAdmin.from('users').select('id, reg_no, name, batch, leetcode_username').eq('batch_id', batchId).eq('role_label', 'Student').order('reg_no'),
    supabaseAdmin.from('daily_five_attempts').select('user_id, users!inner(batch_id)').eq('users.batch_id', batchId).not('submitted_at', 'is', null).gte('attempt_date', since).limit(20_000),
    supabaseAdmin.from('task_completions').select('user_id, users!task_completions_user_id_fkey!inner(batch_id)').eq('users.batch_id', batchId).eq('completed', true).gte('task_date', since).limit(20_000),
    supabaseAdmin.from('placement_attendance_summary').select('user_id, attendance_pct').eq('batch_id', batchId),
    supabaseAdmin.from('leetcode_stats').select('username, total_solved'),
  ])
  const failed = [students, attempts, tasks, attendance, leetcode].find((result) => result.error)
  if (failed?.error) {
    console.error('[/api/admin/report]', failed.error.message)
    return NextResponse.json({ error: 'The report could not be loaded.' }, { status: 500 })
  }

  const tally = (rows: Array<{ user_id: string }> | null) => {
    const counts = new Map<string, number>()
    for (const row of rows ?? []) counts.set(row.user_id, (counts.get(row.user_id) ?? 0) + 1)
    return counts
  }
  const dailyFive = tally(attempts.data)
  const tasksDone = tally(tasks.data)
  const present = new Map((attendance.data ?? []).map((row) => [row.user_id, row.attendance_pct]))
  const solved = new Map((leetcode.data ?? []).map((row) => [row.username.toLowerCase(), row.total_solved]))

  const rows: ReportRow[] = (students.data ?? []).map((student) => ({
    id: student.id,
    regNo: student.reg_no,
    name: student.name,
    section: student.batch ?? '',
    attendancePct: present.get(student.id) ?? null,
    dailyFive: dailyFive.get(student.id) ?? 0,
    tasksDone: tasksDone.get(student.id) ?? 0,
    leetcode: student.leetcode_username ? solved.get(student.leetcode_username.toLowerCase()) ?? null : null,
  }))
  return NextResponse.json({ rows }, { headers: { 'Cache-Control': 'private, no-store' } })
}
