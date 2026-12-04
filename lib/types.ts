export type Tipe = 'keluar' | 'masuk'

export interface Master {
  id: string
  nama: string
  ikon: string
  urutan: number
  aktif: boolean
  dibuat?: string
  diubah?: string
}

export type Kategori = Master
export type Sumber = Master
export type MasterKind = 'kategori' | 'sumber'

export interface Transaksi {
  id: string
  tipe: Tipe
  nominal: number
  kategori_id: string
  sumber_id: string
  keterangan: string
  /** YYYY-MM-DD in Asia/Jakarta */
  tanggal: string
  oleh: string
  diubah_oleh?: string
  dibuat: string
  diubah: string
}

export interface Rincian {
  id: string
  transaksi_id: string
  nama: string
  nominal: number | null
  urutan: number
}

export interface Data {
  kategori: Kategori[]
  sumber: Sumber[]
  transaksi: Transaksi[]
  rincian: Rincian[]
}

export type Op =
  | { kind: 'saveTransaksi'; transaksi: Transaksi; rincian: Rincian[]; restore?: boolean }
  | { kind: 'deleteTransaksi'; id: string }
  | { kind: 'saveKategori'; item: Kategori }
  | { kind: 'saveSumber'; item: Sumber }
  | { kind: 'reorderKategori'; ids: string[] }
  | { kind: 'reorderSumber'; ids: string[] }

export interface OutboxItem {
  opId: string
  op: Op
  status: 'pending' | 'failed'
  attempts: number
  nextAt: number
  createdAt: number
  error?: string
}

export interface Member {
  email: string
  nama: string
}

export interface ApiError {
  code: 'UNAUTHORIZED' | 'VALIDATION' | 'DUPLICATE' | 'NOT_FOUND' | 'INTERNAL' | 'TIMEOUT' | 'UPSTREAM' | 'CONFIG' | 'NETWORK'
  message: string
  detail?: unknown
}

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiError; status: number }
