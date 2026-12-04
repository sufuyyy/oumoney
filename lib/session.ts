import { auth } from '@/auth'
import { devBypass, getMembers, isAllowedEmail } from './members'
import type { Member } from './types'

/** The signed-in family member, or null. */
export async function currentUser(): Promise<Member | null> {
  if (devBypass()) {
    const email = process.env.DEV_USER_EMAIL!.toLowerCase()
    return getMembers().find((m) => m.email === email) ?? { email, nama: 'Dev' }
  }
  const session = await auth()
  const email = session?.user?.email?.toLowerCase()
  if (!email || !isAllowedEmail(email)) return null
  return getMembers().find((m) => m.email === email) ?? { email, nama: session?.user?.name ?? email }
}
