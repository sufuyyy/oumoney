'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { callGas } from './api'
import { applyServerResult, backoff, classifyError, EMPTY_DATA, failedItems, mergedView, nextSendable, opToRequest, statusOf, type SyncStatus } from './outbox'
import type { Data, Master, MasterKind, Member, Op, OutboxItem, Rincian, Transaksi } from './types'

interface StoreState {
  hydrated: boolean
  server: Data | null
  lastSync: number | null
  outbox: OutboxItem[]
  /** First load without any cached data. */
  initial: 'loading' | 'ready' | 'error'
  refreshing: boolean
  refreshFailed: boolean
  sessionExpired: boolean
  online: boolean
}

export interface Toast {
  id: number
  message: string
  actionLabel?: string
  onAction?: () => void
}

const START: StoreState = {
  hydrated: false,
  server: null,
  lastSync: null,
  outbox: [],
  initial: 'loading',
  refreshing: false,
  refreshFailed: false,
  sessionExpired: false,
  online: true,
}

export const PENDING_KEY = 'oumoney:v1:pending'
const dataKey = (email: string) => `oumoney:v1:${email}:data`
const outboxKey = (email: string) => `oumoney:v1:${email}:outbox`

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage full or blocked: the app keeps working from memory.
  }
}

function uuid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2)
}

function pickData(d: Partial<Data> | undefined): Data {
  return { kategori: d?.kategori ?? [], sumber: d?.sumber ?? [], transaksi: d?.transaksi ?? [], rincian: d?.rincian ?? [] }
}

function sameEntity(a: Op, b: Op): boolean {
  if (a.kind === 'saveTransaksi' && b.kind === 'saveTransaksi') return a.transaksi.id === b.transaksi.id
  if (a.kind === 'saveKategori' && b.kind === 'saveKategori') return a.item.id === b.item.id
  if (a.kind === 'saveSumber' && b.kind === 'saveSumber') return a.item.id === b.item.id
  return false
}

interface StoreValue {
  user: Member
  members: Member[]
  sheetUrl: string | null
  data: Data
  hydrated: boolean
  hasServerData: boolean
  initial: StoreState['initial']
  refreshing: boolean
  refreshFailed: boolean
  lastSync: number | null
  online: boolean
  outbox: OutboxItem[]
  failed: OutboxItem[]
  statusOf: (id: string) => SyncStatus
  pendingLabel: (id: string) => string
  memberName: (email: string) => string
  newId: () => string
  refresh: () => Promise<void>
  saveTransaksi: (t: Transaksi, rincian: Rincian[]) => void
  deleteTransaksi: (id: string) => void
  restoreTransaksi: (t: Transaksi, rincian: Rincian[]) => void
  saveMaster: (kind: MasterKind, item: Master) => void
  reorder: (kind: MasterKind, ids: string[]) => void
  retry: (opId?: string) => void
  discard: (opId: string) => void
  toast: Toast | null
  showToast: (t: Omit<Toast, 'id'>) => void
  hideToast: () => void
}

const Ctx = createContext<StoreValue | null>(null)

export function useStore(): StoreValue {
  const v = useContext(Ctx)
  if (!v) throw new Error('useStore must be used inside StoreProvider')
  return v
}

