'use client'

import { useSettings } from '@/components/providers/settings-provider'

/** The installation's logo, or the built-in mascot. */
export default function Logo({ size = 40, className = '' }: { size?: number; className?: string }) {
  const { branding } = useSettings()
  return (
     
    <img src={branding.logo_url || '/logo.png'} alt="" width={size} height={size} style={{ width: size, height: size }} className={`shrink-0 object-contain ${className}`} />
  )
}
