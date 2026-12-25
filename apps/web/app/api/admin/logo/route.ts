import { randomUUID } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { requireSuperadmin } from '@/lib/auth'
import { supabasePublicUrl } from '@/lib/env'
import { supabaseAdmin } from '@/lib/supabase/admin'

const MAX_BYTES = 2 * 1024 * 1024

/** Decided by content, not by the name or type the browser claims. SVG is refused: it can carry scripts. */
function imageType(bytes: Uint8Array): { mime: string; extension: string } | null {
  const starts = (...signature: number[]) => signature.every((byte, index) => bytes[index] === byte)
  if (starts(0x89, 0x50, 0x4e, 0x47)) return { mime: 'image/png', extension: 'png' }
  if (starts(0xff, 0xd8, 0xff)) return { mime: 'image/jpeg', extension: 'jpg' }
  if (starts(0x52, 0x49, 0x46, 0x46) && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return { mime: 'image/webp', extension: 'webp' }
  if (starts(0x00, 0x00, 0x01, 0x00)) return { mime: 'image/x-icon', extension: 'ico' }
  return null
}

export async function POST(request: NextRequest) {
  if (!(await requireSuperadmin(request))) return NextResponse.json({ error: 'Only a superadmin can change the logo.' }, { status: 403 })
  const file = (await request.formData().catch(() => null))?.get('file')
  if (!(file instanceof File)) return NextResponse.json({ error: 'Choose a picture.' }, { status: 400 })
  if (file.size > MAX_BYTES) return NextResponse.json({ error: 'The picture must be smaller than 2 MB.' }, { status: 400 })

  const bytes = new Uint8Array(await file.arrayBuffer())
  const type = imageType(bytes)
  if (!type) return NextResponse.json({ error: 'Use a PNG, JPEG, WebP or ICO picture.' }, { status: 400 })

  const path = `${randomUUID()}.${type.extension}`
  const { error } = await supabaseAdmin.storage.from('branding').upload(path, bytes, { contentType: type.mime, cacheControl: '31536000' })
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ url: `${supabasePublicUrl().replace(/\/+$/, '')}/storage/v1/object/public/branding/${path}` })
}
