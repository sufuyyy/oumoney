import { describe, expect, it } from 'vitest'
import { formatNominalInput, netRupiah, parseNominal, rupiah, signedRupiah } from './format'
import { addDays, labelBulan, labelTanggal, shiftMonth, today } from './date'
import { findDuplicate, groupByDate, recentKeterangan, searchTransaksi, sumRincian, summarize } from './compute'
import { applyOp, backoff, classifyError, mergedView, nextSendable, statusOf } from './outbox'
import type { Data, Master, OutboxItem, Transaksi } from './types'

const k = (id: string, nama: string, aktif = true): Master => ({ id, nama, ikon: 'lainnya', urutan: 0, aktif })
const tx = (p: Partial<Transaksi> & { id: string }): Transaksi => ({
  tipe: 'keluar',
  nominal: 1000,
  kategori_id: 'k1',
  sumber_id: '',
  keterangan: '',
  tanggal: '2026-12-04',
  oleh: 'dev@x.com',
  dibuat: '2026-12-04T01:00:00Z',
  diubah: '2026-12-04T01:00:00Z',
  ...p,
})
const base: Data = {
  kategori: [k('k1', 'Ops Rumah Tangga'), k('k2', 'Makan'), k('k3', 'Arisan', false)],
  sumber: [k('s1', 'Gaji')],
  transaksi: [
    tx({ id: 't1', nominal: 50000, keterangan: 'Groceries' }),
    tx({ id: 't2', nominal: 85000, kategori_id: 'k2', keterangan: 'Makan malam', tanggal: '2026-12-03', dibuat: '2026-12-03T10:00:00Z' }),
    tx({ id: 't3', tipe: 'masuk', nominal: 9000000, kategori_id: '', sumber_id: 's1', tanggal: '2026-12-01' }),
    tx({ id: 't4', nominal: 21000, keterangan: 'Galon', tanggal: '2026-11-30' }),
  ],
  rincian: [{ id: 'r1', transaksi_id: 't1', nama: 'Sabun', nominal: 4000, urutan: 0 }],
}

describe('format', () => {
  it('formats rupiah with dots', () => {
    expect(rupiah(12500000)).toBe('Rp12.500.000')
    expect(rupiah(0)).toBe('Rp0')
    expect(signedRupiah({ tipe: 'keluar', nominal: 50000 })).toBe('−Rp50.000')
    expect(signedRupiah({ tipe: 'masuk', nominal: 500000 })).toBe('+Rp500.000')
    expect(netRupiah(-1000)).toBe('−Rp1.000')
    expect(netRupiah(0)).toBe('Rp0')
  })
  it('parses typed amounts', () => {
    expect(parseNominal('50.000')).toBe(50000)
    expect(parseNominal('Rp 1.250.000')).toBe(1250000)
    expect(parseNominal('')).toBeNull()
    expect(formatNominalInput('50000')).toBe('50.000')
    expect(formatNominalInput('abc')).toBe('')
  })
})

describe('date', () => {
  it('uses Jakarta time for today', () => {
    // 2026-12-03 18:30 UTC is already 4 Dec 01:30 in Jakarta
    expect(today(new Date('2026-12-03T18:30:00Z'))).toBe('2026-12-04')
  })
  it('labels days and months', () => {
    const now = new Date('2026-12-04T05:00:00Z')
    expect(labelTanggal('2026-12-04', now)).toBe('Hari ini')
    expect(labelTanggal('2026-12-03', now)).toBe('Kemarin')
    expect(labelTanggal('2026-12-02', now)).toBe('Rabu, 2 Des')
    expect(labelTanggal('2025-12-02', now)).toBe('Selasa, 2 Des 2025')
    expect(labelBulan('2027-01')).toBe('Januari 2027')
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })
})

