import NextAuth from 'next-auth'
import Google from 'next-auth/providers/google'
import { isAllowedEmail } from '@/lib/members'

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Google],
  pages: { signIn: '/login', error: '/login' },
  session: { strategy: 'jwt', maxAge: 60 * 60 * 24 * 90 },
  callbacks: {
    signIn({ profile, user }) {
      const email = String(profile?.email ?? user?.email ?? '').toLowerCase()
      if (isAllowedEmail(email) && profile?.email_verified !== false) return true
      // Not on the family list: back to the login page, which explains it.
      return `/login?error=akun&email=${encodeURIComponent(email)}`
    },
  },
})
