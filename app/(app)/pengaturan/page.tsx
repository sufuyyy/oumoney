import { signOut } from '@/auth'
import { Pengaturan } from './pengaturan'

async function keluar() {
  'use server'
  await signOut({ redirectTo: '/login' })
}

export default function Page() {
  return <Pengaturan signOutAction={keluar} />
}
