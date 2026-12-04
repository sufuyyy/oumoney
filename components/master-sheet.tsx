'use client'

import { useEffect, useState } from 'react'
import { useStore } from '@/lib/store'
import { findDuplicate } from '@/lib/compute'
import { IKON_KATEGORI, IKON_SUMBER } from '@/lib/icons'
import type { Master, MasterKind } from '@/lib/types'
import { Button, FieldError, Ikon, Label, Sheet, TextInput, cx } from './ui'

interface Props {
  open: boolean
  onClose: () => void
  kind: MasterKind
  /** Edit this item; omit to create a new one. */
  editing?: Master | null
  /** Called with the saved, restored, or picked item. */
  onDone?: (item: Master) => void
  /** Offer "Pakai X" when the name already exists and is active (used from the form). */
  allowPickExisting?: boolean
}

export function MasterSheet({ open, onClose, kind, editing, onDone, allowPickExisting }: Props) {
  const { data, saveMaster, newId } = useStore()
  const items = kind === 'kategori' ? data.kategori : data.sumber
  const ikonList = kind === 'kategori' ? IKON_KATEGORI : IKON_SUMBER
  const [nama, setNama] = useState('')
  const [ikon, setIkon] = useState('lainnya')
  const [tried, setTried] = useState(false)

  useEffect(() => {
    if (!open) return
    setNama(editing?.nama ?? '')
    setIkon(editing?.ikon ?? (kind === 'kategori' ? 'lainnya' : 'lainnya'))
    setTried(false)
  }, [open, editing, kind])

  const label = kind === 'kategori' ? 'kategori' : 'sumber'
  const trimmed = nama.trim()
  const dup = findDuplicate(items, trimmed, editing?.id)
  const emptyErr = tried && !trimmed
  const dupErr = tried && !!dup

  function submit() {
    setTried(true)
    if (!trimmed || dup) return
    const maxUrut = items.reduce((m, k) => Math.max(m, k.urutan), -1)
    const item: Master = editing ? { ...editing, nama: trimmed, ikon } : { id: newId(), nama: trimmed, ikon, urutan: maxUrut + 1, aktif: true }
    saveMaster(kind, item)
    onDone?.(item)
    onClose()
  }

  function restore() {
    if (!dup) return
    const item = { ...dup, aktif: true }
    saveMaster(kind, item)
    onDone?.(item)
    onClose()
  }

  function pick() {
    if (!dup) return
    onDone?.(dup)
    onClose()
  }

  const title = editing ? `Ubah ${label}` : kind === 'kategori' ? 'Kategori baru' : 'Sumber baru'

  return (
    <Sheet open={open} onClose={onClose} labelledBy="judul-master">
      <div className="flex items-center gap-3">
        <Ikon name={ikon} size={40} />
        <div className="flex flex-col gap-0.5">
          <h2 id="judul-master" className="m-0 text-lg font-bold">
            {title}
          </h2>
          <span className="text-xs text-muted-fg">Muncul di Beranda dan form catat</span>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span id="label-ikon" className="text-[13px] font-semibold text-muted-fg">
          Ikon
        </span>
        <div role="radiogroup" aria-labelledby="label-ikon" className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pt-0.5 pb-1">
          {ikonList.map((i) => (
            <button
              key={i.key}
              type="button"
              role="radio"
              aria-checked={ikon === i.key}
              aria-label={i.label}
              onClick={() => setIkon(i.key)}
              className={cx('flex size-[52px] shrink-0 items-center justify-center rounded-[14px]', ikon === i.key ? 'border-2 border-primary bg-muted' : 'border border-line bg-white')}
            >
              <Ikon name={i.key} size={36} />
            </button>
          ))}
        </div>
      </div>

      <form
        className="flex flex-col gap-[18px]"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <div className="flex flex-col gap-2">
          <Label htmlFor="nama-master">{kind === 'kategori' ? 'Nama kategori' : 'Nama sumber'}</Label>
          <TextInput
            id="nama-master"
            data-autofocus
            value={nama}
            maxLength={40}
            placeholder={kind === 'kategori' ? 'Misalnya Pendidikan' : 'Misalnya Sewa kos'}
            onChange={(e) => setNama(e.target.value)}
            invalid={emptyErr || dupErr}
            aria-describedby={emptyErr || dupErr ? 'err-master' : undefined}
            autoComplete="off"
          />
          {emptyErr && <FieldError id="err-master">Isi nama {label} dulu</FieldError>}
          {dupErr && dup && (
            <>
              <FieldError id="err-master">{dup.aktif ? `${dup.nama} sudah ada` : `${dup.nama} sudah ada di arsip`}</FieldError>
              <span className="text-[13px] leading-normal text-muted-fg">
                {dup.aktif ? (allowPickExisting ? 'Pakai yang sudah ada, atau ganti namanya.' : 'Ganti namanya supaya tidak tertukar.') : 'Pulihkan supaya bisa dipakai lagi. Catatan lamanya tetap ada.'}
              </span>
            </>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Button variant="outline" size="lg" onClick={onClose}>
            Batal
          </Button>
          {dupErr && dup && !dup.aktif ? (
            <Button size="lg" onClick={restore}>
              Pulihkan
            </Button>
          ) : dupErr && dup && allowPickExisting ? (
            <Button size="lg" onClick={pick}>
              Pakai {dup.nama.length > 12 ? 'itu' : dup.nama}
            </Button>
          ) : (
            <Button size="lg" type="submit">
              Simpan
            </Button>
          )}
        </div>
      </form>
    </Sheet>
  )
}
