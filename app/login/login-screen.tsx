'use client'

import { useEffect, useState } from 'react'
import { useFormStatus } from 'react-dom'
import { CheckCircle2, Loader2 } from 'lucide-react'
import { FieldError, buttonClass } from '@/components/ui'
import { PENDING_KEY } from '@/lib/store'

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus()
  return (
    <button type="submit" className={buttonClass('default', 'lg', 'w-full')} aria-busy={pending || undefined} disabled={pending}>
      {pending && <Loader2 className="spin" aria-hidden />}
      {pending ? 'Menghubungkan ke Google…' : label}
    </button>
  )
}

export function LoginScreen({ action, error, email, sesi }: { action: () => Promise<void>; error: 'akun' | 'lain' | null; email: string | null; sesi: boolean }) {
  const [pending, setPending] = useState(0)
  useEffect(() => {
    try {
      setPending(Number(localStorage.getItem(PENDING_KEY) ?? 0) || 0)
    } catch {
      setPending(0)
    }
  }, [])

  const expired = !error && (sesi || pending > 0)
  const small = error === 'akun' || expired

  return (
    <main className="relative mx-auto flex min-h-dvh w-full max-w-[480px] flex-col overflow-hidden" style={{ background: 'linear-gradient(180deg, #EFE8FF 0%, #FBF2FA 48%, #FFFFFF 78%)' }}>
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 h-[480px] opacity-55"
        style={{
          backgroundImage: 'radial-gradient(#C9B6FF 1.3px, transparent 1.4px)',
          backgroundSize: '22px 22px',
          WebkitMaskImage: 'linear-gradient(180deg, #000 0%, transparent 100%)',
          maskImage: 'linear-gradient(180deg, #000 0%, transparent 100%)',
        }}
      />
      <div aria-hidden className="absolute top-10 -right-[60px] size-[220px] rounded-full border-[1.5px] border-white opacity-70" />
      <div aria-hidden className="absolute top-[300px] -left-10 size-[140px] rounded-full border-[1.5px] border-white opacity-60" />
      <div className={`relative flex justify-center ${small ? 'pt-16' : 'pt-[72px]'}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/login-hero.svg" alt="" width={small ? 240 : 300} height={small ? 240 : 300} className="block" />
      </div>
      <div className="relative flex grow flex-col justify-between gap-8 px-6 pt-6 pb-10">
        {error === 'akun' ? (
          <div className="flex flex-col gap-3">
            <FieldError>Gagal masuk</FieldError>
            <h1 className="m-0 text-[28px] leading-tight font-extrabold tracking-[-0.02em]">Akun ini belum terdaftar</h1>
            <p className="m-0 text-[15px] leading-relaxed text-muted-fg">
              {email ? (
                <>
                  Tadi masuk sebagai <strong className="text-ink">{email}</strong>.{' '}
                </>
              ) : null}
              Oumoney hanya bisa dibuka dua akun keluarga yang terdaftar.
            </p>
          </div>
        ) : expired ? (
          <div className="flex flex-col gap-3.5">
            <h1 className="m-0 text-[28px] leading-tight font-extrabold tracking-[-0.02em]">Sesi sudah habis</h1>
            <p className="m-0 text-[15px] leading-relaxed text-muted-fg">Masuk lagi untuk lanjut mencatat.</p>
            {pending > 0 && (
              <div className="flex items-start gap-2.5 rounded-[14px] border border-input bg-white px-3.5 py-3 text-[13px] leading-normal">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                <span>
                  <strong>{pending} catatan belum terkirim</strong> dan masih aman di HP ini. Dikirim otomatis setelah masuk.
                </span>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <h1 className="m-0 text-[30px] leading-tight font-extrabold tracking-[-0.02em]">Oumoney</h1>
            <p className="m-0 text-[15px] leading-relaxed text-muted-fg">Catat pengeluaran dan pemasukan berdua, lalu lihat uangnya ke mana tiap bulan.</p>
            {error === 'lain' && <FieldError>Login gagal. Coba lagi sebentar.</FieldError>}
          </div>
        )}
        <form action={action} className="flex flex-col gap-3.5">
          <SubmitButton label={error === 'akun' ? 'Masuk dengan akun lain' : 'Masuk dengan Google'} />
          {!error && !expired && <p className="m-0 text-center text-[13px] leading-normal text-muted-fg">Hanya dua akun keluarga yang terdaftar yang bisa masuk.</p>}
        </form>
      </div>
    </main>
  )
}
