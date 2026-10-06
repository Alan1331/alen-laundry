# Progress

Loop log. One section per feature; newest feature at the bottom. Lasting decisions go to `docs/decisions.md`, not here.

## customer-ordering — DONE (2026-10-07)
Branch `feature/customer-ordering` (squash-merged into `dev`). Lasting decisions: `docs/decisions.md`. Roadmap: same file.

Approach: Next.js App Router + official MongoDB driver + zod; services in `src/server/` tested against a throwaway test DB with Vitest; pure domain helpers in `src/lib/`. Mobile-first, Bahasa Indonesia, "kamu" tone, carbon-copy nota as the one signature visual.

Assumptions: owner delegated assumptions to the loop; Q1–Q7 in SPEC.md accepted as written.

Tasks (mirrors SPEC §9):
- [x] T1 Scaffold + Mongo client + tokens
- [x] T2 Domain helpers
- [x] T3 Auth
- [x] T4 Profile addresses
- [x] T5 Order form + map
- [x] T6 Orders list/detail/cancel
- [x] T7 Verify

Next after this feature: `staff-workflow` (see roadmap).

### Log
- T1 done: Next 16.4.0 + Tailwind 4 + Vitest 5 + MongoDB driver 7 scaffolded; `pnpm test|typecheck|lint|build` all green; Mongo ping test passes against `alen_laundry_test`. Next 16 notes: `proxy.ts` replaces middleware, `cookies()` is async, `LayoutProps` needs `next typegen` (wired into `pnpm typecheck`).
- T2 done: geo/pricing/phone/status/format helpers in `src/lib`; 12 tests green (AC-1 phone, AC-3/4/5/8/9 pricing).
- T3 done: users/sessions (scrypt, hashed session tokens), proxy.ts guard, /daftar /masuk /internal, seed script. 25 tests green. Browser-verified: register, login error, admin login with next, customer bounced from /internal, logout.
- T4 done: saved addresses (max 10, ownership + customer role enforced in the query), /profil add/delete UI. 31 tests green. Gotcha fixed: class-name constants must not be exported from a "use client" module (server components get a reference, not the string) → src/components/styles.ts.
- T5+T6 done: `createOrder` (server recomputes price from DB settings; GPS required, ≤300 m accuracy, ≤10 km), order form with live quote + Leaflet zone map, `AL-YYMMDD-NNN` codes (Jakarta day), list/detail "nota"/timeline, cancel while `menunggu_jemput`. 54 tests green, typecheck/lint/build green. Browser-verified at 375 px: denied GPS, free / 7,2 km / 11 km / 500 m-accuracy fixes, order placed (Rp40.000 = 21.000 + 19.000), cancel, 404 for unknown code. Bugs found by browser testing and fixed: Leaflet `fitBounds` before `setView`; stepper lost taps (stale state).
- T7 done: lint, typecheck, 54 tests, production build green; traceability script reports no gaps (AC-12 map checked by hand at 375 px); dev DB test data removed. Result: 18/18 acceptance criteria met.


