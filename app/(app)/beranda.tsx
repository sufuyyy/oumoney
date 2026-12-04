'use client'

import Link from 'next/link'
import { ChevronLeft, CircleAlert, Loader2, Plus } from 'lucide-react'
import { useStore } from '@/lib/store'
import { inMonth, sortTransaksi, summarize } from '@/lib/compute'
import { netRupiah, rupiah } from '@/lib/format'
import { currentMonth, jam, labelBulan, labelTanggal, namaBulan, shiftMonth } from '@/lib/date'
import { BottomNav, EmptyState, Fab, FailedAlert, IconDot, MonthHeader, Screen, TxRow, useTxMeta } from '@/components/app'
import { Alert, Button, Ikon, Progress, Skeleton, SrStatus } from '@/components/ui'

export function Beranda({ month }: { month: string }) {
  const store = useStore()
  const { data, hydrated, hasServerData, initial, refreshing, refreshFailed, lastSync } = store
  const meta = useTxMeta()
  const hrefFor = (m: string) => (m === currentMonth() ? '/' : `/?bulan=${m}`)
  const hasAnything = hasServerData || store.outbox.length > 0

  // First open on this device: nothing cached yet.
  if (!hydrated || (!hasAnything && initial === 'loading')) return <BerandaSkeleton month={month} hrefFor={hrefFor} />
  if (!hasAnything && initial === 'error')
    return (
      <Screen nav>
        <MonthHeader month={month} hrefFor={hrefFor} />
        <main className="flex flex-col gap-5 px-5 pt-7 pb-6">
          <EmptyState
            role="alert"
            icon={
              <IconDot danger>
                <CircleAlert className="size-7" aria-hidden />
              </IconDot>
            }
            title="Data belum bisa diambil"
            action={
              <Button variant="outline" busy={refreshing} onClick={() => void store.refresh()}>
                Coba lagi
              </Button>
            }
          >
            Google Sheets belum merespons. Catatan baru tetap bisa disimpan di HP ini dan dikirim otomatis begitu tersambung.
          </EmptyState>
        </main>
        <Fab />
        <BottomNav />
      </Screen>
    )

  const s = summarize(data, month)
  const list = sortTransaksi(data.transaksi.filter((t) => inMonth(t, month)))
  const empty = list.length === 0
  const [top, ...rest] = s.perKategori

  return (
    <Screen nav fab={!empty}>
      <MonthHeader month={month} hrefFor={hrefFor} />
      {(refreshing || refreshFailed) && (
        <div className="px-5 pb-3">
          {refreshFailed && !refreshing ? (
            <Alert
              title="Gagal memperbarui"
              actions={
                <Button variant="outline" size="sm" onClick={() => void store.refresh()}>
                  Coba lagi
                </Button>
              }
            >
              {lastSync ? `Yang tampil data terakhir pukul ${jam(lastSync)}.` : 'Yang tampil data yang tersimpan di HP ini.'}
            </Alert>
          ) : (
            <span role="status" className="inline-flex w-fit items-center gap-1.5 rounded-full bg-muted px-3 py-[5px] text-xs font-semibold text-ontint">
              <Loader2 className="spin size-3.5" aria-hidden />
              Memperbarui data
            </span>
          )}
        </div>
      )}
      <main className="flex flex-col gap-7 px-5 pt-1 pb-6">
        <FailedAlert />
        <section aria-label="Ringkasan bulan ini" className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3">
            <SumCard kind="masuk" amount={s.masuk} sub={s.nMasuk ? `${s.nMasuk} pemasukan` : 'Belum ada pemasukan'} href={`/riwayat?tipe=masuk&bulan=${month}`} />
            <SumCard kind="keluar" amount={s.keluar} sub={s.nKeluar ? `${s.nKeluar} pengeluaran` : 'Belum ada pengeluaran'} href={`/riwayat?tipe=keluar&bulan=${month}`} />
          </div>
          {!empty && (
            <div className="flex items-center justify-between rounded-2xl border border-line bg-muted px-4 py-3.5">
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-semibold">Selisih</span>
                <span className="text-xs text-muted-fg">Masuk dikurangi keluar</span>
              </div>
              <span className="text-[clamp(16px,4.6vw,18px)] font-extrabold tracking-[-0.02em] whitespace-nowrap">{netRupiah(s.selisih)}</span>
            </div>
          )}
        </section>

        {empty ? (
          <EmptyState
            icon={<Ikon name="rincian" size={72} />}
            title={`${namaBulan(month)} masih kosong`}
            action={
              <div className="mt-1 flex w-full flex-col items-center gap-3.5">
                <Button size="lg" block href="/catat">
                  <Plus aria-hidden />
                  Catat transaksi
                </Button>
                <Button variant="ghost" size="sm" href={hrefFor(shiftMonth(month, -1))}>
                  <ChevronLeft aria-hidden />
                  Lihat {labelBulan(shiftMonth(month, -1))}
                </Button>
              </div>
            }
          >
            Catat pengeluaran atau pemasukan pertama. Ringkasan per kategori muncul di sini setelah ada catatan.
          </EmptyState>
        ) : (
          <>
            {top && (
              <section className="flex flex-col gap-3.5">
                <div className="flex items-baseline justify-between">
                  <h2 className="m-0 text-[17px] font-bold">Pengeluaran per kategori</h2>
                  <span className="text-[13px] text-muted-fg">{s.perKategori.length} kategori</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Link href={`/kategori/${top.kategori.id}?bulan=${month}`} className="col-span-2 flex flex-col gap-2.5 rounded-2xl border-[1.5px] border-keluar-soft bg-white p-4">
                    <div className="flex items-center gap-3">
                      <Ikon name={top.kategori.ikon} size={40} />
                      <span className="flex grow flex-col gap-0.5">
                        <span className="text-sm font-semibold">{top.kategori.nama}</span>
                        <span className="text-xs text-ontint">{top.count} transaksi</span>
                      </span>
                    </div>
                    <span className="text-[26px] font-extrabold tracking-[-0.02em]">{rupiah(top.total)}</span>
                    <div className="flex items-center gap-2.5">
                      <Progress value={top.pct} track="bg-keluar-track" label={`${top.pct}% dari total keluar`} />
                      <span className="text-xs font-semibold text-ontint">{top.pct}%</span>
                    </div>
                  </Link>
                  {rest.map((k) => (
                    <Link key={k.kategori.id} href={`/kategori/${k.kategori.id}?bulan=${month}`} className="flex flex-col gap-2.5 rounded-2xl border border-line bg-white p-4">
                      <div className="flex items-center gap-2.5">
                        <Ikon name={k.kategori.ikon} size={32} />
                        <span className="truncate text-[13px] font-semibold text-muted-fg">{k.kategori.nama}</span>
                      </div>
                      <span className="text-lg font-extrabold tracking-[-0.02em]">{rupiah(k.total)}</span>
                      <div className="flex items-center gap-2">
                        <Progress value={k.pct} track="bg-muted" label={`${k.pct}% dari total keluar`} />
                        <span className="text-xs text-muted-fg">{k.pct}%</span>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            )}
            <section className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <h2 className="m-0 text-[17px] font-bold">Terakhir dicatat</h2>
                <Button variant="ghost" size="sm" href={`/riwayat?bulan=${month}`}>
                  Lihat semua
                </Button>
              </div>
              <div className="flex flex-col">
                {[...list]
                  .sort((a, b) => b.dibuat.localeCompare(a.dibuat))
                  .slice(0, 5)
                  .map((t) => (
                    <TxRow key={t.id} t={t} meta={meta.withMaster(t, labelTanggal(t.tanggal))} />
                  ))}
              </div>
            </section>
          </>
        )}
      </main>
      {!empty && <Fab />}
      <BottomNav />
    </Screen>
  )
}

function SumCard({ kind, amount, sub, href }: { kind: 'masuk' | 'keluar'; amount: number; sub: string; href: string }) {
  return (
    <Link href={href} className={`flex min-w-0 flex-col gap-2.5 rounded-2xl p-4 ${kind === 'masuk' ? 'bg-masuk' : 'bg-keluar'}`}>
      <Ikon name={kind} size={40} />
      <div className="flex flex-col gap-0.5">
        <span className="text-[13px] font-semibold text-ontint">{kind === 'masuk' ? 'Masuk' : 'Keluar'}</span>
        <span className="text-[clamp(15px,4.9vw,19px)] font-extrabold tracking-[-0.02em] whitespace-nowrap">{rupiah(amount)}</span>
        <span className="text-xs text-ontint">{sub}</span>
      </div>
    </Link>
  )
}

function BerandaSkeleton({ month, hrefFor }: { month: string; hrefFor: (m: string) => string }) {
  return (
    <Screen nav fab>
      <MonthHeader month={month} hrefFor={hrefFor} />
      <main aria-busy="true" className="flex flex-col gap-7 px-5 pt-1 pb-6">
        <SrStatus>Memuat data {labelBulan(month)}</SrStatus>
        <section className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3">
            <Skeleton className="h-[132px] rounded-2xl" />
            <Skeleton className="h-[132px] rounded-2xl" />
          </div>
          <Skeleton className="h-[62px] rounded-2xl" />
        </section>
        <section className="flex flex-col gap-3.5">
          <h2 className="m-0 text-[17px] font-bold">Pengeluaran per kategori</h2>
          <div className="grid grid-cols-2 gap-3">
            <Skeleton className="col-span-2 h-[150px] rounded-2xl" />
            <Skeleton className="h-[116px] rounded-2xl" />
            <Skeleton className="h-[116px] rounded-2xl" />
          </div>
        </section>
        <section className="flex flex-col gap-1.5">
          <h2 className="m-0 text-[17px] font-bold">Terakhir dicatat</h2>
          {[120, 150, 104].map((w) => (
            <div key={w} className="flex items-center gap-3 py-3">
              <Skeleton className="size-10 rounded-full" />
              <div className="flex grow flex-col gap-2">
                <Skeleton className="h-3.5 rounded-md" />
                <Skeleton className="h-2.5 w-24 rounded-md" />
              </div>
              <Skeleton className="h-3.5 w-[72px] rounded-md" />
            </div>
          ))}
        </section>
      </main>
      <Fab />
      <BottomNav />
    </Screen>
  )
}
