# Decisions

Lasting decisions and contracts. Newest feature entries go at the bottom.

## Project-wide (confirmed by owner, 2026-10-07)
- Laundry location: lat -6.2753613, lng 107.026048 (Google Maps place pin).
- Delivery distance is straight-line (haversine) from the laundry, not road distance, so it matches the zone circles drawn on the map.
- Delivery fee: ≤ 5 km free; > 5 km up to 10 km = starter fee + per-km fee × ceil(km beyond 5), charged once per order (covers pickup and delivery); > 10 km refused. Starter (default Rp10.000) and per-km (default Rp3.000) are admin-configurable.
- Order flow: driver picks up → employee weighs and confirms final weight/price → processing → ready → driver delivers → done. The customer's weight at checkout is an estimate.
- Payment: no gateway. Staff record payment (cash/transfer/QRIS) by marking the order paid.
- Customer login: WhatsApp number + password. No OTP, no OAuth.
- OCR for paper receipts: Tesseract.js (free, in browser). The employee always verifies the fields before saving.
- Roles: customer, employee, driver, admin. Admin can do everything employees and drivers can.

## Roadmap (epic split into sequential features)
1. DONE `customer-ordering`: app scaffold, auth (customers and staff share one users collection), price settings with defaults, saved addresses, order creation with GPS + zone map + fee, "Pesanan saya".
2. DONE `staff-workflow`: internal portal, employee backlog and status updates, driver pickup/delivery, admin manages staff and prices, payment marking.
3. DONE `landing-page`: public landing page.
4. DONE `offline-receipts-ocr`: employee records offline orders from paper receipts with Tesseract.js assist.
5. DONE `admin-dashboard-expenses`: expense log and analytics dashboard.

## Customer ordering (`customer-ordering`) — 2026-10-07
- Data (database `MONGODB_DB`): `users` (phone unique, scrypt hash, role, embedded `addresses` max 10), `sessions` (sha256 of cookie token, TTL on `expiresAt`), `settings` (`_id: "prices"`), `orders`, `counters`. Indexes are created idempotently on first `getDb()` (`src/server/db.ts`). `orders.source`, optional `customer.userId` and optional `location` already allow offline receipts.
- Orders: `src/server/orders.ts`. Status enum and Indonesian labels in `src/lib/status.ts` (`menunggu_jemput → antre → diproses → siap_antar → diantar → selesai`, plus `dibatalkan`). Next features move `status` forward and append to `statusHistory`; a customer may cancel only from `menunggu_jemput`, enforced inside the update filter.
- Pricing: server re-reads `settings` and recomputes with the pure `quote()` in `src/lib/pricing.ts`; client-sent prices are ignored. Distance is rounded to whole metres on both sides first. `finalWeightKg` is null until staff weigh; staff weighing must recompute `subtotal`/`total` (delivery fee stays as quoted).
- Auth: `src/server/auth.ts` (services take a `Db`), `src/server/session.ts` (`requireCustomer`, `requireStaff`, cookie `alen_session`). `src/proxy.ts` only bounces requests with no cookie; pages always check the session. Customers see other customers' orders as 404.
- Order codes `AL-YYMMDD-NNN`: Jakarta calendar day, per-day counter in `counters`.
- Tests run against the real local MongoDB (`alen_laundry_test`, emptied per test, files run serially). `pnpm seed` creates default prices and the first admin from `ADMIN_PHONE`/`ADMIN_PASSWORD`.
- Gotchas: never export class strings from a `"use client"` file for server components (they arrive as client references; shared strings are in `src/components/styles.ts`). Leaflet needs `setView` before `fitBounds`. Geolocation needs https or localhost. The React Compiler is on, so skip manual `useMemo`/`useCallback` unless needed.
- Not built yet in this feature: see the staff workflow entry below.

## Staff workflow (`staff-workflow`) — 2026-10-07
- Rules live in `src/lib/workflow.ts` (`MOVES`, `movesFor`, `canWeigh`, `sectionsFor`); the admin may do every move. Flow: driver `menunggu_jemput → antre` (pickup), employee weighs then `antre → diproses → siap_antar`, driver `siap_antar → diantar → selesai`. Moves are one step forward only. Staff cannot cancel orders (customers can, from `menunggu_jemput`).
- Services: `src/server/staff-orders.ts` (`advanceOrder`, `weighOrder`, `markPaid`, staff lists), `src/server/staff.ts` (accounts), `updatePrices` in `src/server/settings.ts`. Each takes the acting `SessionUser` and re-checks the role; actions in `src/app/actions/` only call `requireStaff` and a service. Page gating is the pure `internalRedirect()` in `src/lib/roles.ts`.
- Concurrency: every status update filters on the expected current status (and, for starting work, on `finalWeightKg != null`), so two simultaneous taps cannot both win.
- Weighing: 2 to 100 kg with up to 2 decimals (see "Weight input" below); the 2 kg order minimum also applies to billed weight. It recomputes `subtotal` and `total` from the order's own `pricePerKg` snapshot; the delivery fee is unchanged. Work cannot start (`antre → diproses`) until weighed; re-weighing is allowed in `antre` and `diproses`.
- Payment: `paid`, `paidAt`, `paidBy` are set once by any staff member (not for cancelled orders); the customer's nota then shows "Lunas".
- Accounts: `users.active` (missing means active). Deactivating deletes the person's sessions and `getUserByToken` also refuses inactive users. "Akun ini dinonaktifkan" is shown only after a correct password. Admins cannot deactivate themselves. There is no staff or customer password reset yet.
- Prices: whole rupiah, 1.000 to 1.000.000 (per-km fee 0 to 1.000.000); changes affect new orders only. `/internal/harga` accepts "Rp 6.000", "6.000" or "6000".
- Gotchas: tests use `createTestUser` (it normalizes phones, and users get no `active` field on purpose). Vitest timeouts are 20 s because scrypt is slow on a busy machine. After resizing the browser pane, reload before taking a screenshot or the capture is a zoomed crop.
- Not built yet: staff cancelling orders, password reset, notifications, offline receipts and OCR, expenses and dashboard.

