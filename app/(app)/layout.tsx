import { redirect } from 'next/navigation'
import { currentUser } from '@/lib/session'
import { getMembers } from '@/lib/members'
import { StoreProvider } from '@/lib/store'
import { ToastView } from '@/components/app'

export const dynamic = 'force-dynamic'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser()
  if (!user) redirect('/login')
  return (
    <StoreProvider user={user} members={getMembers()} sheetUrl={process.env.SHEET_URL || null}>
      {children}
      <ToastView />
    </StoreProvider>
  )
}
