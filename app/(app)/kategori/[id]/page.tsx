import { currentMonth, isMonthKey } from '@/lib/date'
import { MasterDetail } from '@/components/master-detail'

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ bulan?: string }> }) {
  const { id } = await params
  const { bulan } = await searchParams
  return <MasterDetail kind="kategori" id={id} month={isMonthKey(bulan) ? bulan : currentMonth()} />
}
