export interface IkonOption {
  key: string
  label: string
}

/** Category icons, in picker order. Files live in /public/icons. */
export const IKON_KATEGORI: IkonOption[] = [
  { key: 'rumah', label: 'Rumah tangga' },
  { key: 'makan', label: 'Makan' },
  { key: 'jajan', label: 'Jajan' },
  { key: 'transport', label: 'Transport' },
  { key: 'tagihan', label: 'Tagihan' },
  { key: 'tarik-tunai', label: 'Tarik tunai' },
  { key: 'belanja', label: 'Belanja' },
  { key: 'listrik', label: 'Listrik' },
  { key: 'internet', label: 'Internet dan pulsa' },
  { key: 'kesehatan', label: 'Kesehatan' },
  { key: 'pendidikan', label: 'Pendidikan' },
  { key: 'anak', label: 'Anak' },
  { key: 'hiburan', label: 'Hiburan' },
  { key: 'pakaian', label: 'Pakaian' },
  { key: 'cicilan', label: 'Cicilan' },
  { key: 'tabungan', label: 'Tabungan' },
  { key: 'sosial', label: 'Sedekah dan sosial' },
  { key: 'asuransi', label: 'Asuransi' },
  { key: 'liburan', label: 'Liburan' },
  { key: 'lainnya', label: 'Lainnya' },
]

export const IKON_SUMBER: IkonOption[] = [
  { key: 'gaji', label: 'Gaji' },
  { key: 'freelance', label: 'Freelance' },
  { key: 'bonus', label: 'Bonus' },
  { key: 'investasi', label: 'Investasi' },
  { key: 'masuk', label: 'Pemasukan' },
  { key: 'lainnya', label: 'Lainnya' },
]
