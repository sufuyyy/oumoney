import type { Member } from './types'

/** True only in `next dev` with DEV_USER_EMAIL set. Never true in a production build. */
export function devBypass(): boolean {
  return process.env.NODE_ENV === 'development' && !!process.env.DEV_USER_EMAIL
}

/** ALLOWED_USERS="a@gmail.com:Dev,b@gmail.com:Rina" */
export function getMembers(): Member[] {
  const raw = process.env.ALLOWED_USERS ?? ''
  const list = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((entry) => {
      const [email, ...rest] = entry.split(':')
      const e = email.trim().toLowerCase()
      return { email: e, nama: rest.join(':').trim() || e.split('@')[0] }
    })
    .filter((m) => m.email.includes('@'))
  if (list.length === 0 && devBypass()) {
    return [
      { email: process.env.DEV_USER_EMAIL!.toLowerCase(), nama: 'Dev' },
      { email: 'pasangan@example.com', nama: 'Pasangan' },
    ]
  }
  return list
}

export function isAllowedEmail(email: string | null | undefined): boolean {
  if (!email) return false
  const e = email.toLowerCase()
  return getMembers().some((m) => m.email === e)
}
