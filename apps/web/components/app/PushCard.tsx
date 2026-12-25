'use client'

import { useState } from 'react'
import { BellRing } from 'lucide-react'
import { Badge, Button, Card } from '@/components/kit'
import { useInstall, usePush } from './device'

/** Switches notifications on for this phone or computer. */
export default function PushCard() {
  const { state, enable, disable } = usePush()
  const { platform } = useInstall()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const run = (action: () => Promise<void>) => async () => {
    setBusy(true)
    setError('')
    await action().catch((cause: Error) => setError(cause.message))
    setBusy(false)
  }

  const explanation = {
    checking: '',
    on: 'New announcements, sessions and reminders reach this device.',
    off: 'Hear about announcements, sessions and your daily questions, even when the app is closed.',
    blocked: 'Notifications are blocked for this site. Allow them in your browser’s settings, then come back.',
    unsupported: platform === 'ios' ? 'On an iPhone, add the app to your home screen first. Then open it from there.' : 'This browser cannot show notifications.',
  }[state]

  return (
    <Card title="Notifications on this device" description={explanation} actions={state === 'on' && <Badge tone="good">On</Badge>}>
      {state === 'off' && <Button busy={busy} onClick={run(enable)}><BellRing className="h-4 w-4" /> Switch on</Button>}
      {state === 'on' && <Button variant="secondary" busy={busy} onClick={run(disable)}>Switch off</Button>}
      {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{error}</p>}
    </Card>
  )
}