## Landing page (`landing-page`) — 2026-10-07
- `/` is a server component reading `getPrices()`, so the nota hero, the fee rule, the worked example and the FAQ all follow the admin's prices. Pure helpers (`priceRows`, `feeRule`, `headerLinkFor`, `jsonLd`) are in `src/lib/landing.ts`; business facts are in `src/lib/business.ts`.
- Owner to fill in: `BUSINESS.whatsapp` and `BUSINESS.hours` in `src/lib/business.ts`. Both are `null` on purpose and the page hides them until set; never put a placeholder number there, because the page would publish it.
- `SITE_URL` (optional env, default `http://localhost:3000`) feeds `metadataBase`, the sitemap and robots. Set it when deploying. `robots` blocks `/internal`, `/pesan`, `/pesanan`, `/profil`, `/masuk`, `/daftar`.
- The zone map moved to `src/components/zone-map.tsx` and is shared by the order form and the landing page (client only, loaded with `ssr: false`).
- Motion: only the nota print-in (`.nota-print` in `globals.css`), defined inside `prefers-reduced-motion: no-preference`. Tailwind 4 `rotate-*` uses the CSS `rotate` property, so keyframes must not also rotate via `transform`.
- No turnaround time or opening hours are promised anywhere; the owner has not stated them.

## Offline receipts and OCR (`offline-receipts-ocr`) — 2026-10-07
- Page `/internal/nota-offline` (employee and admin). Flow: photo or "Isi manual" → OCR → verification form → `createOfflineOrder` (`src/server/offline-orders.ts`) → redirect to the staff order page. Nothing is saved until the employee confirms; no photo is ever stored or uploaded.
- OCR runs in the browser: `src/lib/ocr-client.ts` (`prepareImage` downsizes to 1600 px and boosts contrast; `readText` loads `tesseract.js` 7 with a dynamic import, languages `ind`+`eng`, and terminates the worker after use). Tesseract fetches its worker, core and language data from the library's default CDN on the first scan, then the browser caches them, so the first scan needs internet. To self-host, pass `workerPath`, `corePath` and `langPath` to `createWorker` in `readText`.
- Parser `src/lib/receipt.ts` is pure and tolerant: every field is `found`, `guess` or `missing`, letters standing in for digits are repaired (and flagged `guess`), implausible values (weight outside 0,1 to 100 kg, amounts under Rp1.000 or over Rp9.999.999) are never `found`, and the shop header is ignored when picking the service. It has only been tuned on made-up text; real handwritten notas need samples from the owner.
- Offline order shape: `source: "offline"`, status `antre`, already weighed (`finalWeightKg` = `estimatedWeightKg`), price from the current settings, `deliveryFee: 0`, `distanceM: 0`, no `location`, address "Di toko". The paper total is stored as `paperTotal` for audit only and never changes the price. `notaRef` is unique (partial unique index on string values) so a paper nota is recorded once. `notaDate` dates the order (Jakarta midday; today keeps the real time; no future dates, at most 365 days back) and so its code's day.
- A phone that matches a registered `customer` links the order (`customer.userId`); staff accounts never link. `customer.phone` may be `""` for walk-ins, so staff and customer pages check `source` and phone before showing contact or distance details.
- Gotchas: after editing shared `src/lib` modules, restart the dev server (a stale module cache once reported `canRecordOffline is not a function`). `parseRupiah` now lives in `src/lib/format.ts`. `pnpm-workspace.yaml` sets `esbuild` and `tesseract.js` install scripts to `false`.
- Known open issue: a full `pnpm test` has silently reported fewer tests than expected a few times (a whole file missing, exit code 1 once). See `PROGRESS.md`.

