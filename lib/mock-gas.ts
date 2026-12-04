/**
 * In-memory stand-in for the Apps Script backend, for `next dev` with MOCK_GAS=1.
 * Same actions and error codes as apps-script/Code.gs. Sample data only.
 */
import type { Data, Master, Rincian, Transaksi } from './types'
import { addDays, today } from './date'

type Store = Data & { deleted: Set<string> }

class Fail extends Error {
  constructor(public code: string, message: string, public detail?: unknown) {
    super(message)
  }
}

const g = globalThis as unknown as { __oumoneyMock?: Store }

function uuid() {
  return crypto.randomUUID()
}

function seed(withTransactions: boolean): Store {
  const now = new Date().toISOString()
  const mk = (nama: string, ikon: string, i: number, aktif = true): Master => ({ id: uuid(), nama, ikon, urutan: i, aktif, dibuat: now, diubah: now })
  const kategori = [
    mk('Ops Rumah Tangga', 'rumah', 0),
    mk('Makan', 'makan', 1),
    mk('Transport', 'transport', 2),
    mk('Tagihan', 'tagihan', 3),
    mk('Lainnya', 'lainnya', 4),
    mk('Arisan', 'sosial', 5, false),
  ]
  const sumber = [mk('Gaji', 'gaji', 0), mk('Freelance', 'freelance', 1), mk('Lainnya', 'lainnya', 2)]
  const s: Store = { kategori, sumber, transaksi: [], rincian: [], deleted: new Set() }
  if (!withTransactions) return s
  const t0 = today()
  const dev = process.env.DEV_USER_EMAIL?.toLowerCase() ?? 'dev@example.com'
  const pasangan = 'pasangan@example.com'
  const add = (tipe: 'keluar' | 'masuk', nominal: number, ref: Master, keterangan: string, tanggal: string, oleh: string, rincian: [string, number | null][] = []) => {
    const t: Transaksi = {
      id: uuid(),
      tipe,
      nominal,
      kategori_id: tipe === 'keluar' ? ref.id : '',
      sumber_id: tipe === 'masuk' ? ref.id : '',
      keterangan,
      tanggal,
      oleh,
      diubah_oleh: oleh,
      dibuat: `${tanggal}T0${Math.min(9, s.transaksi.length % 10)}:00:00.000Z`,
      diubah: now,
    }
    s.transaksi.push(t)
    rincian.forEach(([nama, n], i) => s.rincian.push({ id: uuid(), transaksi_id: t.id, nama, nominal: n, urutan: i }))
  }
  const [ops, makan, transport, tagihan, lainnya] = kategori
  const [gaji, freelance] = sumber
  add('masuk', 9000000, gaji, '', addDays(t0, -3), dev)
  add('masuk', 500000, freelance, 'Proyek desain', addDays(t0, -1), dev)
  add('keluar', 50000, ops, 'Groceries', t0, dev, [['Sabun', 4000], ['Sampo', 2000]])
  add('keluar', 21000, ops, 'Galon', addDays(t0, -1), pasangan)
  add('keluar', 85000, makan, 'Makan malam', addDays(t0, -1), dev)
  add('keluar', 640000, transport, 'Bensin', addDays(t0, -2), dev)
  add('keluar', 1200000, tagihan, 'Listrik dan internet', addDays(t0, -2), pasangan)
  add('keluar', 250000, lainnya, '', addDays(t0, -3), pasangan)
  return s
}

function store(): Store {
  if (!g.__oumoneyMock) g.__oumoneyMock = seed(true)
  return g.__oumoneyMock
}

export function resetMock(mode: 'sample' | 'empty') {
  g.__oumoneyMock = seed(mode === 'sample')
}

