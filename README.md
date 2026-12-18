# Alen Laundry

Website for Alen Laundry, Jatimulya, Tambun Selatan, Bekasi. The interface is in Bahasa Indonesia.

All five planned features are built:

- **Landing page** (`/`) with live prices and the delivery area.
- **Customer portal**: accounts, saved addresses, ordering with a GPS-checked delivery zone map and live price, "Pesanan saya".
- **Internal portal** (`/internal`): employees weigh and process laundry, drivers pick up and deliver, the admin edits prices and manages staff.
- **Walk-in orders** recorded from paper notas, with OCR to help.
- **Admin dashboard and expenses.**

See `docs/decisions.md` for decisions and the roadmap, and `PROGRESS.md` for the build log.

Documentation:
- `docs/FSD.md`: Functional Specification Document (English): roles, every function, business rules, data model, non-functional requirements.
- `docs/Panduan-Pengguna.md`: user manual (Bahasa Indonesia) for customers, drivers, employees and the admin.

## Run it locally

You need Node 24, pnpm and MongoDB Community running on `127.0.0.1:27017`.

```bash
pnpm install
cp .env.example .env     # then set ADMIN_PHONE and ADMIN_PASSWORD
pnpm seed                # default prices and the first admin account
pnpm dev                 # http://localhost:3000
```

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Dev server |
| `pnpm build` / `pnpm start` | Production build and server |
| `pnpm test` | Vitest. Uses the `alen_laundry_test` database and empties it before each test |
| `pnpm typecheck` | Generates route types, then runs `tsc` |
| `pnpm lint` | ESLint |
| `pnpm seed` | Stores default prices and creates the first admin if none exists. Safe to re-run |

## Secret and PII scans

gitleaks (secrets and PII in files) and semgrep (PII in code) run in CI on every push and pull request (`.github/workflows/scan.yml`). They are in **report mode**: findings are printed, but nothing fails. The rules are in `.gitleaks.toml` and `semgrep/pii.yml`. Reports hide the matched value.

- **Allowed fake data in tests and seeds:** emails on `example.com`, and phone numbers that start with `0800000` (or `628000000`). Real-looking numbers are reported.
- **Locally (optional):** install [lefthook](https://github.com/evilmartians/lefthook) and gitleaks (v8.30.1), then run `lefthook install` once. Semgrep does not run on native Windows, so only CI runs it there. A missing scanner is skipped.
- **Test the semgrep rules:** `semgrep --test semgrep/`.
- **Switch to blocking mode:** in `lefthook.yml` and `scan.yml`, remove `--exit-code 0` from gitleaks and add `--error` to `semgrep scan`.

## Good to know

- **Before going public**, fill in `whatsapp` and `hours` in `src/lib/business.ts` (the landing page hides them until they are set) and set `SITE_URL` in `.env`.
- **GPS needs https.** Browsers only share location on `https://` or `localhost`, so the deployed site must use https.
- **Map tiles** come from the public OpenStreetMap server. If traffic grows, switch to a tile provider (for example MapTiler) in `src/components/zone-map.tsx`.
- **Prices** live in the `settings` collection (`_id: "prices"`). The admin edits them at `/internal/harga`.
- **Walk-in orders**: employees record paper notas at `/internal/nota-offline`. The photo is read in the browser by Tesseract.js and never uploaded. The very first scan on a device downloads the OCR files (a few MB) from a CDN, so it needs internet; later scans use the browser cache. Entering by hand needs no internet.
- **Dashboard and expenses** (admin only): `/internal/dasbor` shows orders, money received, money still owed, expenses and cash profit for any period, with charts; `/internal/pengeluaran` is where expenses such as perfume and plastic are logged. Days are counted in Jakarta time.
- **Staff accounts**: the first admin comes from `pnpm seed`. The admin adds employees and drivers at `/internal/staf` and tells them their first password.
- **Next.js 16**: route guards live in `src/proxy.ts` (formerly middleware). Read `node_modules/next/dist/docs/` before changing framework-level code.