## Admin dashboard and expenses (`admin-dashboard-expenses`) — 2026-10-07
- Admin only, in services and pages: `/internal/dasbor` (dashboard) and `/internal/pengeluaran` (expense log), both in the admin nav.
- Expenses: collection `expenses` `{ date (Jakarta yyyy-mm-dd), category, note, amount, recordedBy, createdAt, updatedAt?, voidedAt?, voidedBy? }`, index `{ date: -1 }`. Services in `src/server/expenses.ts`. Categories are fixed in `src/lib/expenses.ts` (`deterjen`, `plastik`, `utilitas`, `bensin`, `gaji`, `perawatan`, `lainnya`) with Indonesian labels. Amount is whole rupiah 1 to 100.000.000; no future dates. Voiding keeps the row and removes it from lists and totals; a voided expense can't be edited.
- Money definitions (shown on the dashboard): **Omzet** = total of non-cancelled orders created in the period; **Terbayar** = total of non-cancelled orders whose `paidAt` is in the period; **Belum dibayar** = non-cancelled orders created in the period that are unpaid now; **Laba kas** = Terbayar minus Pengeluaran (cash basis). Cancelled orders are counted only as "dibatalkan". A paid-then-cancelled order is not money received.
- Everything is by Jakarta calendar day. `src/lib/period.ts` has the day maths (`resolvePeriod`, `previousPeriod`, `resolveMonth`, `jakartaDay`, `dayStart`, `periodEnd`); Mongo `$group` uses `timezone: "Asia/Jakarta"`. Custom ranges are at most 92 days. Bad query input falls back to the last 7 days with a message. The previous period is the same length and ends the day before.
- Statistics: `src/server/stats.ts` `getDashboard` runs a `$facet` on orders created in the period plus one query each for payments and expenses, for the period and the previous one. Per-day rows are zero-filled and always add up to the totals.
- Charts are plain SVG, no library (`src/components/charts/`, pure maths in `src/lib/chart.ts`). Colour follows the thing shown on every chart: blue `#2a78d6` is orders and money received, orange `#eb6834` is money spent only (both validated with the dataviz validator on the white card surface); single-series breakdowns are one-colour bars. Every chart has hover, touch and keyboard (arrow keys) tooltips, a screen-reader line, and a "Lihat sebagai tabel" table. The change lines on tiles use an arrow and a word, never colour alone; for spending, up is shown as bad.
- Gotchas: Next's dev server hydrates the client charts a few seconds late on the first compile, so wait before judging them. Expense list order ties are broken by `_id`. `pnpm seed` does not create expenses.
- Not built: employee access to expenses, editable categories, exports, tax or accounting reports.

## Weight input (`weight-input`) — 2026-10-07
- Every weight (customer estimate, staff scale reading, walk-in nota) is a number with **at most 2 decimals** (10 g): customer 2 to 50 kg (`weightSchema`), staff and walk-in 2 to 100 kg (`finalWeightSchema`). The old 0,5 and 0,1 step rules are gone. One shared check, `hasAllowedDecimals` and `DECIMALS_MESSAGE` in `src/lib/pricing.ts`. Prices stay `Math.round(weight × price)`.
- The plus and minus buttons on the order form still move by `WEIGHT_STEP_KG` (0,5 kg), rounded to 10 g so floating-point leftovers never show.
- Indonesian comma everywhere: all three weight boxes use `WeightInput` (`src/components/weight-input.tsx`), which shows the placeholder "Contoh: 2,5" when empty and turns a typed "." into "," (`cleanWeightText` in `src/lib/format.ts`). Parsing and stepping are pure in `src/lib/weight.ts`. Use `WeightInput` for any new weight field.
- The staff weigh box is prefilled with the customer's estimate, so the staff rule has to accept whatever the customer rule accepts.

## In-page camera for notas (`camera-capture`) — 2026-10-07
- "Foto nota" on `/internal/nota-offline` opens `CameraCapture` (`src/app/internal/nota-offline/camera-capture.tsx`): a full-screen `role="dialog"` with a live `getUserMedia` view, a frame guide, "Ambil foto"/"Batal", then a still with "Pakai foto ini"/"Foto ulang". The shot is a JPEG blob of the full video frame that goes into the same `prepareImage` → OCR path as a gallery file; nothing is uploaded. "Pilih dari galeri" is the second button.
- Constraints and error wording are pure in `src/lib/camera.ts` (`CAMERA_CONSTRAINTS` uses `ideal` only, so phones that cannot meet 1920×1080 or have no back camera still open; `cameraProblem` + `cameraMessage`). A failed start returns to the start screen with the message; gallery and manual stay available.
- The stream lives in an effect keyed on the current shot, and its cleanup stops every track, so the camera light goes off on shot, cancel, error and unmount. The view is full screen on purpose: inline, the shutter fell below the fold on a 375×812 phone.
- Camera access needs a secure context: https (the VS Code tunnel, a real deployment) or localhost. A plain `http://192.168.x.x` address always lands on the "insecure" message.
- Testing without a camera: the Browser pane blocks capture, so replace `navigator.mediaDevices.getUserMedia` in the page with a `canvas.captureStream()` stub to exercise the flow.

