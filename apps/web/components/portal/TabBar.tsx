'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LayoutGrid } from 'lucide-react'
import { activeHref, tabsFor, type NavGroup, type Portal } from './navigation'

/** The main pages within thumb's reach. Phones and small tablets only. */
export default function TabBar({ portal, groups, onMore }: { portal: Portal; groups: NavGroup[]; onMore: () => void }) {
  const pathname = usePathname()
  const tabs = tabsFor(portal, groups)
  const current = activeHref(pathname, groups.flatMap((group) => group.items), portal)
  const inTabs = tabs.some((tab) => tab.href === current)
  const tabClass = (active: boolean) => `flex min-h-[60px] flex-1 flex-col items-center justify-center gap-1 text-xs font-semibold ${active ? 'text-text-main' : 'text-text-muted'}`
  const pill = (active: boolean) => `flex h-7 w-14 items-center justify-center rounded-full transition-colors ${active ? 'bg-brand text-on-brand' : ''}`

  return (
    <nav aria-label="Main pages" className="flex shrink-0 border-t border-border-light bg-white px-1 pb-[env(safe-area-inset-bottom)] lg:hidden">
      {tabs.map(({ href, name, icon: Icon }) => (
        <Link key={href} href={href} aria-current={href === current ? 'page' : undefined} className={tabClass(href === current)}>
          <span className={pill(href === current)}><Icon className="h-5 w-5" aria-hidden="true" /></span>
          {name}
        </Link>
      ))}
      <button type="button" onClick={onMore} className={tabClass(!inTabs)}>
        <span className={pill(!inTabs)}><LayoutGrid className="h-5 w-5" aria-hidden="true" /></span>
        More
      </button>
    </nav>
  )
}
