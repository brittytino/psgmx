import PortalShell from '@/components/portal/PortalShell'
import { getPortalSession } from '@/lib/session'

export default async function Layout({ children }: { children: React.ReactNode }) {
  return <PortalShell portal="student" session={await getPortalSession()}>{children}</PortalShell>
}
