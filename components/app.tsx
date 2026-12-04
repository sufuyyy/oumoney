'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import type { ReactNode } from 'react'
import { ChevronLeft, ChevronRight, CircleAlert, Loader2, Plus, Settings } from 'lucide-react'
import { useStore } from '@/lib/store'
import { masterOf, namaTransaksi, rincianOf } from '@/lib/compute'
import { signedRupiah } from '@/lib/format'
import { currentMonth, labelBulan, shiftMonth } from '@/lib/date'
import { describeOp } from '@/lib/outbox'
import type { Transaksi } from '@/lib/types'
import { Alert, Button, Ikon, cx } from './ui'

/** fab: leave room below the content so the Catat button never covers the last row. */
export function Screen({ children, nav, fab, className }: { children: ReactNode; nav?: boolean; fab?: boolean; className?: string }) {
  return <div className={cx('relative mx-auto flex min-h-dvh w-full max-w-[480px] flex-col bg-white', nav && (fab ? 'pb-44' : 'pb-28'), className)}>{children}</div>
}

export function BottomNav() {
  const path = usePathname()
  const at = (p: string) => (p === '/' ? path === '/' : path.startsWith(p))
  const item = 'flex flex-col items-center justify-center gap-1 text-xs'
  return (
    <nav aria-label="Navigasi utama" className="pb-safe fixed inset-x-0 bottom-0 z-30 mx-auto w-full max-w-[480px] border-t border-line bg-white">
      <div className="grid h-[64px] grid-cols-3">
        <Link href="/" aria-current={at('/') ? 'page' : undefined} className={cx(item, at('/') ? 'font-bold text-primary' : 'font-medium text-muted-fg')}>
          {at('/') ? (
            <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden>
              <path d="M3.5 10.6 12 3.6l8.5 7V19.5a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5z" fill="#2A1B5C" />
              <rect x="10" y="14.5" width="4" height="6.5" rx="1" fill="#FFFFFF" />
            </svg>
          ) : (
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#615C70" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M3.5 10.6 12 3.6l8.5 7V19.5a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5z" />
              <path d="M10 21v-6h4v6" />
            </svg>
          )}
          Beranda
        </Link>
        <Link href="/riwayat" aria-current={at('/riwayat') ? 'page' : undefined} className={cx(item, at('/riwayat') ? 'font-bold text-primary' : 'font-medium text-muted-fg')}>
          {at('/riwayat') ? (
            <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden>
              <circle cx="12" cy="12" r="9.5" fill="#2A1B5C" />
              <path d="M12 7v5l3 2" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ) : (
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#615C70" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
          )}
          Riwayat
        </Link>
        <Link href="/pengaturan" aria-current={at('/pengaturan') ? 'page' : undefined} className={cx(item, at('/pengaturan') ? 'font-bold text-primary' : 'font-medium text-muted-fg')}>
          <Settings className="size-6" strokeWidth={at('/pengaturan') ? 2.2 : 1.8} aria-hidden />
          Pengaturan
        </Link>
      </div>
    </nav>
  )
}

export function Fab({ href = '/catat' }: { href?: string }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[84px] z-30 mx-auto flex w-full max-w-[480px] justify-end px-5">
      <Link href={href} className="pointer-events-auto inline-flex h-14 items-center gap-2 rounded-full bg-primary px-[22px] text-base font-bold text-white shadow-[0_10px_24px_-8px_rgba(42,27,92,0.55)]">
        <Plus className="size-5" aria-hidden />
        Catat
      </Link>
    </div>
  )
}

export function TopBar({ title, subtitle, back, backLabel = 'Kembali', right }: { title: string; subtitle?: string; back?: string; backLabel?: string; right?: ReactNode }) {
  const router = useRouter()
  return (
    <header className="grid grid-cols-[44px_minmax(0,1fr)_minmax(44px,auto)] items-center gap-2 px-4 pt-4 pb-2">
      {back ? (
        <Button variant="ghost" size="icon" href={back} aria-label={backLabel}>
          <ChevronLeft aria-hidden />
        </Button>
      ) : (
        <Button variant="ghost" size="icon" aria-label={backLabel} onClick={() => router.back()}>
          <ChevronLeft aria-hidden />
        </Button>
      )}
      <div className="flex min-w-0 flex-col items-center gap-0.5 text-center">
        <h1 className="m-0 max-w-full truncate text-[17px] font-bold">{title}</h1>
        {subtitle && <span className="text-xs text-muted-fg">{subtitle}</span>}
      </div>
      <div className="flex justify-end">{right}</div>
    </header>
  )
}

export function MonthHeader({ month, hrefFor }: { month: string; hrefFor: (m: string) => string }) {
  const isCurrent = month >= currentMonth()
  return (
    <header className="flex items-end justify-between px-5 pt-7 pb-4">
      <div className="flex flex-col gap-0.5">
        <span className="text-[13px] font-semibold text-muted-fg">{isCurrent ? 'Bulan ini' : 'Bulan'}</span>
        <h1 className="m-0 text-[clamp(21px,6.6vw,26px)] leading-tight font-extrabold tracking-[-0.02em] whitespace-nowrap">{labelBulan(month)}</h1>
      </div>
      <div className="flex gap-1">
        <Button variant="outline" size="icon" href={hrefFor(shiftMonth(month, -1))} aria-label="Bulan sebelumnya">
          <ChevronLeft aria-hidden />
        </Button>
        {isCurrent ? (
          <Button variant="outline" size="icon" disabled aria-label="Bulan berikutnya">
            <ChevronRight aria-hidden />
          </Button>
        ) : (
          <Button variant="outline" size="icon" href={hrefFor(shiftMonth(month, 1))} aria-label="Bulan berikutnya">
            <ChevronRight aria-hidden />
          </Button>
        )}
      </div>
    </header>
  )
}