export function StoreProvider({ user, members, sheetUrl, children }: { user: Member; members: Member[]; sheetUrl: string | null; children: ReactNode }) {
  const router = useRouter()
  const [st, setSt] = useState<StoreState>(START)
  const ref = useRef<StoreState>(START)
  const flushing = useRef(false)
  const inFlight = useRef<string | null>(null)
  const acked = useRef<{ op: Op; result: unknown; at: number }[]>([])
  const refreshStarted = useRef<number | null>(null)
  const [toast, setToast] = useState<Toast | null>(null)

  const update = useCallback(
    (fn: (s: StoreState) => StoreState) => {
      const next = fn(ref.current)
      ref.current = next
      setSt(next)
      if (next.hydrated) {
        writeJson(dataKey(user.email), { server: next.server, lastSync: next.lastSync })
        writeJson(outboxKey(user.email), next.outbox)
        writeJson(PENDING_KEY, next.outbox.length)
      }
    },
    [user.email],
  )

  const flush = useCallback(async () => {
    if (flushing.current || ref.current.sessionExpired || !ref.current.hydrated) return
    flushing.current = true
    try {
      for (;;) {
        const s = ref.current
        const i = nextSendable(s.outbox, Date.now())
        if (i < 0) break
        const item = s.outbox[i]
        const { action, payload } = opToRequest(item.op)
        inFlight.current = item.opId
        const r = await callGas<unknown>(action, payload)
        inFlight.current = null
        if (r.ok) {
          acked.current.push({ op: item.op, result: r.data, at: Date.now() })
          if (acked.current.length > 50) acked.current.shift()
          update((s) => ({ ...s, server: applyServerResult(s.server ?? EMPTY_DATA, item.op, r.data), outbox: s.outbox.filter((x) => x.opId !== item.opId) }))
          continue
        }
        const cls = classifyError(r.status, r.error.code)
        if (cls === 'session') {
          update((s) => ({ ...s, sessionExpired: true }))
          break
        }
        if (cls === 'permanent') {
          update((s) => ({ ...s, outbox: s.outbox.map((x) => (x.opId === item.opId ? { ...x, status: 'failed', error: r.error.message } : x)) }))
          continue
        }
        update((s) => ({
          ...s,
          outbox: s.outbox.map((x) => (x.opId === item.opId ? { ...x, attempts: x.attempts + 1, nextAt: Date.now() + backoff(x.attempts + 1), error: r.error.message } : x)),
        }))
        break
      }
    } finally {
      flushing.current = false
    }
  }, [update])

  const refresh = useCallback(async () => {
    if (refreshStarted.current !== null || ref.current.sessionExpired) return
    const started = Date.now()
    refreshStarted.current = started
    update((s) => ({ ...s, refreshing: true }))
    const r = await callGas<Data>('getAll', {})
    refreshStarted.current = null
    if (r.ok) {
      // Ops acknowledged while getAll was in flight may be missing from its snapshot.
      const fresh = acked.current.filter((a) => a.at >= started).reduce((d, a) => applyServerResult(d, a.op, a.result), pickData(r.data))
      update((s) => ({ ...s, server: fresh, lastSync: Date.now(), initial: 'ready', refreshing: false, refreshFailed: false }))
      return
    }
    if (r.status === 401) {
      update((s) => ({ ...s, refreshing: false, sessionExpired: true }))
      return
    }
    update((s) => ({ ...s, refreshing: false, refreshFailed: !!s.server, initial: s.server ? 'ready' : 'error' }))
  }, [update])

  // Hydrate from this device, then sync.
  useEffect(() => {
    const cached = readJson<{ server: Data | null; lastSync: number | null }>(dataKey(user.email))
    const outbox = readJson<OutboxItem[]>(outboxKey(user.email)) ?? []
    const server = cached?.server ? pickData(cached.server) : null
    update(() => ({
      ...START,
      hydrated: true,
      server,
      lastSync: cached?.lastSync ?? null,
      outbox: outbox.map((o) => ({ ...o, nextAt: 0 })),
      initial: server ? 'ready' : 'loading',
      online: typeof navigator === 'undefined' ? true : navigator.onLine,
    }))
    void refresh().then(flush)
  }, [user.email, update, refresh, flush])

  useEffect(() => {
    const wake = () => {
      update((s) => ({ ...s, online: navigator.onLine, outbox: s.outbox.map((o) => (o.status === 'pending' ? { ...o, nextAt: 0 } : o)) }))
      void flush()
    }
    const offline = () => update((s) => ({ ...s, online: false }))
    const visible = () => {
      if (document.visibilityState === 'visible') {
        void refresh()
        wake()
      }
    }
    window.addEventListener('online', wake)
    window.addEventListener('offline', offline)
    document.addEventListener('visibilitychange', visible)
    const timer = window.setInterval(() => void flush(), 3000)
    return () => {
      window.removeEventListener('online', wake)
      window.removeEventListener('offline', offline)
      document.removeEventListener('visibilitychange', visible)
      window.clearInterval(timer)
    }
  }, [flush, refresh, update])

  useEffect(() => {
    if (st.sessionExpired) router.replace('/login?sesi=1')
  }, [st.sessionExpired, router])

  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined)
    }
  }, [])

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 6000)
    return () => window.clearTimeout(t)
  }, [toast])

  const enqueue = useCallback(
    (op: Op) => {
      update((s) => ({
        ...s,
        // A new save replaces an earlier failed save of the same thing.
        outbox: [...s.outbox.filter((x) => !(x.status === 'failed' && sameEntity(x.op, op))), { opId: uuid(), op, status: 'pending', attempts: 0, nextAt: 0, createdAt: Date.now() }],
      }))
      void flush()
    },
    [update, flush],
  )

  const deleteTransaksi = useCallback(
    (id: string) => {
      const s = ref.current
      const onServer = !!s.server?.transaksi.some((t) => t.id === id)
      const sending = s.outbox.some((x) => x.opId === inFlight.current && x.op.kind === 'saveTransaksi' && x.op.transaksi.id === id)
      if (!onServer && !sending) {
        // Never left this device: just drop it from the queue.
        update((s) => ({ ...s, outbox: s.outbox.filter((x) => !(x.op.kind === 'saveTransaksi' && x.op.transaksi.id === id)) }))
        return
      }
      enqueue({ kind: 'deleteTransaksi', id })
    },
    [enqueue, update],
  )

  const restoreTransaksi = useCallback(
    (t: Transaksi, rincian: Rincian[]) => {
      const s = ref.current
      const queued = s.outbox.find((x) => x.op.kind === 'deleteTransaksi' && x.op.id === t.id && x.opId !== inFlight.current)
      if (queued) {
        // The delete never left this device: cancel it.
        update((s) => ({ ...s, outbox: s.outbox.filter((x) => x.opId !== queued.opId) }))
        return
      }
      enqueue({ kind: 'saveTransaksi', transaksi: t, rincian, restore: true })
    },
    [enqueue, update],
  )

  const data = useMemo(() => mergedView(st.server, st.outbox), [st.server, st.outbox])

  const value: StoreValue = {
    user,
    members,
    sheetUrl,
    data,
    hydrated: st.hydrated,
    hasServerData: !!st.server,
    initial: st.initial,
    refreshing: st.refreshing,
    refreshFailed: st.refreshFailed,
    lastSync: st.lastSync,
    online: st.online,
    outbox: st.outbox,
    failed: failedItems(st.outbox),
    statusOf: (id) => statusOf(st.outbox, id),
    pendingLabel: (id) => {
      const item = st.outbox.find((x) => x.op.kind === 'saveTransaksi' && x.op.transaksi.id === id)
      if (!st.online) return 'Menunggu sinyal, dikirim otomatis'
      if (item && item.attempts > 0) return 'Belum terkirim, dicoba lagi otomatis'
      return 'Mengirim…'
    },
    memberName: (email) => members.find((m) => m.email === email.toLowerCase())?.nama ?? email.split('@')[0] ?? '',
    newId: uuid,
    refresh,
    saveTransaksi: (transaksi, rincian) => enqueue({ kind: 'saveTransaksi', transaksi, rincian }),
    deleteTransaksi,
    restoreTransaksi,
    saveMaster: (kind, item) => enqueue(kind === 'kategori' ? { kind: 'saveKategori', item } : { kind: 'saveSumber', item }),
    reorder: (kind, ids) => enqueue(kind === 'kategori' ? { kind: 'reorderKategori', ids } : { kind: 'reorderSumber', ids }),
    retry: (opId) => {
      update((s) => ({ ...s, outbox: s.outbox.map((x) => (opId === undefined || x.opId === opId ? { ...x, status: 'pending', attempts: 0, nextAt: 0 } : x)) }))
      void flush()
    },
    discard: (opId) => update((s) => ({ ...s, outbox: s.outbox.filter((x) => x.opId !== opId) })),
    toast,
    showToast: (t) => setToast({ ...t, id: Date.now() }),
    hideToast: () => setToast(null),
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
