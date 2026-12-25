import { NextRequest, NextResponse } from 'next/server'
import { dashboardPath } from '@/lib/access'
import { getUserFromRequest } from '@/lib/auth'
import { profileUpdate } from '@/lib/profile-input'
import { supabaseAdmin } from '@/lib/supabase/admin'

/** Changes the caller's own profile. Name, email and batch come from the roster. */
export async function PUT(request: NextRequest) {
  const user = await getUserFromRequest(request)
  if (!user) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 })
  const update = profileUpdate(await request.json().catch(() => null))
  if (typeof update === 'string') return NextResponse.json({ error: update }, { status: 400 })
  const { error } = await supabaseAdmin.from('users').update({ ...update, updated_at: new Date().toISOString() }).eq('id', user.id)
  if (error) {
    console.error('[PUT /api/user/profile]', error.message)
    return NextResponse.json({ error: error.code === '23505' ? 'Someone else already uses this LeetCode username.' : 'Your profile could not be saved.' }, { status: error.code === '23505' ? 409 : 500 })
  }
  return NextResponse.json({ success: true, redirect: dashboardPath(user.roleLabel, user.roles) })
}
