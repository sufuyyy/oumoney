import type { ApiError, ApiResult } from './types'

/** Call the Apps Script backend through our own server route. Never throws. */
export async function callGas<T>(action: string, payload: unknown): Promise<ApiResult<T>> {
  let res: Response
  try {
    res = await fetch('/api/gas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, payload }),
      cache: 'no-store',
    })
  } catch {
    return { ok: false, status: 0, error: { code: 'NETWORK', message: 'Tidak ada sambungan internet' } }
  }
  let body: { ok?: boolean; data?: T; error?: { code: string; message: string; detail?: unknown } }
  try {
    body = await res.json()
  } catch {
    return { ok: false, status: res.status, error: { code: 'UPSTREAM', message: 'Jawaban server tidak bisa dibaca' } }
  }
  if (res.ok && body.ok) return { ok: true, data: body.data as T }
  const error = (body.error ?? { code: 'UPSTREAM', message: 'Permintaan gagal' }) as ApiError
  return { ok: false, status: res.status, error }
}