## staff-workflow — DONE (2026-10-07)
Branch `feature/staff-workflow` (squash-merged into `dev`). Lasting decisions: `docs/decisions.md`.
- T1 order state machine, weighing and payment services (`src/server/staff-orders.ts`, rules in `src/lib/workflow.ts`).
- T2/T3 `/internal`: role task lists, order detail with two-tap actions, all-orders list with status filter.
- T4 `/internal/harga` (admin): five prices, validated, new orders only.
- T5 `/internal/staf` (admin): create staff, deactivate and reactivate; `users.active` also ends open sessions.
- T6 verify: 91 tests, typecheck, lint and production build green; traceability reports no gaps (AC-12 checked by eye at 390 px). Browser-verified flows: driver pickup, employee weigh/start/ready, driver deliver, mark paid (the customer then sees Selesai, Lunas, 3,5 kg, Rp43.500); employee and customer bounced from admin pages; invalid and valid price edits; staff create, duplicate phone, deactivate, blocked sign-in. The dev DB was cleaned afterwards and prices reset to the defaults.
- OPEN ISSUE (unexplained, intermittent; updated during offline-receipts-ocr): a full `pnpm test` has silently reported fewer tests than expected on 4 occasions in roughly 100 runs. Examples: "92 passed (102)", "7 passed (8)" files, and "85 passed (102)" with 9 of 10 files. No failure message is shown, so a test file did not run or report. The missing file was not always the same: `staff.test.ts` (10 tests) twice, and a 17-test file once (`auth.test.ts` or `staff-orders.test.ts`). In one captured case the exit code was 1 although no test was reported as failed, which points to an unhandled error that kills a test worker, not to a timeout. Each case came right after I had changed files in the repo. I could not reproduce it in about 40 later runs (cold cache, a build running alongside, touching every file, touching config files), and the 20 s timeouts did not prevent it, so the earlier "CPU contention" guess is not supported. How to catch it: compare the count against the expected total (now 148 tests in 12 files) and the exit code; if short, rerun with `pnpm test --reporter=verbose > file` and keep the whole output. A useful next step would be to run `vitest` with `--pool=threads` or `--no-file-parallelism` variants for a day to see if either removes it.

## landing-page — DONE (2026-10-07)
Branch `feature/landing-page` (squash-merged into `dev`). Lasting decisions: `docs/decisions.md`.
- T1 `src/lib/business.ts` (facts, maps and WhatsApp links) and `src/lib/landing.ts` (price rows, fee rule with a worked example, header link, JSON-LD).
- T2 `/`: header, hero with the pink nota showing live prices (prints in once, off under reduced motion), how it works, FAQ, closing call to action.
- T3 delivery-area section with the shared zone map and the same facts as text; metadata, Open Graph, JSON-LD, `robots.txt`, `sitemap.xml`; `SITE_URL` env.
- T4 verify: 102 tests, typecheck, lint, production build green; traceability reports no gaps. Browser-verified: 360 px has no horizontal scroll; changing prices in the database changed the nota, the fee rule, the example (Rp22.500) and the FAQ; robots, sitemap, JSON-LD, title and `lang="id"` correct; reduced-motion rule exists only inside `no-preference`. Desktop (1280 px) shows two columns.
- Found by browser testing and fixed: the nota heading wrapped at 360 px (stamp too wide), the fee row label wrapped.
- Left for the owner: WhatsApp number and opening hours in `src/lib/business.ts` (hidden until set), `SITE_URL` when deploying, and any logo or photos.
- Dev DB: prices were changed for the live-price check and restored to the defaults with `pnpm seed`.

## offline-receipts-ocr — DONE (2026-10-07)
Branch `feature/offline-receipts-ocr` (squash-merged into `dev`). Lasting decisions: `docs/decisions.md`.
- T1 `src/lib/receipt.ts`: pure parser for name, phone, service, weight, total and date, each with `found` / `guess` / `missing`; repairs OCR letter-for-digit mistakes; ignores the shop header; 15 tests.
- T2 `createOfflineOrder` (`src/server/offline-orders.ts`): walk-in orders start weighed in `antre`, priced from the current settings, with a nota number guard (partial unique index), nota date support and linking to a registered customer by phone; 31 tests.
- T3 `/internal/nota-offline`: photo or manual entry, in-browser Tesseract OCR with progress and cancel, verification form with "Perlu dicek" / "Tidak terbaca" markers, live price preview and a warning when the paper total differs; "Nota offline" nav item; staff and customer pages now handle orders with no location or phone.
- T4 verify: 148 tests in 12 files (exit 0), typecheck, lint, production build green; traceability reports no gaps (AC-11 and AC-12 checked by hand).
- Browser-verified at 390 px with a nota drawn on a canvas and read by the real Tesseract: all six fields correct (name, phone, service, weight, total, date); saved with a nota number and paid; duplicate nota refused naming `AL-261007-001`; blank photo and a non-image file both fall back to a usable form with a clear message; a registered customer with the same phone sees the order as "Langsung di toko". Dev DB cleaned afterwards.
- Found by browser testing and fixed: the non-image error blamed the internet connection; the very first submit hit a stale dev-server module cache (`canRecordOffline is not a function`) and worked after restarting the dev server.
- Not yet verified: handwritten notas (only clean printed text was tested), and how long the first scan takes on a phone over mobile data. Needs real sample photos from the owner.

