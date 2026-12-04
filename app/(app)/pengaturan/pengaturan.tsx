'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ChevronRight, ExternalLink, LogOut, Plus } from 'lucide-react'
import { useStore } from '@/lib/store'
import { countInMonth, sortMaster } from '@/lib/compute'
import { currentMonth, jam } from '@/lib/date'
import { initials } from '@/lib/format'
import { BottomNav, Screen } from '@/components/app'
import { Button, Ikon, PageTitle, buttonClass } from '@/components/ui'
import { MasterSheet } from '@/components/master-sheet'

export function Pengaturan({ signOutAction }: { signOutAction: () => Promise<void> }) {
  const { data, members, user, sheetUrl, outbox, lastSync, online } = useStore()
  const [sheet, setSheet] = useState(false)
  const month = currentMonth()
  const kategori = sortMaster(data.kategori.filter((k) => k.aktif))
  const sumber = sortMaster(data.sumber.filter((k) => k.aktif))
  const names = members.map((m) => m.nama)
  const pending = outbox.length

  return (
    <Screen nav>
      <div className="flex flex-col gap-[26px] px-5 pt-7 pb-6">
        <PageTitle>Pengaturan</PageTitle>

        <div className="flex items-center gap-3.5 rounded-[20px] bg-masuk p-4">
          <div aria-hidden className="flex">
            {members.slice(0, 2).map((m, i) => (
              <span
                key={m.email}
                className={`flex size-11 items-center justify-center rounded-full border-[3px] border-masuk text-base font-bold ${i === 0 ? 'bg-primary text-white' : '-ml-3 bg-keluar text-ink'}`}
              >
                {initials(m.nama)}
              </span>
            ))}
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-base font-bold">Keuangan rumah</span>
            <span className="text-[13px] text-ontint">
              {names.join(' dan ')} · {members.length} akun terdaftar
            </span>
          </div>
        </div>

        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="m-0 text-[17px] font-bold">Kategori pengeluaran</h2>
            <Button variant="ghost" size="sm" href="/pengaturan/kategori">
              Kelola
              <ChevronRight aria-hidden />
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {kategori.map((k) => (
              <Link key={k.id} href={`/kategori/${k.id}`} className="flex items-center gap-2.5 rounded-2xl border border-line p-3">
                <Ikon name={k.ikon} size={36} />
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate text-sm font-semibold">{k.nama}</span>
                  <span className="text-xs text-muted-fg">{countInMonth(data, 'kategori', k.id, month)} transaksi</span>
                </span>
              </Link>
            ))}
            <button type="button" onClick={() => setSheet(true)} className="flex min-h-[62px] items-center justify-center gap-1.5 rounded-2xl border border-dashed border-masuk-strong bg-muted text-sm font-bold text-primary">
              <Plus className="size-[18px]" aria-hidden />
              Kategori baru
            </button>
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="m-0 text-[17px] font-bold">Sumber pemasukan</h2>
            <Button variant="ghost" size="sm" href="/pengaturan/sumber">
              Kelola
              <ChevronRight aria-hidden />
            </Button>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {sumber.map((s) => (
              <Link key={s.id} href={`/sumber/${s.id}`} className="flex h-11 items-center gap-2 rounded-full bg-masuk-soft pr-3.5 pl-2 text-sm font-semibold">
                <Ikon name={s.ikon} size={28} />
                {s.nama}
              </Link>
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-1">
          <h2 className="m-0 mb-1 text-[17px] font-bold">Data dan akun</h2>
          {sheetUrl && (
            <a href={sheetUrl} target="_blank" rel="noreferrer" className="flex min-h-[60px] items-center gap-3 border-b border-line">
              <Ikon name="rincian" size={36} />
              <span className="flex grow flex-col gap-0.5">
                <span className="text-[15px] font-semibold">Buka di Google Sheets</span>
                <span className="text-xs text-muted-fg">Lihat dan ubah data mentah</span>
              </span>
              <ExternalLink className="size-[18px] text-muted-fg" aria-hidden />
              <span className="sr-only">(tab baru)</span>
            </a>
          )}
          <div className="flex min-h-[60px] items-center gap-3 border-b border-line">
            <span className="grow text-[15px]">Sinkron</span>
            <span className="text-right text-sm text-muted-fg">
              {pending > 0 ? `${pending} belum terkirim${online ? '' : ', menunggu sinyal'}` : lastSync ? `Terakhir ${jam(lastSync)}` : 'Belum pernah'}
            </span>
          </div>
          <div className="flex min-h-[60px] items-center gap-3">
            <span className="grow text-[15px]">Masuk sebagai</span>
            <span className="truncate text-sm text-muted-fg">{user.email}</span>
          </div>
          <form action={signOutAction} className="mt-2">
            <button type="submit" className={buttonClass('outline', 'lg', 'w-full')}>
              <LogOut aria-hidden />
              Keluar dari akun
            </button>
          </form>
          {pending > 0 && <p className="m-0 mt-2 text-xs leading-normal text-muted-fg">Catatan yang belum terkirim tetap tersimpan di HP ini dan dikirim setelah masuk lagi.</p>}
        </section>
      </div>
      <MasterSheet open={sheet} onClose={() => setSheet(false)} kind="kategori" />
      <BottomNav />
    </Screen>
  )
}
