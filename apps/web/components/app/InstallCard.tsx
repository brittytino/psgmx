'use client'

import { Download, EllipsisVertical, MonitorDown, Share, SquarePlus } from 'lucide-react'
import { Badge, Button } from '@/components/kit'
import { useInstall } from './device'

const Step = ({ number, children }: { number: number; children: React.ReactNode }) => (
  <li className="flex items-center gap-3 text-[15px] text-text-main">
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 font-heading font-bold text-brand-800">{number}</span>
    <span>{children}</span>
  </li>
)
const icon = 'mx-0.5 inline h-[18px] w-[18px] align-[-3px]'

/** One button where the browser allows it, otherwise the steps for this phone. */
export default function InstallCard() {
  const { platform, install } = useInstall()
  if (platform === null) return <div className="h-40" />
  if (platform === 'installed') return <Badge tone="good">Installed on this device</Badge>
  if (platform === 'ready') return <Button onClick={() => void install()} className="h-14 px-7 text-base"><Download className="h-5 w-5" /> Install the app</Button>
  return (
    <ol className="space-y-4">
      {platform === 'ios' && <>
        <Step number={1}>Open this page in <strong>Safari</strong></Step>
        <Step number={2}>Tap <strong>Share</strong> <Share className={icon} /></Step>
        <Step number={3}>Choose <strong>Add to Home Screen</strong> <SquarePlus className={icon} /></Step>
      </>}
      {platform === 'android' && <>
        <Step number={1}>Open this page in <strong>Chrome</strong></Step>
        <Step number={2}>Tap the menu <EllipsisVertical className={icon} /></Step>
        <Step number={3}>Choose <strong>Install app</strong> or <strong>Add to Home screen</strong></Step>
      </>}
      {platform === 'desktop' && <>
        <Step number={1}>Open this page in <strong>Chrome</strong> or <strong>Edge</strong></Step>
        <Step number={2}>Click the install icon <MonitorDown className={icon} /> in the address bar</Step>
      </>}
    </ol>
  )
}
