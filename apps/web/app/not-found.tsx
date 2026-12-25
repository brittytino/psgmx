import Link from 'next/link'
import { Mascot } from '@/components/kit'
import { buttonClass } from '@/components/styles'

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-5 text-center">
      <Mascot pose="read" size={170} />
      <h1 className="text-3xl">This page does not exist</h1>
      <p className="text-text-muted">The link may be old, or the page may have been removed.</p>
      <Link href="/" className={buttonClass()}>Go to the start</Link>
    </main>
  )
}
