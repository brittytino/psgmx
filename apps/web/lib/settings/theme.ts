import type { CSSProperties } from 'react'

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Text colour that stays readable on the chosen brand colour. */
export function textOn(hex: string): '#FFFFFF' | '#1A1A1A' {
  return luminance(hex) > 0.42 ? '#1A1A1A' : '#FFFFFF'
}

export function brandStyle(primaryColor: string): CSSProperties {
  const color = /^#[0-9a-f]{6}$/i.test(primaryColor) ? primaryColor : '#FF5A1F'
  return { '--brand': color, '--on-brand': textOn(color) } as CSSProperties
}