function saveMaster(list: Master[], item: Partial<Master>): Master {
  if (!item.id) throw new Fail('VALIDATION', 'id wajib diisi')
  const nama = String(item.nama ?? '').trim()
  if (!nama) throw new Fail('VALIDATION', 'Nama wajib diisi')
  const dup = list.find((k) => k.id !== item.id && k.nama.trim().toLowerCase() === nama.toLowerCase())
  if (dup) throw new Fail('DUPLICATE', `${nama} sudah ada`, { id: dup.id, aktif: dup.aktif })
  const now = new Date().toISOString()
  const i = list.findIndex((k) => k.id === item.id)
  const prev = i >= 0 ? list[i] : undefined
  const row: Master = {
    id: item.id,
    nama,
    ikon: item.ikon || prev?.ikon || 'lainnya',
    urutan: item.urutan ?? prev?.urutan ?? list.length,
    aktif: item.aktif ?? prev?.aktif ?? true,
    dibuat: prev?.dibuat ?? now,
    diubah: now,
  }
  if (i >= 0) list[i] = row
  else list.push(row)
  return row
}

export function mockGas(action: string, payload: Record<string, unknown>, user: string): unknown {
  const s = store()
  switch (action) {
    case 'getAll':
      return {
        kategori: s.kategori,
        sumber: s.sumber,
        transaksi: s.transaksi.filter((t) => !s.deleted.has(t.id)),
        rincian: s.rincian.filter((r) => !s.deleted.has(r.transaksi_id)),
        serverTime: new Date().toISOString(),
      }
    case 'saveTransaksi': {
      const t = payload.transaksi as Transaksi
      if (!t?.id) throw new Fail('VALIDATION', 'id wajib diisi')
      if (!(t.nominal > 0)) throw new Fail('VALIDATION', 'Nominal harus lebih dari 0')
      if (t.tipe === 'keluar' && !s.kategori.some((k) => k.id === t.kategori_id)) throw new Fail('NOT_FOUND', 'Kategori tidak ditemukan')
      if (t.tipe === 'masuk' && !s.sumber.some((k) => k.id === t.sumber_id)) throw new Fail('NOT_FOUND', 'Sumber pemasukan tidak ditemukan')
      if (s.deleted.has(t.id) && !payload.restore) throw new Fail('NOT_FOUND', 'Catatan ini sudah dihapus')
      s.deleted.delete(t.id)
      const now = new Date().toISOString()
      const prev = s.transaksi.find((x) => x.id === t.id)
      const row: Transaksi = { ...t, oleh: prev?.oleh ?? user, diubah_oleh: user, dibuat: prev?.dibuat ?? t.dibuat ?? now, diubah: now }
      s.transaksi = prev ? s.transaksi.map((x) => (x.id === t.id ? row : x)) : [...s.transaksi, row]
      const rincian = ((payload.rincian as Rincian[]) ?? []).filter((r) => r.nama.trim()).map((r, i) => ({ ...r, transaksi_id: t.id, urutan: i }))
      s.rincian = [...s.rincian.filter((r) => r.transaksi_id !== t.id), ...rincian]
      return { transaksi: row, rincian }
    }
    case 'deleteTransaksi': {
      const id = String(payload.id)
      if (!s.transaksi.some((t) => t.id === id)) return { id, missing: true }
      s.deleted.add(id)
      return { id }
    }
    case 'saveKategori':
      return { item: saveMaster(s.kategori, payload.item as Master) }
    case 'saveSumber':
      return { item: saveMaster(s.sumber, payload.item as Master) }
    case 'reorderKategori':
    case 'reorderSumber': {
      const ids = payload.ids as string[]
      const list = action === 'reorderKategori' ? s.kategori : s.sumber
      list.forEach((k) => {
        const pos = ids.indexOf(k.id)
        if (pos >= 0) k.urutan = pos
      })
      return { ids }
    }
    default:
      throw new Fail('NOT_FOUND', `Aksi tidak dikenal: ${action}`)
  }
}

export function mockError(e: unknown) {
  if (e instanceof Fail) return { code: e.code, message: e.message, detail: e.detail ?? null }
  return { code: 'INTERNAL', message: String((e as Error)?.message ?? e) }
}
