# Oumoney: notes for Claude Code

A family finance log for two Google accounts. It's a Next.js 15 App Router PWA. Google Sheets is the database, and Apps Script is the API. The UI copy is in Indonesian, and code and docs are in English.

## Architecture (locked)

- The browser only talks to `/api/gas` (`app/api/gas/route.ts`). The route checks the Auth.js session, then adds `GAS_TOKEN` and the user's email, and POSTs `{action, payload, token, user}` as `text/plain` to `GAS_URL`, with a 15 s timeout.
- Apps Script (`apps-script/Code.gs`): a single `doPost` router answers `{ok, data}` or `{ok:false, error:{code, message, detail}}`. Writes run inside `LockService`. The error codes are `UNAUTHORIZED`, `VALIDATION`, `DUPLICATE`, `NOT_FOUND`, `INTERNAL`.
- The route maps them to HTTP status: 401 means the session is gone, 422 means permanent (`VALIDATION`/`DUPLICATE`/`NOT_FOUND`), and 502/504 mean retry. A token mismatch becomes 500 `CONFIG`.
- Auth: `auth.ts` (Google provider, JWT session, 90 days). The allowlist comes from `ALLOWED_USERS` in `lib/members.ts`. `middleware.ts` redirects pages to `/login`, and the API answers 401.
- Dev only: `DEV_USER_EMAIL` skips sign-in, and `MOCK_GAS=1` uses `lib/mock-gas.ts`. Both are ignored unless `NODE_ENV === 'development'`. Keep the mock in sync with `Code.gs`.

## Data model (sheet = table, row 1 = headers)

- `Kategori` / `Sumber`: `id, nama, ikon, urutan, aktif, dibuat, diubah`. Archive by setting `aktif=false`, and never delete a row.
- `Transaksi`: `id, tipe(keluar|masuk), nominal(int rupiah), kategori_id, sumber_id, keterangan, tanggal(YYYY-MM-DD text, Asia/Jakarta), oleh, diubah_oleh, dibuat, diubah, dihapus`. Deletes are soft. A deleted id only comes back with `restore: true` (undo).
- `Rincian`: `id, transaksi_id, nama, nominal(optional), urutan`. Every save replaces all rincian of that transaksi.

## Business rules

- The manual `nominal` is the source of truth, and rincian are notes. The form fills the nominal from the rincian sum only while the user has not typed a nominal.
- Months are calendar months in Asia/Jakarta (`lib/date.ts`). Never use `new Date()` for day math on `tanggal`.
- Category and source names are unique, case-insensitive, and archived names count too. On a duplicate of an archived name, offer Pulihkan.
- New categories pick their icon in the sheet (`components/master-sheet.tsx`). The icons are the SVGs in `public/icons`.
- Keterangan: the Keluar form shows the field open, and the Masuk form collapses it behind "Tambah keterangan". This difference is deliberate.

## Client data layer (`lib/store.tsx`, `lib/outbox.ts`)

- The cache plus the outbox live in localStorage, keyed per user email. The view is `mergedView(server, outbox)`.
- The outbox sends in order and skips failed items. Backoff is 2 s doubling, capped at 5 min. 401 sets `sessionExpired` and sends the user to `/login?sesi=1`. Permanent errors mark the item `failed`, and it is never dropped automatically.
- After saving or deleting, navigate with `router.back()`. It works offline, and `router.push` to a dynamic route does not.
- Keep the pure logic in `lib/*.ts` and test it in `lib/core.test.ts`.

## UI conventions

- Tokens are in `app/globals.css` (`@theme`). The primary is #2A1B5C with white text, Masuk is lavender #CAADFF, Keluar is pink #FFADC7, and errors use `danger` #B42318 (never pink).
- Base element styles must stay inside `@layer base`, or they override Tailwind utilities.
- Each screen has one primary action. Touch targets are at least 40 px (44 px for buttons). Money shows as `Rp12.500.000`, with `−` and `+` signs on rows.
- Every data screen handles empty, first load (skeleton), refreshing (pill), refresh failed with cache (Alert), and failed without cache (error state with Coba lagi).

## Commands

`npm run dev` · `npm test` · `npm run typecheck` · `npm run build`. Run all three checks before handing off.

## Acceptance checks for changes

- Saving offline adds the row with a pending badge, shows the toast with Batalkan, and sends it automatically when the phone is back online.
- An entry Apps Script rejects shows "Gagal dikirim" and an alert with Kirim ulang and Ubah catatan.
- An email outside `ALLOWED_USERS` lands on "Akun ini belum terdaftar" and shows the email it tried.
- At 320 px, no text overflows its card. The Catat button never covers the last row.
