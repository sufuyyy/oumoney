'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Trash2, X } from 'lucide-react'
import { useStore } from '@/lib/store'
import { recentKeterangan, rincianOf, sortMaster, sumRincian } from '@/lib/compute'
import { formatNominalInput, parseNominal, rupiah } from '@/lib/format'
import { addDays, today } from '@/lib/date'
import type { Master, Rincian, Tipe, Transaksi } from '@/lib/types'
import { Button, FieldError, Ikon, Label, TextInput, cx } from '@/components/ui'
import { EmptyState, Screen } from '@/components/app'
import { MasterSheet } from '@/components/master-sheet'

interface Row {
  id: string
  nama: string
  nominal: string
}

type TanggalMode = 'hari' | 'kemarin' | 'pilih'

export function CatatForm({ editId, initialTipe, initialKategori, initialSumber }: { editId: string | null; initialTipe: Tipe; initialKategori: string | null; initialSumber: string | null }) {
  const router = useRouter()
  const store = useStore()
  const { data, hydrated, user, newId } = store
  const editing = editId ? data.transaksi.find((t) => t.id === editId) ?? null : null

  const kategori = useMemo(() => sortMaster(data.kategori.filter((k) => k.aktif || k.id === editing?.kategori_id)), [data.kategori, editing?.kategori_id])
  const sumber = useMemo(() => sortMaster(data.sumber.filter((k) => k.aktif || k.id === editing?.sumber_id)), [data.sumber, editing?.sumber_id])

  const [loaded, setLoaded] = useState(false)
  const [tipe, setTipe] = useState<Tipe>(initialTipe)
  const [nominal, setNominal] = useState('')
  const [nominalTouched, setNominalTouched] = useState(false)
  const [kategoriId, setKategoriId] = useState<string | null>(initialKategori)
  const [sumberId, setSumberId] = useState<string | null>(initialSumber)
  const [keterangan, setKeterangan] = useState('')
  const [showKetMasuk, setShowKetMasuk] = useState(false)
  const [tanggalMode, setTanggalMode] = useState<TanggalMode>('hari')
  const [tanggal, setTanggal] = useState(today())
  const [rows, setRows] = useState<Row[]>([])
  const [tried, setTried] = useState(false)
  const [sheet, setSheet] = useState(false)
  const nominalRef = useRef<HTMLInputElement>(null)
  const katRef = useRef<HTMLDivElement>(null)

  // Prefill once data is there (edit) or pick a default source for Masuk.
  useEffect(() => {
    if (!hydrated || loaded) return
    if (editId) {
      if (!editing) return
      const t0 = today()
      setTipe(editing.tipe)
      setNominal(formatNominalInput(String(editing.nominal)))
      setNominalTouched(true)
      setKategoriId(editing.kategori_id || null)
      setSumberId(editing.sumber_id || null)
      setKeterangan(editing.keterangan)
      setShowKetMasuk(!!editing.keterangan)
      setTanggal(editing.tanggal)
      setTanggalMode(editing.tanggal === t0 ? 'hari' : editing.tanggal === addDays(t0, -1) ? 'kemarin' : 'pilih')
      setRows(rincianOf(data, editing.id).map((r) => ({ id: r.id, nama: r.nama, nominal: r.nominal === null ? '' : formatNominalInput(String(r.nominal)) })))
    }
    setLoaded(true)
  }, [hydrated, loaded, editId, editing, data])

  // Masuk starts on the first source, so most entries are one tap.
  useEffect(() => {
    if (!editId && !sumberId && sumber[0]) setSumberId(sumber[0].id)
  }, [editId, sumberId, sumber])

  const nominalValue = parseNominal(nominal)
  const rincianSum = sumRincian(rows.map((r) => ({ nominal: parseNominal(r.nominal) })))
  const selectedSumber = sumber.find((s) => s.id === sumberId)
  const saran = tipe === 'keluar' ? recentKeterangan(data, { kategoriId: kategoriId ?? undefined, exclude: keterangan }) : []

  const errNominal = tried && !(nominalValue && nominalValue > 0)
  const errKategori = tried && tipe === 'keluar' && !kategori.some((k) => k.id === kategoriId)
  const errSumber = tried && tipe === 'masuk' && !sumber.some((k) => k.id === sumberId)

  function updateRows(next: Row[]) {
    setRows(next)
    // Rincian are notes; they only fill the amount while the user has not typed one.
    if (!nominalTouched) {
      const s = sumRincian(next.map((r) => ({ nominal: parseNominal(r.nominal) })))
      setNominal(s.any ? formatNominalInput(String(s.total)) : '')
    }
  }

  function submit() {
    setTried(true)
    const okNominal = !!nominalValue && nominalValue > 0
    const okRef = tipe === 'keluar' ? kategori.some((k) => k.id === kategoriId) : sumber.some((k) => k.id === sumberId)
    if (!okNominal) {
      nominalRef.current?.focus()
      return
    }
    if (!okRef) {
      katRef.current?.querySelector<HTMLButtonElement>('button')?.focus()
      return
    }
    const now = new Date().toISOString()
    const id = editing?.id ?? newId()
    const t: Transaksi = {
      id,
      tipe,
      nominal: nominalValue!,
      kategori_id: tipe === 'keluar' ? kategoriId! : '',
      sumber_id: tipe === 'masuk' ? sumberId! : '',
      keterangan: keterangan.trim(),
      tanggal,
      oleh: editing?.oleh ?? user.email,
      diubah_oleh: user.email,
      dibuat: editing?.dibuat ?? now,
      diubah: now,
    }
    const rincian: Rincian[] =
      tipe === 'keluar'
        ? rows
            .filter((r) => r.nama.trim())
            .map((r, i) => ({ id: r.id, transaksi_id: id, nama: r.nama.trim(), nominal: parseNominal(r.nominal), urutan: i }))
        : []
    store.saveTransaksi(t, rincian)
    const nama = t.keterangan || (tipe === 'keluar' ? kategori.find((k) => k.id === kategoriId)?.nama : selectedSumber?.nama) || 'Catatan'
    if (editing) store.showToast({ message: 'Perubahan disimpan' })
    else store.showToast({ message: `${nama} dicatat`, actionLabel: 'Batalkan', onAction: () => store.deleteTransaksi(id) })
    // Going back through history needs no server round trip, so it also works without signal.
    if (window.history.length > 1) router.back()
    else if (editing) router.replace(`/transaksi/${id}`)
    else router.replace(tanggal.slice(0, 7) === today().slice(0, 7) ? '/' : `/?bulan=${tanggal.slice(0, 7)}`)
  }

  if (editId && hydrated && store.initial !== 'loading' && !editing)
    return (
      <Screen>
        <FormHeader title="Ubah catatan" />
        <div className="px-5 pt-8">
          <EmptyState title="Catatan tidak ditemukan" action={<Button href="/">Ke Beranda</Button>}>
            Mungkin sudah dihapus dari HP lain.
          </EmptyState>
        </div>
      </Screen>
    )

  return (
    <Screen className="pb-32">
      <FormHeader title={editing ? 'Ubah catatan' : 'Catat transaksi'} />
      <form
        noValidate
        className="flex flex-col gap-[22px] px-5 pt-2"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <div role="radiogroup" aria-label="Tipe transaksi" className="grid grid-cols-2 rounded-2xl bg-muted p-1">
          {(['keluar', 'masuk'] as Tipe[]).map((v) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={tipe === v}
              onClick={() => setTipe(v)}
              className={cx('h-11 rounded-xl text-[15px] font-semibold', tipe === v ? (v === 'keluar' ? 'bg-keluar text-ink' : 'bg-masuk text-ink') : 'text-muted-fg')}
            >
              {v === 'keluar' ? 'Keluar' : 'Masuk'}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="nominal">Nominal</Label>
          <div className={cx('flex items-center gap-2 border-b-2 transition-colors', errNominal ? 'border-danger' : 'border-primary focus-within:border-ring')}>
            <span className="text-[22px] font-bold text-muted-fg">Rp</span>
            <input
              ref={nominalRef}
              id="nominal"
              inputMode="numeric"
              autoComplete="off"
              placeholder="0"
              value={nominal}
              aria-invalid={errNominal || undefined}
              aria-describedby={errNominal ? 'err-nominal' : undefined}
              onChange={(e) => {
                setNominal(formatNominalInput(e.target.value))
                setNominalTouched(e.target.value.trim() !== '')
              }}
              className="h-[60px] min-w-0 grow border-0 bg-transparent p-0 text-[38px] font-bold tracking-[-0.02em] outline-none placeholder:text-muted-fg/50 focus-visible:outline-none"
            />
          </div>
          {errNominal && <FieldError id="err-nominal">Isi nominalnya dulu</FieldError>}
        </div>

        {tipe === 'keluar' ? (
          <ChipGroup
            refEl={katRef}
            label="Kategori"
            items={kategori}
            value={kategoriId}
            onChange={setKategoriId}
            error={errKategori ? 'Pilih satu kategori' : null}
            extra={
              <Button variant="ghost" size="sm" onClick={() => setSheet(true)}>
                <Plus aria-hidden />
                Kategori baru
              </Button>
            }
          />
        ) : (
          <ChipGroup refEl={katRef} label="Sumber" items={sumber} value={sumberId} onChange={setSumberId} error={errSumber ? 'Pilih satu sumber' : null} />
        )}

        {tipe === 'keluar' || showKetMasuk ? (
          <div className="flex flex-col gap-2">
            <Label htmlFor="keterangan">Keterangan (opsional)</Label>
            <TextInput id="keterangan" value={keterangan} maxLength={120} placeholder={tipe === 'keluar' ? 'Misalnya Groceries' : 'Misalnya Gaji Desember'} onChange={(e) => setKeterangan(e.target.value)} autoComplete="off" />
            {saran.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-muted-fg">Pernah dipakai</span>
                {saran.map((s) => (
                  <Button key={s} variant="outline" size="sm" onClick={() => setKeterangan(s)}>
                    {s}
                  </Button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-muted-fg">Tercatat sebagai {selectedSumber?.nama ?? 'pemasukan'}</span>
            <Button variant="ghost" size="sm" onClick={() => setShowKetMasuk(true)}>
              <Plus aria-hidden />
              Tambah keterangan
            </Button>
          </div>
        )}

        <div className="flex flex-col gap-2.5">
          <span id="label-tanggal" className="text-[13px] font-semibold text-muted-fg">
            Tanggal
          </span>
          <div role="radiogroup" aria-labelledby="label-tanggal" className="flex flex-wrap gap-2">
            {(
              [
                ['hari', 'Hari ini'],
                ['kemarin', 'Kemarin'],
                ['pilih', 'Pilih tanggal'],
              ] as [TanggalMode, string][]
            ).map(([v, l]) => (
              <Chip
                key={v}
                selected={tanggalMode === v}
                onClick={() => {
                  setTanggalMode(v)
                  if (v === 'hari') setTanggal(today())
                  if (v === 'kemarin') setTanggal(addDays(today(), -1))
                }}
              >
                {l}
              </Chip>
            ))}
          </div>
          {tanggalMode === 'pilih' && (
            <TextInput type="date" aria-label="Tanggal transaksi" value={tanggal} max={today()} onChange={(e) => e.target.value && setTanggal(e.target.value)} className="w-auto self-start" />
          )}
        </div>

        {tipe === 'keluar' && (
          <section className="flex flex-col gap-3 rounded-2xl border border-dashed border-input bg-muted p-3 pl-4">
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-3">
                <Ikon name="rincian" size={40} />
                <span className="flex flex-col gap-0.5">
                  <span className="text-sm font-semibold">Rincian</span>
                  <span className="text-xs text-muted-fg">Opsional, misalnya isi belanjaan</span>
                </span>
              </span>
              <Button variant="outline" size="sm" onClick={() => updateRows([...rows, { id: newId(), nama: '', nominal: '' }])}>
                <Plus aria-hidden />
                Tambah
              </Button>
            </div>
            {rows.length > 0 && (
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {rows.map((r, i) => (
                  <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_112px_44px] items-center gap-2">
                    <TextInput
                      aria-label={`Nama rincian ${i + 1}`}
                      placeholder="Sabun"
                      value={r.nama}
                      autoFocus={i === rows.length - 1 && !r.nama}
                      maxLength={80}
                      onChange={(e) => updateRows(rows.map((x) => (x.id === r.id ? { ...x, nama: e.target.value } : x)))}
                    />
                    <TextInput
                      aria-label={`Nominal rincian ${i + 1}, opsional`}
                      placeholder="Rp"
                      inputMode="numeric"
                      value={r.nominal}
                      onChange={(e) => updateRows(rows.map((x) => (x.id === r.id ? { ...x, nominal: formatNominalInput(e.target.value) } : x)))}
                    />
                    <Button variant="ghost" size="icon" aria-label={`Hapus rincian ${i + 1}`} onClick={() => updateRows(rows.filter((x) => x.id !== r.id))}>
                      <Trash2 aria-hidden />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            {rincianSum.any && (
              <p className="m-0 text-xs text-muted-fg">
                Jumlah rincian {rupiah(rincianSum.total)}
                {nominalValue && nominalValue !== rincianSum.total ? `, nominal tetap ${rupiah(nominalValue)}` : ''}
              </p>
            )}
          </section>
        )}

        <div className="pb-safe fixed inset-x-0 bottom-0 z-20 mx-auto w-full max-w-[480px] border-t border-line bg-white px-5 pt-3 pb-7">
          <Button type="submit" size="lg" block>
            Simpan
          </Button>
        </div>
      </form>

      <MasterSheet
        open={sheet}
        onClose={() => setSheet(false)}
        kind="kategori"
        allowPickExisting
        onDone={(item) => {
          setKategoriId(item.id)
        }}
      />
    </Screen>
  )
}

function FormHeader({ title }: { title: string }) {
  const router = useRouter()
  return (
    <header className="grid grid-cols-[44px_minmax(0,1fr)_44px] items-center px-4 pt-4 pb-2">
      <Button variant="ghost" size="icon" aria-label="Tutup" onClick={() => (window.history.length > 1 ? router.back() : router.push('/'))}>
        <X aria-hidden />
      </Button>
      <h1 className="m-0 text-center text-[17px] font-bold">{title}</h1>
      <span />
    </header>
  )
}

function Chip({ selected, onClick, children, invalid }: { selected: boolean; onClick: () => void; children: React.ReactNode; invalid?: boolean }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={cx(
        'h-10 rounded-full px-3.5 text-sm whitespace-nowrap',
        selected ? 'border border-masuk-strong bg-masuk-strong font-bold text-ink' : cx('border bg-white font-medium text-ink', invalid ? 'border-[#E39A90]' : 'border-input'),
      )}
    >
      {children}
    </button>
  )
}

function ChipGroup({
  label,
  items,
  value,
  onChange,
  error,
  extra,
  refEl,
}: {
  label: string
  items: Master[]
  value: string | null
  onChange: (id: string) => void
  error: string | null
  extra?: React.ReactNode
  refEl: React.RefObject<HTMLDivElement | null>
}) {
  const id = `label-${label.toLowerCase()}`
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex min-h-9 items-center justify-between">
        <span id={id} className="text-[13px] font-semibold text-muted-fg">
          {label}
        </span>
        {extra}
      </div>
      <div ref={refEl} role="radiogroup" aria-labelledby={id} aria-describedby={error ? `err-${id}` : undefined} className="flex flex-wrap gap-2">
        {items.map((k) => (
          <Chip key={k.id} selected={value === k.id} onClick={() => onChange(k.id)} invalid={!!error}>
            {k.nama}
          </Chip>
        ))}
      </div>
      {error && <FieldError id={`err-${id}`}>{error}</FieldError>}
    </div>
  )
}
