'use client'

import { Button, Mascot } from '@/components/kit'

export default function ErrorPage({ error }: { error: Error & { digest?: string } }) {
  return (
    <main className="mx-auto flex min-h-[70dvh] max-w-md flex-col items-center justify-center gap-4 px-5 text-center">
      <Mascot pose="sit" size={170} />
      <h1 className="text-3xl">Something went wrong</h1>
      <p className="text-text-muted">Try again. If it keeps happening, tell your placement team{error.digest ? ` and mention ${error.digest}` : ''}.</p>
      <Button onClick={() => window.location.reload()}>Try again</Button>
    </main>
  )
}
