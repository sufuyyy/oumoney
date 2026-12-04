import { currentMonth, isMonthKey } from '@/lib/date'
import { Riwayat } from './riwayat'

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams
  const bulan = sp.bulan === 'semua' ? 'semua' : isMonthKey(sp.bulan) ? sp.bulan : currentMonth()
  const tipe = sp.tipe === 'keluar' || sp.tipe === 'masuk' ? sp.tipe : 'semua'
  return <Riwayat initialBulan={bulan} initialTipe={tipe} />
}
