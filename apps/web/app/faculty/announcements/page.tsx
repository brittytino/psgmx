import type { Metadata } from 'next'
import { PageHeader } from '@/components/kit'
import { LiveAnnouncements } from '@/components/LiveAnnouncements'

export const metadata: Metadata = { title: 'Announcements' }

export default function FacultyAnnouncementsPage() {
  return <><PageHeader title="Announcements" description="News for every batch you look after." /><LiveAnnouncements audience="all-visible" /></>
}