## admin-dashboard-expenses — DONE (2026-10-07)
Branch `feature/admin-dashboard-expenses` (squash-merged into `dev`). Lasting decisions: `docs/decisions.md`.
- T1 `src/lib/period.ts` (Jakarta-day periods, previous period, months), `src/lib/stats.ts` (`percentChange`), expense schema and `src/server/expenses.ts` (create, edit, void, monthly list); 33 tests.
- T2 `src/server/stats.ts` `getDashboard`: totals, per-day zero-filled rows, breakdowns by service, source and status, for the period and the previous one; tested on a hand-computed week with events either side of Jakarta midnight, cancelled and walk-in orders, a payment in a different period from its order, and a voided expense; 11 tests.
- T3 `/internal/pengeluaran`: month navigation, total and per-category bars, add, edit and two-tap void.
- T4 `/internal/dasbor`: period presets and custom range, six KPI tiles with change versus the previous period, "Uang masuk dan keluar per hari" lines, "Pesanan per hari" columns, one-colour bars for service, source and status, a table view under each chart, a definitions panel. Chart maths is pure and tested (`src/lib/chart.ts`, 10 tests).
- T5 verify: 203 tests in 16 files (exit 0), typecheck, lint, production build green; traceability reports no gaps (AC-12 and AC-13 also checked by hand).
- Browser-verified: expense add (with "Rp 85.000" input), validation message, edit with prefilled form, two-tap void, month total and category bars; dashboard at 390 px with 30 seeded demo orders: no horizontal scroll, tiles, both charts, hover and keyboard tooltips (inside the chart, one row per series, screen-reader line), columns capped at 24 px, whole-number count axis; presets, custom range, reversed, too long, malformed and `<script>` input all fall back safely with a message; an empty period shows zeros. Demo data and test expenses were removed afterwards.
- Found by browser testing and fixed: change lines wrapped over three lines (now "Naik 33%" with the comparison named once in the page heading); the expense form effect depended on a function the parent recreated (now completes through the action itself). The charts hydrate a few seconds late on the first dev compile, which looked like "no charts" until waited out.
- Not verified: the dashboard on a real phone with many months of real data, the first-load time with large order counts (aggregations are not index-optimised for `paidAt`), and a 92-day chart on a narrow screen with real numbers.

## All five roadmap features are done (2026-10-07)
Order of work: customer-ordering, staff-workflow, landing-page, offline-receipts-ocr, admin-dashboard-expenses. `dev` holds all of it (local branch, nothing pushed). Final state: 203 tests in 16 files, typecheck, lint and production build green.

### Things only the owner can supply or decide
- WhatsApp number and opening hours in `src/lib/business.ts` (the landing page hides both until set); `SITE_URL` in `.env` when deploying; real logo or photos.
- 3 to 5 photos of real paper notas, so the receipt parser can be tuned (only clean printed text has been tested; handwriting is likely to need manual correction).
- Confirm or change: default prices (Rp5.000 / Rp5.000 / Rp7.000 per kg), the 2 kg billing minimum, weigh-before-work, "price from the settings, paper total only recorded" for walk-in orders, the money definitions on the dashboard, and the expense categories.
- Change the seeded admin password (`ADMIN_PASSWORD`) before real use, and deploy over HTTPS (browsers only share GPS location on HTTPS).

### Known gaps and ideas for later
- No password reset for customers or staff; staff cannot cancel orders; no notifications (WhatsApp or push); no online payment.
- OCR files load from a CDN on the first scan; self-hosting them is a small change (see `docs/decisions.md`).
- Login has no rate limiting; the dashboard has no export.
- OPEN ISSUE (see the staff-workflow section): `pnpm test` has occasionally reported fewer tests than expected. Check the count (203 in 16 files) and the exit code every time.
