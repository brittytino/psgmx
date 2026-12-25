import { NextRequest, NextResponse } from 'next/server'
import { createSessionClient, type CookieToSet } from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  const cookies: CookieToSet[] = []
  const supabase = createSessionClient({
    getAll: () => request.cookies.getAll(),
    setAll: (incoming) => cookies.push(...incoming),
  })
  await supabase.auth.signOut({ scope: 'local' })
  const response = NextResponse.json({ success: true })
  cookies.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
  return response
}
