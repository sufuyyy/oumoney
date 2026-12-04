import type { Data, Master, Rincian, Transaksi } from './types'
import { labelTanggal } from './date'

export function sortTransaksi(list: Transaksi[]): Transaksi[] {
  return [...list].sort((a, b) => (a.tanggal === b.tanggal ? b.dibuat.localeCompare(a.dibuat) : b.tanggal.localeCompare(a.tanggal)))
}

export function sortMaster<T extends Master>(list: T[]): T[] {
  return [...list].sort((a, b) => a.urutan - b.urutan || a.nama.localeCompare(b.nama))
}

export function inMonth(t: Transaksi, ym: string): boolean {
  return t.tanggal.startsWith(ym)
}

export interface KategoriTotal {
  kategori: Master
  total: number
  count: number
  pct: number
}

export interface MonthSummary {
  masuk: number
  keluar: number
  nMasuk: number
  nKeluar: number
  selisih: number
  perKategori: KategoriTotal[]
}

export function summarize(data: Data, ym: string): MonthSummary {
  const list = data.transaksi.filter((t) => inMonth(t, ym))
  let masuk = 0
  let keluar = 0
  let nMasuk = 0
  let nKeluar = 0
  const byKat = new Map<string, { total: number; count: number }>()
  for (const t of list) {
    if (t.tipe === 'masuk') {
      masuk += t.nominal
      nMasuk++
    } else {
      keluar += t.nominal
      nKeluar++
      const cur = byKat.get(t.kategori_id) ?? { total: 0, count: 0 }
      cur.total += t.nominal
      cur.count++
      byKat.set(t.kategori_id, cur)
    }
  }
  const katById = new Map(data.kategori.map((k) => [k.id, k]))
  const perKategori: KategoriTotal[] = [...byKat.entries()]
    .map(([id, v]) => ({
      kategori: katById.get(id) ?? { id, nama: 'Kategori terhapus', ikon: 'lainnya', urutan: 999, aktif: false },
      total: v.total,
      count: v.count,
      pct: keluar > 0 ? Math.round((v.total / keluar) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total)
  return { masuk, keluar, nMasuk, nKeluar, selisih: masuk - keluar, perKategori }
}

export interface DateGroup {
  tanggal: string
  label: string
  items: Transaksi[]
}

export function groupByDate(list: Transaksi[], now: Date = new Date()): DateGroup[] {
  const groups: DateGroup[] = []
  for (const t of sortTransaksi(list)) {
    const last = groups[groups.length - 1]
    if (last && last.tanggal === t.tanggal) last.items.push(t)
    else groups.push({ tanggal: t.tanggal, label: labelTanggal(t.tanggal, now), items: [t] })
  }
  return groups
}

export function rincianOf(data: Data, transaksiId: string): Rincian[] {
  return data.rincian.filter((r) => r.transaksi_id === transaksiId).sort((a, b) => a.urutan - b.urutan)
}

export function masterOf(data: Data, t: Transaksi): Master | undefined {
  return t.tipe === 'keluar' ? data.kategori.find((k) => k.id === t.kategori_id) : data.sumber.find((s) => s.id === t.sumber_id)
}

/** Display name of a transaction: its keterangan, else its category or source name. */
export function namaTransaksi(data: Data, t: Transaksi): string {
  return t.keterangan.trim() || masterOf(data, t)?.nama || (t.tipe === 'keluar' ? 'Pengeluaran' : 'Pemasukan')
}

/** Sum of rincian that have an amount, plus whether any of them has one. */
export function sumRincian(list: Pick<Rincian, 'nominal'>[]): { total: number; any: boolean } {
  let total = 0
  let any = false
  for (const r of list) {
    if (typeof r.nominal === 'number') {
      total += r.nominal
      any = true
    }
  }
  return { total, any }
}

/** Distinct recent keterangan, newest first, optionally limited to one category. */
export function recentKeterangan(data: Data, opts: { kategoriId?: string; exclude?: string; limit?: number } = {}): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  const ex = (opts.exclude ?? '').trim().toLowerCase()
  for (const t of [...data.transaksi].sort((a, b) => b.dibuat.localeCompare(a.dibuat))) {
    if (t.tipe !== 'keluar') continue
    if (opts.kategoriId && t.kategori_id !== opts.kategoriId) continue
    const k = t.keterangan.trim()
    const key = k.toLowerCase()
    if (!k || key === ex || seen.has(key)) continue
    seen.add(key)
    out.push(k)
    if (out.length >= (opts.limit ?? 3)) break
  }
  return out
}

export function searchTransaksi(data: Data, list: Transaksi[], query: string): Transaksi[] {
  const q = query.trim().toLowerCase()
  if (!q) return list
  const rincianByTx = new Map<string, string>()
  for (const r of data.rincian) rincianByTx.set(r.transaksi_id, (rincianByTx.get(r.transaksi_id) ?? '') + ' ' + r.nama.toLowerCase())
  return list.filter((t) => {
    const hay = [t.keterangan, masterOf(data, t)?.nama ?? '', rincianByTx.get(t.id) ?? ''].join(' ').toLowerCase()
    return hay.includes(q)
  })
}

export function countInMonth(data: Data, kind: 'kategori' | 'sumber', id: string, ym?: string): number {
  return data.transaksi.filter((t) => (kind === 'kategori' ? t.kategori_id === id : t.sumber_id === id) && (!ym || inMonth(t, ym))).length
}

export function findDuplicate<T extends Master>(items: T[], nama: string, exceptId?: string): T | undefined {
  const key = nama.trim().toLowerCase()
  if (!key) return undefined
  return items.find((k) => k.id !== exceptId && k.nama.trim().toLowerCase() === key)
}