describe('compute', () => {
  it('summarizes one calendar month only', () => {
    const s = summarize(base, '2026-12')
    expect(s.masuk).toBe(9000000)
    expect(s.keluar).toBe(135000)
    expect(s.nKeluar).toBe(2)
    expect(s.selisih).toBe(9000000 - 135000)
    expect(s.perKategori.map((x) => x.kategori.id)).toEqual(['k2', 'k1'])
    expect(s.perKategori[0].pct).toBe(63)
  })
  it('groups by date, newest first', () => {
    const g = groupByDate(base.transaksi.filter((t) => t.tipe === 'keluar'), new Date('2026-12-04T05:00:00Z'))
    expect(g.map((x) => x.label)).toEqual(['Hari ini', 'Kemarin', 'Senin, 30 Nov'])
  })
  it('searches keterangan, category and rincian', () => {
    expect(searchTransaksi(base, base.transaksi, 'sabun').map((t) => t.id)).toEqual(['t1'])
    expect(searchTransaksi(base, base.transaksi, 'makan').map((t) => t.id)).toEqual(['t2'])
    expect(searchTransaksi(base, base.transaksi, 'xyz')).toEqual([])
  })
  it('suggests recent keterangan per category', () => {
    expect(recentKeterangan(base, { kategoriId: 'k1' })).toEqual(['Groceries', 'Galon'])
    expect(recentKeterangan(base, { kategoriId: 'k1', exclude: 'groceries' })).toEqual(['Galon'])
  })
  it('sums rincian that have an amount', () => {
    expect(sumRincian([{ nominal: 4000 }, { nominal: null }, { nominal: 2000 }])).toEqual({ total: 6000, any: true })
    expect(sumRincian([{ nominal: null }])).toEqual({ total: 0, any: false })
  })
  it('finds duplicate names regardless of case, including archived', () => {
    expect(findDuplicate(base.kategori, '  makan ')?.id).toBe('k2')
    expect(findDuplicate(base.kategori, 'arisan')?.aktif).toBe(false)
    expect(findDuplicate(base.kategori, 'Makan', 'k2')).toBeUndefined()
  })
})

describe('outbox', () => {
  const item = (opId: string, op: OutboxItem['op'], extra: Partial<OutboxItem> = {}): OutboxItem => ({ opId, op, status: 'pending', attempts: 0, nextAt: 0, createdAt: 0, ...extra })

  it('shows queued saves and deletes on top of server data', () => {
    const t5 = tx({ id: 't5', nominal: 100000, keterangan: 'Bensin' })
    const view = mergedView(base, [item('a', { kind: 'saveTransaksi', transaksi: t5, rincian: [] }), item('b', { kind: 'deleteTransaksi', id: 't1' })])
    expect(view.transaksi.map((t) => t.id).sort()).toEqual(['t2', 't3', 't4', 't5'])
    expect(view.rincian).toEqual([])
  })
  it('replaces rincian when a transaction is saved again', () => {
    const d = applyOp(base, { kind: 'saveTransaksi', transaksi: base.transaksi[0], rincian: [{ id: 'r9', transaksi_id: 't1', nama: 'Sampo', nominal: 2000, urutan: 0 }] })
    expect(d.rincian.map((r) => r.nama)).toEqual(['Sampo'])
  })
  it('reports failed over pending', () => {
    const ob = [item('a', { kind: 'saveTransaksi', transaksi: base.transaksi[0], rincian: [] }), item('b', { kind: 'deleteTransaksi', id: 't1' }, { status: 'failed' })]
    expect(statusOf(ob, 't1')).toBe('failed')
    expect(statusOf(ob, 't2')).toBeNull()
  })
  it('sends in order, skips failed, waits for backoff', () => {
    const ob = [item('a', { kind: 'deleteTransaksi', id: 'x' }, { status: 'failed' }), item('b', { kind: 'deleteTransaksi', id: 'y' }, { nextAt: 5000 }), item('c', { kind: 'deleteTransaksi', id: 'z' })]
    expect(nextSendable(ob, 1000)).toBe(-1)
    expect(nextSendable(ob, 6000)).toBe(1)
  })
  it('classifies errors', () => {
    expect(classifyError(401, 'UNAUTHORIZED')).toBe('session')
    expect(classifyError(422, 'VALIDATION')).toBe('permanent')
    expect(classifyError(422, 'DUPLICATE')).toBe('permanent')
    expect(classifyError(504, 'TIMEOUT')).toBe('retry')
    expect(classifyError(0, 'NETWORK')).toBe('retry')
    expect(classifyError(502, 'INTERNAL')).toBe('retry')
  })
  it('backs off up to five minutes', () => {
    expect(backoff(1)).toBe(2000)
    expect(backoff(3)).toBe(8000)
    expect(backoff(20)).toBe(300000)
  })
})
