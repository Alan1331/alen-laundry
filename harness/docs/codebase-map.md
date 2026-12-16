# Codebase map

Scan date: 2026-12-16. The scan read code only. It did not run the app or the tests.
Items marked "unverified" are not confirmed.

## Stack
- Language: TypeScript.
- Framework: Next.js 16.4.0 (App Router). React 19.2.8. Tailwind 4. The React Compiler is on.
- Package manager: pnpm 11.13.0.
- Database driver: mongodb ^7.7.0. Validation: zod ^4.6.5.
- Map: leaflet ^1.9.4. OCR: tesseract.js ^7.0.0 (runs in the browser).
- Dev tools: vitest ^5.0.3, tsx, eslint 9.
- Scripts: `dev`, `build`, `start`, `lint`, `typecheck`, `test`, `seed`.
- All user text is in Bahasa Indonesia.
- AGENTS.md says this Next.js version has breaking changes. Read `node_modules/next/dist/docs/` before you write code.

## Modules
- `src/lib/`: pure helpers. Examples: `pricing.ts` (`quote`), `geo.ts`, `phone.ts` (`normalizePhone`), `order.ts`, `status.ts`, `workflow.ts` (`MOVES`, `mayDo`, `canWeigh`, `canRecordOffline`), `roles.ts` (`isStaff`, `safeNextPath`), `receipt.ts` (OCR parser), `camera.ts`, `period.ts`, `chart.ts`, `expenses.ts`, `business.ts`.
- `src/server/`: services. Each takes a `Db` and the acting user.
  - `db.ts`: Mongo client and indexes.
  - `auth.ts`, `password.ts`, `session.ts`: login, scrypt, cookie, `requireCustomer`, `requireStaff`.
  - `orders.ts`, `staff-orders.ts`, `offline-orders.ts`: order life cycle.
  - `addresses.ts`, `settings.ts`, `staff.ts`, `expenses.ts`, `stats.ts`.
- `src/app/actions/`: thin `"use server"` actions.
- `src/components/`: UI, SVG charts, Leaflet zone map, landing sections.

## Entry points
- Public pages: `/`, `/masuk`, `/daftar`, `robots.ts`, `sitemap.ts`.
- Customer pages: `/pesan`, `/pesanan`, `/pesanan/[code]`, `/profil`.
- Staff pages: `/internal`, `/internal/pesanan`, `/internal/pesanan/[code]` (any staff role).
- `/internal/nota-offline`: employee and admin.
- Admin only: `/internal/dasbor`, `/internal/harga`, `/internal/pengeluaran`, `/internal/staf`.
- Server actions: `auth.ts`, `orders.ts`, `cancel-order.ts`, `addresses.ts`, `staff.ts`, `offline.ts`, `prices.ts`, `expenses.ts`, `staff-accounts.ts`.
- Route handlers: none found.
- Proxy: `src/proxy.ts`. It checks that the `alen_session` cookie exists. It does not validate the session.
- Script: `scripts/seed.ts` writes default prices and the first admin (`ADMIN_PHONE`, `ADMIN_PASSWORD`).
- `next.config.ts`: in the dev server only, it trusts `*.devtunnels.ms` and localhost.

## Data model
MongoDB, standalone. No multi-document transactions. Indexes are in `src/server/db.ts`.
- `users`: `name`, `phone` (unique, `628...`), `passwordHash`, `role`, `addresses[]` (max 10), `active?`, `createdAt`.
- `sessions`: `tokenHash` (unique), `userId`, `expiresAt` (TTL, 30 days).
- `orders`: `code` (`AL-YYMMDD-NNN`, unique), `source` (online or offline), `customer{userId?, name, phone}`, `service`, weights, prices, `total`, `distanceM`, `location{lat, lng, accuracyM}?`, `address`, `status`, `statusHistory[]`, `notaRef?`, `paid`, `weighedBy`, `paidBy`, timestamps.
- `settings`: one document, `_id: "prices"`.
- `counters`: `_id: "order-<yymmdd>"`, `seq`.
- `expenses`: `date`, `category`, `note`, `amount`, `recordedBy`, `voidedAt?`, `voidedBy?`.
- Relations use ObjectId references. `orders.customer.userId` points to `users`. `by`, `weighedBy`, `paidBy`, `recordedBy` hold user id strings.

