import { redirect } from 'next/navigation'
import { signIn } from '@/auth'
import { currentUser } from '@/lib/session'
import { LoginScreen } from './login-screen'

export const dynamic = 'force-dynamic'

async function masuk() {
  'use server'
  await signIn('google', { redirectTo: '/' }, { prompt: 'select_account' })
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams
  const user = await currentUser()
  if (user && sp.error !== 'akun') redirect('/')
  const error = sp.error === 'akun' ? 'akun' : sp.error ? 'lain' : null
  return <LoginScreen action={masuk} error={error} email={sp.email ?? null} sesi={sp.sesi === '1'} />
}
