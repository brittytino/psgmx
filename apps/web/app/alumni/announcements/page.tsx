import type { Metadata } from 'next'
import { PageHeader } from '@/components/kit'
import { LiveAnnouncements } from '@/components/LiveAnnouncements'

export const metadata: Metadata = { title: 'Inbox' }

export default function AlumniAnnouncementsPage() {
  return <><PageHeader title="Inbox" pose="sit" description="News from your college and your batch." /><LiveAnnouncements audience="my-batch" /></>
}
