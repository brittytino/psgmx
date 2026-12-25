import Link from 'next/link'
import Logo from '@/components/basic/Logo'
import { PROJECT_AUTHOR_URL, PROJECT_URL } from '@/lib/project'
import { getSettings } from '@/lib/settings/server'

/** Header and footer of the pages anyone can open. */
export default async function SitePage({ children }: { children: React.ReactNode }) {
  const { branding, institution } = await getSettings()
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-5">
        <Link href="/" className="flex items-center gap-2.5 font-heading text-lg font-bold"><Logo size={34} /> {branding.app_name}</Link>
        <Link href="/login" className="rounded-xl border border-border-light bg-white px-4 py-2.5 text-sm font-bold hover:bg-black/[.03]">Sign in</Link>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="mx-auto flex w-full max-w-6xl flex-col gap-3 border-t border-border-light px-5 py-6 text-[13px] text-text-muted sm:flex-row sm:justify-between">
        <p>{branding.footer_text || [institution.department, institution.name].filter(Boolean).join(', ')}</p>
        <nav className="flex flex-wrap gap-x-5 gap-y-2">
          <Link href="/install" className="hover:text-text-main">Get the app</Link>
          <Link href="/privacy" className="hover:text-text-main">Privacy</Link>
          <Link href="/terms" className="hover:text-text-main">Terms</Link>
          {branding.support_email && <a href={`mailto:${branding.support_email}`} className="hover:text-text-main">Contact</a>}
          <span><a href={PROJECT_URL} className="hover:text-text-main">Open source</a>, made by <a href={PROJECT_AUTHOR_URL} className="hover:text-text-main">brittytino</a></span>
        </nav>
      </footer>
    </div>
  )
}

/** Text written under Admin > Settings: blank lines separate paragraphs, "# " starts a heading. */
export function PlainText({ text }: { text: string }) {
  return (
    <div className="space-y-4 text-[15px] leading-7">
      {text.split(/\n\s*\n/).map((block, index) => (/^#+\s/.test(block)
        ? <h2 key={index} className="pt-4 text-lg">{block.replace(/^#+\s*/, '')}</h2>
        : <p key={index} className="whitespace-pre-line">{block}</p>))}
    </div>
  )
}
