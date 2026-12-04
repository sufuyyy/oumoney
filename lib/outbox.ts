import type { Data, Master, Op, OutboxItem, Rincian, Transaksi } from './types'

export const EMPTY_DATA: Data = { kategori: [], sumber: [], transaksi: [], rincian: [] }

function upsert<T extends { id: string }>(list: T[], item: T): T[] {
  const i = list.findIndex((x) => x.id === item.id)
  if (i === -1) return [...list, item]
  const next = [...list]
  next[i] = item
  return next
}

function applyReorder<T extends Master>(list: T[], ids: string[]): T[] {
  return list.map((k) => {
    const pos = ids.indexOf(k.id)
    return pos === -1 ? k : { ...k, urutan: pos }
  })
}

/** Apply one operation to a data snapshot (used for optimistic view and for server results). */
export function applyOp(data: Data, op: Op): Data {
  switch (op.kind) {
    case 'saveTransaksi':
      return {
        ...data,
        transaksi: upsert(data.transaksi, op.transaksi),
        rincian: [...data.rincian.filter((r) => r.transaksi_id !== op.transaksi.id), ...op.rincian],
      }
    case 'deleteTransaksi':
      return {
        ...data,
        transaksi: data.transaksi.filter((t) => t.id !== op.id),
        rincian: data.rincian.filter((r) => r.transaksi_id !== op.id),
      }
    case 'saveKategori':
      return { ...data, kategori: upsert(data.kategori, op.item) }
    case 'saveSumber':
      return { ...data, sumber: upsert(data.sumber, op.item) }
    case 'reorderKategori':
      return { ...data, kategori: applyReorder(data.kategori, op.ids) }
    case 'reorderSumber':
      return { ...data, sumber: applyReorder(data.sumber, op.ids) }
  }
}

/** Server data with every queued operation applied on top, in order. Failed items still show. */
export function mergedView(server: Data | null, outbox: OutboxItem[]): Data {
  return outbox.reduce((d, item) => applyOp(d, item.op), server ?? EMPTY_DATA)
}

/** Fold the server's answer for a successful op into the server snapshot. */
export function applyServerResult(server: Data, op: Op, result: unknown): Data {
  const r = (result ?? {}) as { transaksi?: Transaksi; rincian?: Rincian[]; item?: Master }
  if (op.kind === 'saveTransaksi' && r.transaksi) return applyOp(server, { kind: 'saveTransaksi', transaksi: r.transaksi, rincian: r.rincian ?? [] })
  if (op.kind === 'saveKategori' && r.item) return applyOp(server, { kind: 'saveKategori', item: r.item })
  if (op.kind === 'saveSumber' && r.item) return applyOp(server, { kind: 'saveSumber', item: r.item })
  return applyOp(server, op)
}

function entityId(op: Op): string | null {
  switch (op.kind) {
    case 'saveTransaksi':
      return op.transaksi.id
    case 'deleteTransaksi':
      return op.id
    case 'saveKategori':
    case 'saveSumber':
      return op.item.id
    default:
      return null
  }
}

export type SyncStatus = 'pending' | 'failed' | null

/** Sync status of one entity: failed wins over pending. */
export function statusOf(outbox: OutboxItem[], id: string): SyncStatus {
  let s: SyncStatus = null
  for (const item of outbox) {
    if (entityId(item.op) !== id) continue
    if (item.status === 'failed') return 'failed'
    s = 'pending'
  }
  return s
}

export function failedItems(outbox: OutboxItem[]): OutboxItem[] {
  return outbox.filter((i) => i.status === 'failed')
}

/** Retry delay: 2s, 4s, 8s ... capped at 5 minutes. */
export function backoff(attempts: number): number {
  return Math.min(2000 * 2 ** Math.max(0, attempts - 1), 5 * 60_000)
}

export type ErrorClass = 'session' | 'permanent' | 'retry'

/**
 * How to treat a failed call.
 * session: the login is gone, stop and ask to sign in again.
 * permanent: the backend refused the data itself, waiting will not help.
 * retry: network, timeout, or a hiccup on Google's side.
 */
export function classifyError(status: number, code: string): ErrorClass {
  if (status === 401) return 'session'
  if (code === 'VALIDATION' || code === 'DUPLICATE' || code === 'NOT_FOUND') return 'permanent'
  return 'retry'
}

/** Index of the next item to send, or -1. Items go in order; failed ones are skipped. */
export function nextSendable(outbox: OutboxItem[], now: number): number {
  for (let i = 0; i < outbox.length; i++) {
    const item = outbox[i]
    if (item.status === 'failed') continue
    return item.nextAt <= now ? i : -1
  }
  return -1
}

export function opToRequest(op: Op): { action: string; payload: unknown } {
  switch (op.kind) {
    case 'saveTransaksi':
      return { action: 'saveTransaksi', payload: { transaksi: op.transaksi, rincian: op.rincian, restore: !!op.restore } }
    case 'deleteTransaksi':
      return { action: 'deleteTransaksi', payload: { id: op.id } }
    case 'saveKategori':
      return { action: 'saveKategori', payload: { item: op.item } }
    case 'saveSumber':
      return { action: 'saveSumber', payload: { item: op.item } }
    case 'reorderKategori':
      return { action: 'reorderKategori', payload: { ids: op.ids } }
    case 'reorderSumber':
      return { action: 'reorderSumber', payload: { ids: op.ids } }
  }
}

export function describeOp(op: Op, data: Data): string {
  switch (op.kind) {
    case 'saveTransaksi': {
      const t = op.transaksi
      const master = t.tipe === 'keluar' ? data.kategori.find((k) => k.id === t.kategori_id) : data.sumber.find((s) => s.id === t.sumber_id)
      const nama = t.keterangan.trim() || master?.nama || 'Catatan'
      return nama
    }
    case 'deleteTransaksi':
      return 'Hapus catatan'
    case 'saveKategori':
      return `Kategori ${op.item.nama}`
    case 'saveSumber':
      return `Sumber ${op.item.nama}`
    default:
      return 'Urutan'
  }
}