## Auth and roles
- Login: phone number and password. No OTP. No OAuth.
- Password: 8 to 100 characters. scrypt with a 16-byte salt. `timingSafeEqual`. A dummy hash equalizes timing for unknown phones.
- Session: random 32-byte token, stored as a sha256 hash. Cookie `alen_session` (httpOnly, sameSite=lax, secure in production, 30 days).
- Roles: `customer`, `employee`, `driver`, `admin`. Admin passes all staff checks.
- Where checks happen: pages and actions call `requireCustomer` or `requireStaff(path, roles)`. Services check the role again.
- Customer queries filter on `customer.userId`.
- Deactivating a staff account deletes its sessions.

## External systems
- MongoDB at `127.0.0.1:27017` (`MONGODB_URI`, `MONGODB_DB`).
- Tesseract.js loads its worker and language data (`ind`, `eng`) from the default CDN on first use. Photos stay in the browser.
- OpenStreetMap tiles through Leaflet.
- Browser APIs: geolocation and `getUserMedia`.
- VS Code dev tunnel (dev only).
- There is no payment gateway, WhatsApp API, email, SMS, or object storage.
- Environment names: `MONGODB_URI`, `MONGODB_DB`, `ADMIN_PHONE`, `ADMIN_PASSWORD`, `SITE_URL`, `PORT`. The scan did not read `.env` or `.env.example`.

## Tests
- Framework: vitest. Command: `pnpm test` (`vitest run`).
- Config: `vitest.config.mts`. Node environment. Files run one by one. Test database `alen_laundry_test` on the real local MongoDB.
- 17 test files in `src/**/*.test.ts`. About 193 test cases (unverified).
- Covered: addresses, auth, db, expenses, offline orders, orders, settings, staff orders, staff, stats, camera, chart, domain, period, receipt, landing, SEO.
- Not covered: components, e2e, server actions, proxy, session cookie code.
- Coverage: not measured.
- PROGRESS.md notes that a full run sometimes reports fewer tests than expected (unverified cause).

## Conventions
- Pure code in `src/lib`. Services in `src/server`. Thin actions in `src/app/actions`. Route groups `(auth)` and `(pelanggan)`. Staff pages in `internal/`.
- Route and status names are Indonesian (`menunggu_jemput`, `antre`, `diproses`). Identifiers are English.
- Services return `{ok, error, message, field?}`. They do not throw for expected errors.
- zod validates input on the server. The server computes prices again.
- Status updates put the expected current status in the update filter.
- Logging: only `console.error` in `src/app/error.tsx` and `offline-flow.tsx`. No server logs.
- Redirect targets pass through `safeNextPath`.
- Docs: `docs/decisions.md`, `docs/FSD.md`, `docs/Panduan-Pengguna.md`, `PROGRESS.md`.

## Risks
Findings come from reading code. Nobody exploited them.
1. No rate limit or lockout on login and registration. Registration is open. No CAPTCHA.
2. No password reset or password change.
3. CSRF depends on the Next.js Server Action origin check and `sameSite=lax`. No explicit token.
4. The proxy checks only that a cookie exists. Real checks are in pages, actions, and services.
5. Any staff role, including drivers, can view all orders and mark any order paid. Staff see the full phone, address, and GPS.
6. Mass assignment: low risk. Role schema for staff creation is unverified.
7. No server-side file upload. Nota photos stay in the browser.
8. `.env` is in `.gitignore`. No hardcoded secret was seen.
9. PII: customer name, phone, saved addresses, order GPS. Phone is stored in plain text. No customer deletion or retention job exists.
10. No audit log for auth failures, price changes, or expense edits.
11. No security headers (CSP, HSTS) in `next.config.ts` (unverified for the host).
12. The cookie `secure` flag depends on `NODE_ENV=production`.
13. The Mongo URI has no authentication (unverified for production).
14. Third-party requests from the browser: OCR CDN and OpenStreetMap tiles.
15. The full test run is sometimes unreliable (see Tests).

### Privacy
- Applicable law: UU PDP (Indonesia).
- Default retention period: 2 years.
- Open: no code enforces this retention period yet.
