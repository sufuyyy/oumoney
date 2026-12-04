import type { Transaksi } from './types'

const nf = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 })

/** 12500000 -> "Rp12.500.000" */
export function rupiah(n: number): string {
  return 'Rp' + nf.format(Math.round(Math.abs(n)))
}

/** Signed amount for a transaction row: "−Rp50.000" or "+Rp500.000". */
export function signedRupiah(t: Pick<Transaksi, 'tipe' | 'nominal'>): string {
  return (t.tipe === 'keluar' ? '−' : '+') + rupiah(t.nominal)
}

/** Net amount with sign, zero without sign. */
export function netRupiah(n: number): string {
  if (n === 0) return rupiah(0)
  return (n < 0 ? '−' : '+') + rupiah(n)
}

/** Keep digits only and parse to integer rupiah. Empty -> null. */
export function parseNominal(input: string): number | null {
  const digits = input.replace(/\D/g, '')
  if (!digits) return null
  const n = Number(digits)
  return Number.isSafeInteger(n) ? n : null
}

/** Format what the user typed with thousand separators: "50000" -> "50.000". */
export function formatNominalInput(input: string): string {
  const n = parseNominal(input)
  return n === null ? '' : nf.format(n)
}

export function initials(nama: string): string {
  return nama.trim().charAt(0).toUpperCase() || '?'
}