export function SyncBadge({ id }: { id: string }) {
  const { statusOf, pendingLabel } = useStore()
  const s = statusOf(id)
  if (s === 'failed')
    return (
      <span className="inline-flex w-fit items-center gap-1 rounded-full border border-danger-line bg-danger-soft px-2 py-0.5 text-xs font-semibold text-danger-ink">
        <CircleAlert className="size-3" aria-hidden />
        Gagal dikirim
      </span>
    )
  if (s === 'pending')
    return (
      <span className="inline-flex w-fit items-center gap-1 rounded-full border border-dashed border-[#9178F0] bg-muted px-2 py-0.5 text-xs font-semibold text-primary">
        <Loader2 className="spin size-3" aria-hidden />
        {pendingLabel(id)}
      </span>
    )
  return null
}

export function TxRow({ t, meta, showIcon = true }: { t: Transaksi; meta: string; showIcon?: boolean }) {
  const { data } = useStore()
  const m = masterOf(data, t)
  return (
    <Link href={`/transaksi/${t.id}`} className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
      {showIcon && (
        <span className="flex size-11 shrink-0 items-center justify-center">
          <Ikon name={m?.ikon ?? 'lainnya'} size={40} />
        </span>
      )}
      <span className="flex min-w-0 grow flex-col gap-0.5">
        <span className="truncate text-[15px] font-semibold">{namaTransaksi(data, t)}</span>
        <span className="truncate text-xs text-muted-fg">{meta}</span>
        <SyncBadge id={t.id} />
      </span>
      <span className="text-[15px] font-bold whitespace-nowrap">{signedRupiah(t)}</span>
    </Link>
  )
}

export function useTxMeta() {
  const { data, memberName } = useStore()
  return {
    withMaster: (t: Transaksi, tail: string) => [masterOf(data, t)?.nama, tail].filter(Boolean).join(' · '),
    withRincian: (t: Transaksi) => {
      const n = rincianOf(data, t.id).length
      return [n ? `${n} rincian` : '', memberName(t.oleh)].filter(Boolean).join(' · ')
    },
    who: (t: Transaksi) => memberName(t.oleh),
  }
}

export function FailedAlert() {
  const { failed, data, retry, discard } = useStore()
  if (failed.length === 0) return null
  const first = failed[0]
  const title = failed.length === 1 ? '1 catatan gagal dikirim' : `${failed.length} catatan gagal dikirim`
  const editHref = first.op.kind === 'saveTransaksi' ? `/catat?id=${first.op.transaksi.id}` : null
  return (
    <Alert
      title={title}
      actions={
        <>
          <Button size="sm" onClick={() => retry()}>
            Kirim ulang
          </Button>
          {editHref ? (
            <Button variant="ghost" size="sm" href={editHref}>
              Ubah catatan
            </Button>
          ) : (
            <Button variant="ghost" size="sm" onClick={() => discard(first.opId)}>
              Buang perubahan
            </Button>
          )}
        </>
      }
    >
      {describeOp(first.op, data)}
      {first.op.kind === 'saveTransaksi' ? ` ${signedRupiah(first.op.transaksi)}` : ''} ditolak Google Sheets{first.error ? `: ${first.error}` : ''}. Datanya masih aman di HP ini.
    </Alert>
  )
}

export function EmptyState({ icon, title, children, action, tone = 'muted', role }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode; tone?: 'muted' | 'dashed'; role?: 'status' | 'alert' }) {
  return (
    <section
      role={role}
      className={cx('flex flex-col items-center gap-3.5 rounded-[20px] px-6 py-8 text-center', tone === 'muted' ? 'bg-muted' : 'border border-dashed border-input bg-white')}
    >
      {icon}
      <h2 className="m-0 text-lg leading-snug font-bold">{title}</h2>
      {children && <p className="m-0 max-w-[290px] text-sm leading-relaxed text-muted-fg">{children}</p>}
      {action}
    </section>
  )
}

export function IconDot({ children, danger }: { children: ReactNode; danger?: boolean }) {
  return <span className={cx('flex size-16 items-center justify-center rounded-full bg-white', danger ? 'text-danger' : 'text-muted-fg')}>{children}</span>
}

export function ToastView() {
  const { toast, hideToast } = useStore()
  if (!toast) return null
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[156px] z-40 mx-auto w-full max-w-[480px] px-4">
      <div role="status" className="pointer-events-auto flex items-center justify-between gap-3 rounded-[14px] bg-primary py-1.5 pr-1.5 pl-4 text-sm font-semibold text-white shadow-lg">
        <span className="py-3">{toast.message}</span>
        {toast.actionLabel && (
          <button
            type="button"
            className="flex min-h-11 items-center px-3 font-bold text-[#D9C7FF]"
            onClick={() => {
              toast.onAction?.()
              hideToast()
            }}
          >
            {toast.actionLabel}
          </button>
        )}
      </div>
    </div>
  )
}
