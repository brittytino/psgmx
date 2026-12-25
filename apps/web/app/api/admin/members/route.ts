import { NextRequest, NextResponse } from 'next/server'
import { getUserFromRequest, type SessionUser } from '@/lib/auth'
import { importRoster, removeMember, RosterError, saveMember, type MemberInput } from '@/lib/roster'
import { getSettings } from '@/lib/settings/server'

const MAX_IMPORT = 2000

async function handle(request: NextRequest, action: (actor: SessionUser, body: Record<string, unknown>) => Promise<unknown>) {
  const actor = await getUserFromRequest(request)
  if (!actor) return NextResponse.json({ error: 'Sign in again.' }, { status: 401 })
  const body = await request.json().catch(() => null) as Record<string, unknown> | null
  if (!body) return NextResponse.json({ error: 'The request was not valid.' }, { status: 400 })
  try {
    return NextResponse.json({ success: true, ...(await action(actor, body) as object | undefined) })
  } catch (error) {
    if (error instanceof RosterError) return NextResponse.json({ error: error.message }, { status: error.status })
    console.error('[/api/admin/members]', error)
    return NextResponse.json({ error: 'The roster could not be changed. Please try again.' }, { status: 500 })
  }
}

/** Import many members into one batch. */
export const POST = (request: NextRequest) => handle(request, async (actor, body) => {
  if (typeof body.batch_id !== 'string' || !Array.isArray(body.members)) throw new RosterError('Choose a batch and a file.')
  if (body.members.length > MAX_IMPORT) throw new RosterError(`Import at most ${MAX_IMPORT} people at a time.`)
  const { identity } = await getSettings()
  return { results: await importRoster(actor, body.batch_id, body.members, identity) }
})

/** Add or change one member. */
export const PUT = (request: NextRequest) => handle(request, async (actor, body) => {
  const { identity } = await getSettings()
  await saveMember(actor, body as MemberInput, identity)
})

export const DELETE = (request: NextRequest) => handle(request, async (actor, body) => {
  if (typeof body.key !== 'string') throw new RosterError('Choose a member.')
  await removeMember(actor, body.key, body.erase === true)
})
