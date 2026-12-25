'use client'

import React, { useState } from 'react'

const TONES = [
  ['#FFE4D6', '#9A3412'], ['#FEF3C7', '#92400E'], ['#DCFCE7', '#166534'], ['#CCFBF1', '#115E59'],
  ['#DBEAFE', '#1E40AF'], ['#EDE9FE', '#5B21B6'], ['#FCE7F3', '#9D174D'], ['#E7E5E4', '#44403C'],
]

export function initials(name?: string | null): string {
  const words = (name || '').trim().split(/\s+/).filter(Boolean)
  if (!words.length) return '?'
  return (words[0][0] + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase()
}

function toneFor(name?: string | null) {
  const sum = [...(name || '?')].reduce((total, char) => total + char.charCodeAt(0), 0)
  return TONES[sum % TONES.length]
}

interface AvatarProps {
  name?: string | null
  avatarUrl?: string | null
  size?: number
  className?: string
}

/** The person's picture, or their initials. Drawn locally: no name leaves the server. */
export default function Avatar({ name, avatarUrl, size = 36, className = '' }: AvatarProps) {
  const [broken, setBroken] = useState(false)
  const picture = avatarUrl && /^(https?:|data:image\/)/.test(avatarUrl) && !broken ? avatarUrl : null
  const [background, color] = toneFor(name)
  const rounding = /\brounded-/.test(className) ? '' : 'rounded-full'
  return (
    <span
      style={{ width: size, height: size, background, color, fontSize: size * 0.38 }}
      className={`inline-flex shrink-0 select-none items-center justify-center overflow-hidden font-black ${rounding} ${className}`}
      aria-hidden="true"
    >
      {picture ? (
         
        <img src={picture} alt="" width={size} height={size} onError={() => setBroken(true)} className="h-full w-full object-cover" loading="lazy" />
      ) : initials(name)}
    </span>
  )
}
