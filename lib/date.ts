const TZ = 'Asia/Jakarta'
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']

/** Today as YYYY-MM-DD in Asia/Jakarta. */
export function today(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}

export function currentMonth(now: Date = new Date()): string {
  return today(now).slice(0, 7)
}

function parts(ymd: string): [number, number, number] {
  const [y, m, d] = ymd.split('-').map(Number)
  return [y, m, d]
}

/** Day arithmetic on a calendar date string, no timezone involved. */
export function addDays(ymd: string, days: number): string {
  const [y, m, d] = parts(ymd)
  const dt = new Date(Date.UTC(y, m - 1, d + days))
  return dt.toISOString().slice(0, 10)
}

function weekday(ymd: string): string {
  const [y, m, d] = parts(ymd)
  return HARI[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]
}

/** "Hari ini", "Kemarin", "Rabu, 3 Des", or "Rabu, 3 Des 2025" for another year. */
export function labelTanggal(ymd: string, now: Date = new Date()): string {
  const t = today(now)
  if (ymd === t) return 'Hari ini'
  if (ymd === addDays(t, -1)) return 'Kemarin'
  const [y, m, d] = parts(ymd)
  const base = `${weekday(ymd)}, ${d} ${BULAN_PENDEK[m - 1]}`
  return y === parts(t)[0] ? base : `${base} ${y}`
}

/** "Kamis, 4 Des 2026" */
export function labelTanggalPanjang(ymd: string): string {
  const [y, m, d] = parts(ymd)
  return `${weekday(ymd)}, ${d} ${BULAN_PENDEK[m - 1]} ${y}`
}

/** "2026-12" -> "Desember 2026" */
export function labelBulan(ym: string): string {
  const [y, m] = ym.split('-').map(Number)
  return `${BULAN[m - 1]} ${y}`
}

/** "2026-12" -> "Desember" */
export function namaBulan(ym: string): string {
  return BULAN[Number(ym.split('-')[1]) - 1]
}

export function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1 + delta, 1))
  return dt.toISOString().slice(0, 7)
}

export function isMonthKey(v: unknown): v is string {
  return typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v)
}

export function isDateKey(v: unknown): v is string {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
}

/** "16.20" in Asia/Jakarta */
export function jam(ts: number): string {
  return new Intl.DateTimeFormat('id-ID', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ts)).replace(':', '.')
}
