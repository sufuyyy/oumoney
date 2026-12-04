import { currentMonth, isMonthKey } from '@/lib/date'
import { Beranda } from './beranda'

export default async function Page({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const { bulan } = await searchParams
  const month = isMonthKey(bulan) && bulan <= currentMonth() ? bulan : currentMonth()
  return <Beranda month={month} />
}
