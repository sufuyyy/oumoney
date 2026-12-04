# Oumoney

A family finance log for two people. You record money going out and coming in, by category, from either phone, and see each calendar month at a glance. It's a Next.js PWA on Vercel, and the data lives in a Google Sheet behind Apps Script.

```
Phone (PWA) ──> Vercel: /api/gas (checks the session, adds the secret token, 15 s timeout)
                  └──> Apps Script web app (doPost router, LockService on writes)
                         └──> Google Sheet: Kategori, Sumber, Transaksi, Rincian
```

## Setup

You only do this once. It takes about 20 minutes.

### 1. Google Sheet and Apps Script

1. Create an empty Google Sheet, then open Extensions > Apps Script.
2. Replace `Code.gs` with `apps-script/Code.gs`. Under Project Settings, turn on "Show appsscript.json manifest" and paste in `apps-script/appsscript.json`.
3. Pick `setup` in the function menu and click Run. Authorize when Google asks. The Execution log prints `API_TOKEN: ...`, so copy that token. `setup` also creates the four sheets and the starting categories and sources.
4. Go to Deploy > New deployment > Web app. Set Execute as to "Me" and Who has access to "Anyone". Copy the web app URL.
5. When you change the script later, go to Deploy > Manage deployments > Edit and choose Version: New version. The URL stays the same that way.

### 2. Google sign-in

1. In Google Cloud Console, create a project. Under APIs & Services > OAuth consent screen, choose External, keep it in Testing, and add both family emails as test users.
2. Go to Credentials > Create credentials > OAuth client ID > Web application. Add these authorized redirect URIs:
   - `https://YOUR-DOMAIN.vercel.app/api/auth/callback/google`
   - `http://localhost:3000/api/auth/callback/google`
3. Copy the client ID and the client secret.

### 3. Vercel

Import the repo into Vercel and set these environment variables (see `.env.example`):

| Variable | Value |
| --- | --- |
| `AUTH_SECRET` | output of `npx auth secret` |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | from step 2 |
| `ALLOWED_USERS` | `you@gmail.com:Dev,partner@gmail.com:Name` |
| `GAS_URL`, `GAS_TOKEN` | from step 1 |
| `SHEET_URL` | the Sheet link, optional (shown in Pengaturan) |

Deploy. Then open the site on each phone and choose Add to Home Screen.

## Local development

```bash
npm install
cp .env.example .env.local   # set AUTH_SECRET, plus DEV_USER_EMAIL and MOCK_GAS=1
npm run dev
```

With `DEV_USER_EMAIL` and `MOCK_GAS=1`, `next dev` skips Google sign-in and uses an in-memory backend that has sample data. Production builds ignore both. To see the other states, set a `mock_mode` cookie: `empty`, `slow`, `down`, or `sample`.

```bash
npm test          # unit tests for money, dates, totals and the send queue
npm run typecheck
npm run build
```

## How saving works

- Every save goes into a queue on the phone and shows up in the list right away. A pending entry shows "Mengirim…", or "Menunggu sinyal" when the phone is offline.
- The queue retries on its own (2 s, 4 s, 8 s, and so on, up to 5 minutes) whenever there's no signal or Google is slow.
- If Apps Script rejects an entry (for example, its category was removed), it's marked "Gagal dikirim" and waits for you: Kirim ulang, or Ubah catatan. Nothing in the queue is ever dropped silently.
- IDs are created on the phone, so sending the same entry twice updates the same row. It never makes a duplicate.

## Known limits

- `getAll` loads the whole sheet. That's fine for years of entries from one family. If it ever gets slow, filter by month.
- When both of you edit the same entry, the last save wins.
- Categories are reordered with Naikkan and Turunkan, not drag and drop.
