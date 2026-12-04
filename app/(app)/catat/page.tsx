import { CatatForm } from './catat-form'

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams
  return <CatatForm editId={sp.id ?? null} initialTipe={sp.tipe === 'masuk' ? 'masuk' : 'keluar'} initialKategori={sp.kategori ?? null} initialSumber={sp.sumber ?? null} />
}
