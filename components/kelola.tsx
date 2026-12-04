'use client'

import { useState } from 'react'
import { Archive, ArrowDown, ArrowUp, MoreHorizontal, Pencil, Plus } from 'lucide-react'
import { useStore } from '@/lib/store'
import { countInMonth, sortMaster } from '@/lib/compute'
import { currentMonth, namaBulan } from '@/lib/date'
import type { Master, MasterKind } from '@/lib/types'
import { Screen, SyncBadge, TopBar } from './app'
import { Button, Ikon, Sheet } from './ui'
import { MasterSheet } from './master-sheet'

export function Kelola({ kind }: { kind: MasterKind }) {
  const store = useStore()
  const { data } = store
  const items = sortMaster(kind === 'kategori' ? data.kategori : data.sumber)
  const aktif = items.filter((k) => k.aktif)
  const arsip = items.filter((k) => !k.aktif)
  const [menu, setMenu] = useState<Master | null>(null)
  const [edit, setEdit] = useState<{ item: Master | null } | null>(null)
  const month = currentMonth()
  const noun = kind === 'kategori' ? 'kategori' : 'sumber'

  function move(item: Master, delta: number) {
    const ids = aktif.map((k) => k.id)
    const i = ids.indexOf(item.id)
    const j = i + delta
    if (i < 0 || j < 0 || j >= ids.length) return
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
    store.reorder(kind, [...ids, ...arsip.map((k) => k.id)])
    setMenu(null)
  }

  function setAktif(item: Master, value: boolean) {
    store.saveMaster(kind, { ...item, aktif: value })
    setMenu(null)
    store.showToast(value ? { message: `${item.nama} dipulihkan` } : { message: `${item.nama} diarsipkan`, actionLabel: 'Batalkan', onAction: () => store.saveMaster(kind, { ...item, aktif: true }) })
  }

  const idx = menu ? aktif.findIndex((k) => k.id === menu.id) : -1

  return (
    <Screen>
      <TopBar title={kind === 'kategori' ? 'Kelola kategori' : 'Kelola sumber pemasukan'} back="/pengaturan" backLabel="Kembali ke Pengaturan" />
      <div className="flex flex-col gap-7 px-5 pt-3 pb-8">
        <section className="flex flex-col gap-1.5">
          <h2 className="m-0 text-xs font-semibold text-muted-fg">Aktif ({aktif.length})</h2>
          <div className="flex flex-col">
            {aktif.map((k) => (
              <div key={k.id} className="flex min-h-[60px] items-center gap-3 border-b border-line last:border-b-0">
                <Ikon name={k.ikon} size={36} />
                <span className="flex min-w-0 grow flex-col gap-0.5">
                  <span className="truncate text-[15px] font-semibold">{k.nama}</span>
                  <span className="text-xs text-muted-fg">{countInMonth(data, kind, k.id, month)} transaksi bulan ini</span>
                  <SyncBadge id={k.id} />
                </span>
                <Button variant="ghost" size="icon" aria-label={`Opsi ${k.nama}`} onClick={() => setMenu(k)}>
                  <MoreHorizontal aria-hidden />
                </Button>
              </div>
            ))}
          </div>
          <Button variant="secondary" size="lg" block className="mt-2" onClick={() => setEdit({ item: null })}>
            <Plus aria-hidden />
            Tambah {noun}
          </Button>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="m-0 text-xs font-semibold text-muted-fg">Diarsipkan ({arsip.length})</h2>
          <p className="m-0 text-[13px] leading-normal text-muted-fg">
            {arsip.length === 0 ? `Belum ada ${noun} yang diarsipkan.` : 'Tidak muncul di form, tapi transaksi lamanya tetap terhitung di Riwayat dan bulan sebelumnya.'}
          </p>
          {arsip.map((k) => (
            <div key={k.id} className="flex items-center gap-3 rounded-2xl bg-muted py-3 pr-2 pl-3.5">
              <Ikon name={k.ikon} size={36} dim />
              <span className="flex min-w-0 grow flex-col gap-0.5">
                <span className="truncate text-[15px] font-semibold text-muted-fg">{k.nama}</span>
                <span className="text-xs text-muted-fg">
                  {countInMonth(data, kind, k.id)} transaksi{k.diubah ? ` · diarsipkan ${namaBulan(k.diubah.slice(0, 7))}` : ''}
                </span>
              </span>
              <Button variant="outline" size="sm" onClick={() => setAktif(k, true)}>
                Pulihkan
              </Button>
            </div>
          ))}
        </section>
      </div>

      <Sheet open={!!menu} onClose={() => setMenu(null)} labelledBy="judul-opsi">
        {menu && (
          <>
            <div className="flex items-center gap-3">
              <Ikon name={menu.ikon} size={40} />
              <h2 id="judul-opsi" className="m-0 text-lg font-bold">
                {menu.nama}
              </h2>
            </div>
            <div className="flex flex-col">
              <MenuItem
                icon={<Pencil aria-hidden />}
                onClick={() => {
                  setEdit({ item: menu })
                  setMenu(null)
                }}
              >
                Ubah nama dan ikon
              </MenuItem>
              <MenuItem icon={<ArrowUp aria-hidden />} disabled={idx <= 0} onClick={() => move(menu, -1)}>
                Naikkan urutan
              </MenuItem>
              <MenuItem icon={<ArrowDown aria-hidden />} disabled={idx < 0 || idx >= aktif.length - 1} onClick={() => move(menu, 1)}>
                Turunkan urutan
              </MenuItem>
              <MenuItem icon={<Archive aria-hidden />} disabled={aktif.length <= 1} onClick={() => setAktif(menu, false)}>
                Arsipkan
              </MenuItem>
            </div>
            {aktif.length <= 1 && <p className="m-0 text-xs text-muted-fg">Minimal harus ada satu {noun} aktif.</p>}
          </>
        )}
      </Sheet>

      <MasterSheet open={!!edit} onClose={() => setEdit(null)} kind={kind} editing={edit?.item ?? null} />
    </Screen>
  )
}

function MenuItem({ icon, children, onClick, disabled }: { icon: React.ReactNode; children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex min-h-[52px] items-center gap-3 border-b border-line text-left text-[15px] font-semibold last:border-b-0 disabled:text-muted-fg/60 [&_svg]:size-5 [&_svg]:text-muted-fg"
    >
      {icon}
      {children}
    </button>
  )
}
