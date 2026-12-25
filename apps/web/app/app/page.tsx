import { redirect } from 'next/navigation'
import { dashboardPath } from '@/lib/access'
import { getSessionUser } from '@/lib/auth'

/** Sends people to their own portal. */
export default async function AppPage() {
  const user = await getSessionUser()
  redirect(user ? dashboardPath(user.roleLabel, user.roles) : '/login')
}
