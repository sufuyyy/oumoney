'use client'

import { useMemo, useState } from 'react'
import { ChevronDown, Search, X } from 'lucide-react'
import { useStore } from '@/lib/store'
import { groupByDate, searchTransaksi } from '@/lib/compute'
import { currentMonth, labelBulan } from '@/lib/date'
import { BottomNav, EmptyState, FailedAlert, IconDot, Screen, TxRow, useTxMeta } from '@/components/app'
import { Button, PageTitle, Skeleton, cx } from '@/components/ui'

type TipeFilter = 'semua' | 'keluar' | 'masuk'

export function Riwayat({ initialBulan, initialTipe }: { initialBulan: string; initialTipe: TipeFilter }) {
  const { data, hydrated, hasServerData, initial, members } = useStore()
  const meta = useTxMeta()
  const [q, setQ] = useState('')
  const [bulan, setBulan] = useState(initialBulan)
  const [tipe, setTipe] = useState<TipeFilter>(initialTipe)
  const [orang, setOrang] = useState('semua')

  const months = useMemo(() => {
    const set = new Set(data.transaksi.map((t) => t.tanggal.slice(0, 7)))
    set.add(currentMonth())
    if (bulan !== 'semua') set.add(bulan)
    return [...set].sort().reverse()
  }, [data.transaksi, bulan])

  const filtered = useMemo(() => {
    const base = data.transaksi.filter((t) => (bulan === 'semua' || t.tanggal.startsWith(bulan)) && (tipe === 'semua' || t.tipe === tipe) && (orang === 'semua' || t.oleh === orang))
    return searchTransaksi(data, base, q)
  }, [data, bulan, tipe, orang, q])

  const groups = groupByDate(filtered)
  const loading = !hydrated || (!hasServerData && initial === 'loading')

  return (
    <Screen nav>
      <div className="flex flex-col gap-4 px-5 pt-7 pb-6">
        <PageTitle>Riwayat</PageTitle>
        <div className="relative">
          <Search className="pointer-events-none absolute top-3.5 left-3.5 size-5 text-muted-fg" aria-hidden />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari keterangan, rincian"
            aria-label="Cari transaksi"
            className="h-12 w-full rounded-xl border border-input bg-white pr-12 pl-[42px] text-[15px] outline-none placeholder:text-muted-fg/80 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30 [&::-webkit-search-cancel-button]:hidden"
          />
          {q && (
            <span className="absolute top-0.5 right-0.5">
              <Button variant="ghost" size="icon" aria-label="Hapus pencarian" onClick={() => setQ('')}>
                <X aria-hidden />
              </Button>
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <FilterSelect label="Bulan" value={bulan} onChange={setBulan} active options={[...months.map((m) => [m, labelBulan(m)] as [string, string]), ['semua', 'Semua bulan']]} />
          <FilterSelect
            label="Tipe"
            value={tipe}
            onChange={(v) => setTipe(v as TipeFilter)}
            active={tipe !== 'semua'}
            options={[
              ['semua', 'Semua tipe'],
              ['keluar', 'Keluar'],
              ['masuk', 'Masuk'],
            ]}
          />
          <FilterSelect label="Orang" value={orang} onChange={setOrang} active={orang !== 'semua'} options={[['semua', 'Semua orang'], ...members.map((m) => [m.email, m.nama] as [string, string])]} />
        </div>

        <FailedAlert />

        {loading ? (
          <div aria-busy="true" className="flex flex-col gap-3 pt-2">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-14 rounded-xl" />
            ))}
          </div>
        ) : groups.length === 0 ? (
          <div className="pt-2">
            {q.trim() ? (
              <EmptyState
                role="status"
                icon={
                  <IconDot>
                    <Search className="size-7" aria-hidden />
                  </IconDot>
                }
                title={`Tidak ada hasil untuk “${q.trim()}”`}
                action={
                  bulan !== 'semua' ? (
                    <Button variant="outline" onClick={() => setBulan('semua')}>
                      Cari di semua bulan
                    </Button>
                  ) : undefined
                }
              >
                {bulan !== 'semua' ? `Pencarian ini cuma di ${labelBulan(bulan)}. Rincian dari bulan lain ikut ketemu kalau dicari di semua bulan.` : 'Coba kata lain, misalnya nama barang di rincian.'}
              </EmptyState>
            ) : (
              <EmptyState role="status" title={bulan === 'semua' ? 'Belum ada catatan' : `Belum ada catatan di ${labelBulan(bulan)}`} action={<Button href="/catat">Catat transaksi</Button>}>
                {tipe !== 'semua' || orang !== 'semua' ? 'Coba ubah filter tipe atau orang.' : 'Catatan yang dibuat di HP mana pun muncul di sini.'}
              </EmptyState>
            )}
          </div>
        ) : (
          <div className="mt-1 flex flex-col gap-[18px]">
            {groups.map((g) => (
              <div key={g.tanggal} className="flex flex-col">
                <h2 className="m-0 mb-0.5 text-xs font-semibold text-muted-fg">{g.label}</h2>
                {g.items.map((t) => (
                  <TxRow key={t.id} t={t} meta={meta.withMaster(t, meta.who(t))} />
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
      <BottomNav />
    </Screen>
  )
}

function FilterSelect({ label, value, onChange, options, active }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][]; active: boolean }) {
  return (
    <label className={cx('relative inline-flex h-9 items-center gap-1.5 rounded-[10px] pr-8 pl-3 text-sm font-semibold', active ? 'bg-secondary' : 'border border-input bg-white')}>
      <span className="sr-only">{label}</span>
      <span aria-hidden>{options.find(([v]) => v === value)?.[1] ?? value}</span>
      <ChevronDown className="pointer-events-none absolute right-2.5 size-4" aria-hidden />
      <select value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0">
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  )
}
