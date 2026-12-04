'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Trash2 } from 'lucide-react'
import { useStore } from '@/lib/store'
import { masterOf, namaTransaksi, rincianOf, sumRincian } from '@/lib/compute'
import { rupiah, signedRupiah } from '@/lib/format'
import { labelTanggalPanjang } from '@/lib/date'
import { EmptyState, Screen, SyncBadge, TopBar } from '@/components/app'
import { Button, Ikon, Sheet, Skeleton } from '@/components/ui'

export function Detail({ id }: { id: string }) {
  const router = useRouter()
  const store = useStore()
  const { data, hydrated, initial, memberName } = store
  const [confirm, setConfirm] = useState(false)
  const t = data.transaksi.find((x) => x.id === id)

  if (!t) {
    const waiting = !hydrated || initial === 'loading'
    return (
      <Screen>
        <TopBar title="Catatan" back="/" />
        <div className="px-5 pt-6">
          {waiting ? (
            <div aria-busy="true" className="flex flex-col items-center gap-3">
              <Skeleton className="size-[72px] rounded-full" />
              <Skeleton className="h-9 w-48 rounded-lg" />
              <Skeleton className="mt-4 h-24 w-full rounded-2xl" />
            </div>
          ) : (
            <EmptyState title="Catatan tidak ditemukan" action={<Button href="/">Ke Beranda</Button>}>
              Mungkin sudah dihapus dari HP lain.
            </EmptyState>
          )}
        </div>
      </Screen>
    )
  }

  const m = masterOf(data, t)
  const rincian = rincianOf(data, t.id)
  const sum = sumRincian(rincian)
  const keluar = t.tipe === 'keluar'
  const backHref = m ? `/${keluar ? 'kategori' : 'sumber'}/${m.id}?bulan=${t.tanggal.slice(0, 7)}` : '/'

  function hapus() {
    const snapshot = { t: t!, rincian }
    store.deleteTransaksi(t!.id)
    setConfirm(false)
    store.showToast({ message: 'Catatan dihapus', actionLabel: 'Batalkan', onAction: () => store.restoreTransaksi(snapshot.t, snapshot.rincian) })
    if (window.history.length > 1) router.back()
    else router.replace(backHref)
  }

  return (
    <Screen>
      <TopBar
        title={keluar ? 'Pengeluaran' : 'Pemasukan'}
        back={backHref}
        backLabel={m ? `Kembali ke ${m.nama}` : 'Kembali'}
        right={
          <Button variant="ghost" href={`/catat?id=${t.id}`}>
            Ubah
          </Button>
        }
      />
      <div className="flex grow flex-col gap-6 px-5 pt-3 pb-8">
        <section className="flex flex-col items-center gap-2.5 pt-2 pb-1 text-center">
          <Ikon name={m?.ikon ?? 'lainnya'} size={72} />
          <span className="text-[15px] font-semibold">{namaTransaksi(data, t)}</span>
          <span className="text-4xl leading-tight font-extrabold tracking-[-0.02em]">{signedRupiah(t)}</span>
          {m && <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${keluar ? 'bg-keluar-soft' : 'bg-masuk-soft'}`}>{m.nama}</span>}
          <SyncBadge id={t.id} />
        </section>

        <dl className="m-0 flex flex-col rounded-2xl border border-line px-4 py-1">
          <div className="flex justify-between border-b border-line py-3 text-sm">
            <dt className="text-muted-fg">Tanggal</dt>
            <dd className="m-0 font-semibold">{labelTanggalPanjang(t.tanggal)}</dd>
          </div>
          <div className="flex justify-between py-3 text-sm">
            <dt className="text-muted-fg">Dicatat oleh</dt>
            <dd className="m-0 font-semibold">{memberName(t.oleh)}</dd>
          </div>
        </dl>

        {keluar && (
          <section className="flex flex-col gap-2.5 rounded-2xl bg-muted p-4">
            <div className="flex items-center gap-2.5">
              <Ikon name="rincian" size={32} />
              <h2 className="m-0 text-[15px] font-bold">Rincian</h2>
            </div>
            {rincian.length > 0 ? (
              <ul className="m-0 flex list-none flex-col p-0">
                {rincian.map((r) => (
                  <li key={r.id} className="flex justify-between py-2 text-sm">
                    <span>{r.nama}</span>
                    <span className="font-semibold">{r.nominal === null ? '' : rupiah(r.nominal)}</span>
                  </li>
                ))}
                {sum.any && sum.total < t.nominal && (
                  <li className="flex justify-between border-t border-dashed border-input py-2 text-sm text-muted-fg">
                    <span>Belum dirinci</span>
                    <span>{rupiah(t.nominal - sum.total)}</span>
                  </li>
                )}
                {sum.any && sum.total > t.nominal && (
                  <li className="border-t border-dashed border-input py-2 text-xs text-muted-fg">Rincian {rupiah(sum.total)}, lebih dari nominal. Nominal tetap yang dipakai.</li>
                )}
              </ul>
            ) : (
              <p className="m-0 text-sm text-muted-fg">Belum ada rincian.</p>
            )}
            <Button variant="outline" size="sm" href={`/catat?id=${t.id}`} className="self-start">
              <Plus aria-hidden />
              Tambah rincian
            </Button>
          </section>
        )}

        <div className="mt-auto">
          <Button variant="outline" size="lg" block onClick={() => setConfirm(true)}>
            <Trash2 aria-hidden />
            Hapus {keluar ? 'pengeluaran' : 'pemasukan'}
          </Button>
        </div>
      </div>

      <Sheet open={confirm} onClose={() => setConfirm(false)} labelledBy="judul-hapus">
        <div className="flex flex-col gap-1.5">
          <h2 id="judul-hapus" className="m-0 text-lg font-bold">
            Hapus {namaTransaksi(data, t)}?
          </h2>
          <p className="m-0 text-sm leading-relaxed text-muted-fg">Catatan {signedRupiah(t)} hilang dari Beranda dan Riwayat di kedua HP. Masih bisa dibatalkan beberapa detik setelahnya.</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Button variant="outline" size="lg" onClick={() => setConfirm(false)} data-autofocus>
            Batal
          </Button>
          <Button size="lg" onClick={hapus}>
            Hapus
          </Button>
        </div>
      </Sheet>
    </Screen>
  )
}
