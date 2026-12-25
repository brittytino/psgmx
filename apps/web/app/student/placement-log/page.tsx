import { redirect } from 'next/navigation'

// Historical bookmarks now land on the faculty-reviewed pattern library.
export default function LegacyPlacementLogPage() {
  redirect('/student/interview-patterns')
}
