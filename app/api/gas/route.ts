import { NextResponse, type NextRequest } from 'next/server'
import { currentUser } from '@/lib/session'
import { mockError, mockGas, resetMock } from '@/lib/mock-gas'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const ACTIONS = new Set(['getAll', 'saveTransaksi', 'deleteTransaksi', 'saveKategori', 'saveSumber', 'reorderKategori', 'reorderSumber'])
const TIMEOUT_MS = 15_000

function reply(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

function fail(status: number, code: string, message: string) {
  return reply({ ok: false, error: { code, message } }, status)
}

const useMock = () => process.env.NODE_ENV === 'development' && process.env.MOCK_GAS === '1'

export async function POST(req: NextRequest) {
  const user = await currentUser()
  if (!user) return fail(401, 'UNAUTHORIZED', 'Sesi sudah habis')

  let body: { action?: string; payload?: Record<string, unknown> }
  try {
    body = await req.json()
  } catch {
    return fail(400, 'VALIDATION', 'Body harus JSON')
  }
  const action = String(body.action ?? '')
  if (!ACTIONS.has(action)) return fail(400, 'VALIDATION', 'Aksi tidak dikenal')

  if (useMock()) {
    // Dev knob: cookie mock_mode = slow | down | empty | sample
    const mode = req.cookies.get('mock_mode')?.value
    const gm = globalThis as unknown as { __oumoneyMockMode?: string }
    if ((mode === 'empty' || mode === 'sample') && gm.__oumoneyMockMode !== mode) {
      resetMock(mode)
      gm.__oumoneyMockMode = mode
    }
    if (mode === 'slow') await new Promise((r) => setTimeout(r, 4000))
    if (mode === 'down') return fail(502, 'UPSTREAM', 'Google Sheets tidak merespons')
    try {
      return reply({ ok: true, data: mockGas(action, body.payload ?? {}, user.email) })
    } catch (e) {
      return reply({ ok: false, error: mockError(e) }, 422)
    }
  }

  const url = process.env.GAS_URL
  const token = process.env.GAS_TOKEN
  if (!url || !token) return fail(500, 'CONFIG', 'GAS_URL atau GAS_TOKEN belum diisi')

  let res: Response
  try {
    res = await fetch(url, {
      method: 'POST',
      // text/plain keeps Apps Script from rejecting the request; it parses the body itself.
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, payload: body.payload ?? {}, token, user: user.email }),
      redirect: 'follow',
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch (e) {
    const timedOut = e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError')
    return fail(timedOut ? 504 : 502, timedOut ? 'TIMEOUT' : 'UPSTREAM', timedOut ? 'Google Sheets terlalu lama merespons' : 'Google Sheets tidak bisa dihubungi')
  }

  let data: { ok?: boolean; error?: { code?: string; message?: string } }
  try {
    data = JSON.parse(await res.text())
  } catch {
    return fail(502, 'UPSTREAM', 'Jawaban Apps Script tidak bisa dibaca')
  }
  if (data.ok) return reply(data)
  // A token mismatch is our configuration, not the user's session.
  if (data.error?.code === 'UNAUTHORIZED') return fail(500, 'CONFIG', 'Token Apps Script tidak cocok')
  const permanent = ['VALIDATION', 'DUPLICATE', 'NOT_FOUND'].includes(String(data.error?.code))
  return reply(data, permanent ? 422 : 502)
}
