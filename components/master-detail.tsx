'use client'

import { Plus } from 'lucide-react'
import { useStore } from '@/lib/store'
import { groupByDate, inMonth, summarize } from '@/lib/compute'
import { rupiah } from '@/lib/format'
import { labelBulan } from '@/lib/date'
import type { MasterKind } from '@/lib/types'
import { EmptyState, Screen, TopBar, TxRow, useTxMeta } from './app'
import { Button, Ikon, Progress, Skeleton } from './ui'

export function MasterDetail({ kind, id, month }: { kind: MasterKind; id: string; month: string }) {
  const { data, hydrated, initial, hasServerData } = useStore()
  const meta = useTxMeta()
  const list = kind === 'kategori' ? data.kategori : data.sumber
  const m = list.find((k) => k.id === id)
  const keluar = kind === 'kategori'

  if (!m) {
    const waiting = !hydrated || (!hasServerData && initial === 'loading')
    return (
      <Screen>
        <TopBar title={keluar ? 'Kategori' : 'Sumber'} subtitle={labelBulan(month)} back="/" backLabel="Kembali ke Beranda" />
        <div className="px-5 pt-3">
          {waiting ? (
            <Skeleton className="h-[150px] rounded-[20px]" />
          ) : (
            <EmptyState title={keluar ? 'Kategori tidak ditemukan' : 'Sumber tidak ditemukan'} action={<Button href="/">Ke Beranda</Button>} />
          )}
        </div>
      </Screen>
    )
  }

  const tx = data.transaksi.filter((t) => inMonth(t, month) && (keluar ? t.kategori_id === id : t.sumber_id === id))
  const total = tx.reduce((s, t) => s + t.nominal, 0)
  const all = summarize(data, month)
  const share = keluar ? all.keluar : all.masuk
  const pct = share > 0 ? Math.round((total / share) * 100) : 0
  const groups = groupByDate(tx)
  const catatHref = keluar ? `/catat?kategori=${id}` : `/catat?tipe=masuk&sumber=${id}`
  const unit = keluar ? 'pengeluaran' : 'pemasukan'

  return (
    <Screen>
      <TopBar title={m.nama} subtitle={labelBulan(month)} back={month ? `/?bulan=${month}` : '/'} backLabel="Kembali ke Beranda" />
      <div className="flex flex-col gap-6 px-5 pt-3 pb-8">
        <section aria-label={`Ringkasan ${m.nama}`} className={`flex flex-col gap-3 rounded-[20px] p-5 ${keluar ? 'bg-keluar-soft' : 'bg-masuk'}`}>
          <div className="flex items-start justify-between">
            <div className="flex flex-col gap-1">
              <span className="text-[13px] font-semibold text-ontint">Total bulan ini</span>
              <span className="text-[32px] leading-tight font-extrabold tracking-[-0.02em]">{rupiah(total)}</span>
            </div>
            <Ikon name={m.ikon} size={56} />
          </div>
          {tx.length > 0 ? (
            <>
              <Progress value={pct} bar={keluar ? 'bg-keluar-strong' : 'bg-primary'} label={`${pct}% dari total ${keluar ? 'keluar' : 'masuk'}`} />
              <span className="text-xs text-ontint">
                {tx.length} {unit} · {pct}% dari total {keluar ? 'keluar' : 'masuk'}
              </span>
            </>
          ) : (
            <span className="text-xs text-ontint">Belum ada {unit}</span>
          )}
          {!m.aktif && <span className="w-fit rounded-full bg-white/70 px-2.5 py-0.5 text-xs font-semibold text-ontint">Diarsipkan</span>}
        </section>

        {tx.length === 0 ? (
          <EmptyState
            tone="dashed"
            title={`Belum ada catatan di ${m.nama}`}
            action={
              m.aktif ? (
                <Button size="lg" block href={catatHref} className="mt-1">
                  <Plus aria-hidden />
                  Catat di {m.nama.length > 16 ? 'sini' : m.nama}
                </Button>
              ) : undefined
            }
          >
            {m.aktif ? `Catatan ${labelBulan(month)} dengan ${keluar ? 'kategori' : 'sumber'} ini muncul di sini. ${keluar ? 'Kategorinya' : 'Sumbernya'} langsung terpilih.` : `Tidak ada catatan di ${labelBulan(month)}.`}
          </EmptyState>
        ) : (
          <div className="flex flex-col gap-[18px]">
            {groups.map((g) => (
              <div key={g.tanggal} className="flex flex-col">
                <h2 className="m-0 mb-0.5 text-xs font-semibold text-muted-fg">{g.label}</h2>
                {g.items.map((t) => (
                  <TxRow key={t.id} t={t} meta={meta.withRincian(t)} showIcon={false} />
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    </Screen>
  )
}
