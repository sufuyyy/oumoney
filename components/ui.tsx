'use client'

import Link from 'next/link'
import { forwardRef, useEffect, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react'
import { CircleAlert, Loader2 } from 'lucide-react'

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ')
}

type Variant = 'default' | 'outline' | 'secondary' | 'ghost'
type Size = 'sm' | 'default' | 'lg' | 'icon'

const variants: Record<Variant, string> = {
  default: 'bg-primary text-white hover:bg-primary/90',
  outline: 'border border-input bg-white text-ink hover:bg-muted',
  secondary: 'bg-secondary text-ink hover:bg-secondary/80',
  ghost: 'text-ink hover:bg-muted',
}
const sizes: Record<Size, string> = {
  sm: 'h-9 px-3 text-sm gap-1.5 rounded-[10px]',
  default: 'h-11 px-4 text-[15px] gap-2 rounded-xl',
  lg: 'h-[52px] px-5 text-base font-bold gap-2 rounded-[14px]',
  icon: 'h-11 w-11 rounded-xl',
}

export function buttonClass(variant: Variant = 'default', size: Size = 'default', extra?: string) {
  return cx(
    'inline-flex shrink-0 items-center justify-center font-semibold whitespace-nowrap transition-colors select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-[18px] [&_svg]:shrink-0',
    variants[variant],
    sizes[size],
    extra,
  )
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  href?: string
  block?: boolean
  busy?: boolean
}

export function Button({ variant = 'default', size = 'default', href, block, busy, className, children, ...rest }: ButtonProps) {
  const cls = buttonClass(variant, size, cx(block && 'w-full', className))
  if (href) {
    return (
      <Link href={href} className={cls} aria-label={rest['aria-label']}>
        {children}
      </Link>
    )
  }
  return (
    <button type="button" className={cls} aria-busy={busy || undefined} {...rest}>
      {busy && <Loader2 className="spin" aria-hidden />}
      {children}
    </button>
  )
}

export const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(function TextInput(
  { invalid, className, ...rest },
  ref,
) {
  return (
    <input
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cx(
        'h-12 w-full rounded-xl border bg-white px-3.5 text-[15px] outline-none placeholder:text-muted-fg/70 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30',
        invalid ? 'border-danger ring-[3px] ring-danger/15' : 'border-input',
        className,
      )}
      {...rest}
    />
  )
})

export function Label({ htmlFor, id, children }: { htmlFor?: string; id?: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} id={id} className="text-[13px] font-semibold text-muted-fg">
      {children}
    </label>
  )
}

export function FieldError({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <span id={id} className="flex items-center gap-1.5 text-[13px] font-semibold text-danger">
      <CircleAlert className="size-4 shrink-0" aria-hidden />
      {children}
    </span>
  )
}

export function Progress({ value, track = 'bg-white/60', bar = 'bg-keluar-strong', label }: { value: number; track?: string; bar?: string; label?: string }) {
  const v = Math.max(0, Math.min(100, value))
  return (
    <div className={cx('h-2 w-full overflow-hidden rounded-full', track)} role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className={cx('h-full rounded-full', bar)} style={{ width: `${v}%` }} />
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('skeleton rounded-[14px]', className)} aria-hidden />
}

export function Alert({ title, children, actions }: { title: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <div role="alert" className="grid grid-cols-[28px_1fr] gap-x-0 gap-y-0.5 rounded-2xl border border-danger-line bg-danger-soft px-4 py-3 text-sm text-danger">
      <CircleAlert className="mt-0.5 size-4" aria-hidden />
      <div className="font-bold">{title}</div>
      {children && <div className="col-start-2 text-danger-ink">{children}</div>}
      {actions && <div className="col-start-2 mt-2 flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function Ikon({ name, size = 40, className, dim }: { name: string; size?: number; className?: string; dim?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/icons/${name || 'lainnya'}.svg`} alt="" width={size} height={size} className={cx('block shrink-0', dim && 'opacity-55', className)} style={{ width: size, height: size }} />
  )
}

/** Bottom sheet that hugs its content. Esc and the scrim close it. */
export function Sheet({ open, onClose, labelledBy, children }: { open: boolean; onClose: () => void; labelledBy: string; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const first = panel.current?.querySelector<HTMLElement>('[data-autofocus]') ?? panel.current?.querySelector<HTMLElement>('input,button')
    first?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      prev?.focus?.()
    }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50">
      <div className="sheet-scrim absolute inset-0 bg-ink/50" onClick={onClose} aria-hidden />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className="sheet-panel pb-safe absolute inset-x-0 bottom-0 mx-auto flex max-h-[90dvh] w-full max-w-[480px] flex-col gap-[18px] overflow-y-auto rounded-t-3xl bg-white px-5 pt-2.5 pb-8"
      >
        <span aria-hidden className="h-[5px] w-10 self-center rounded-full bg-input" />
        {children}
      </div>
    </div>
  )
}

export function PageTitle({ children }: { children: ReactNode }) {
  return <h1 className="m-0 text-[26px] leading-tight font-extrabold tracking-[-0.02em]">{children}</h1>
}

export function SrStatus({ children }: { children: ReactNode }) {
  return (
    <span role="status" className="sr-only">
      {children}
    </span>
  )
}
