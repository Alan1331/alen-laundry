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
- OPEN ISSUE (unexplained, intermittent): twice (once during staff-workflow, once right after merging landing-page into `dev`) a full `pnpm test` reported 10 tests fewer than expected, e.g. "92 passed (102)" and "7 passed (8)" files, with no failure message. Both times the missing file was `staff.test.ts` (10 tests). It was not a visible failure, so a test file silently did not run or report. I could not reproduce it in about 20 later runs, including cold-cache runs, runs under CPU load (a build running alongside) and runs after touching every file. The 20 s timeouts I added did not prevent the second occurrence, so my earlier "CPU contention" guess is not supported. How to catch it: always compare the test count against the expected total (currently 102 in 10 files) and, if it is short, rerun with `pnpm test --reporter=verbose` and keep the full output.

## landing-page — DONE (2026-10-07)
Branch `feature/landing-page` (squash-merged into `dev`). Lasting decisions: `docs/decisions.md`.
- T1 `src/lib/business.ts` (facts, maps and WhatsApp links) and `src/lib/landing.ts` (price rows, fee rule with a worked example, header link, JSON-LD).
- T2 `/`: header, hero with the pink nota showing live prices (prints in once, off under reduced motion), how it works, FAQ, closing call to action.
- T3 delivery-area section with the shared zone map and the same facts as text; metadata, Open Graph, JSON-LD, `robots.txt`, `sitemap.xml`; `SITE_URL` env.
- T4 verify: 102 tests, typecheck, lint, production build green; traceability reports no gaps. Browser-verified: 360 px has no horizontal scroll; changing prices in the database changed the nota, the fee rule, the example (Rp22.500) and the FAQ; robots, sitemap, JSON-LD, title and `lang="id"` correct; reduced-motion rule exists only inside `no-preference`. Desktop (1280 px) shows two columns.
- Found by browser testing and fixed: the nota heading wrapped at 360 px (stamp too wide), the fee row label wrapped.
- Left for the owner: WhatsApp number and opening hours in `src/lib/business.ts` (hidden until set), `SITE_URL` when deploying, and any logo or photos.
- Dev DB: prices were changed for the live-price check and restored to the defaults with `pnpm seed`.

## offline-receipts-ocr — PLANNED (next)
Goal: an employee can turn a paper nota from a walk-in customer into an order in the system in under a minute, with OCR doing the typing and the employee confirming every field.

Approach (assumptions made by the loop; confirm or change at the next gate):
- **OCR engine**: Tesseract.js in the browser (the owner's choice), languages Indonesian + English. The language data is served from `public/` so it works without a CDN and offline. Photos never leave the device; only the confirmed fields reach the server. The image is not stored.
- **Flow** at `/internal/nota-offline` (employee and admin): take or choose a photo (`accept="image/*" capture="environment"`), light preprocessing (downscale, grayscale, contrast) in a canvas, run OCR with a progress bar, then a verification form next to the photo and the raw text. "Isi manual" skips OCR entirely, so a bad photo never blocks work.
- **Parser** (pure, `src/lib/receipt.ts`, the part worth testing hard): from OCR text find name, phone (08xx or 628xx, tolerant of spaces and OCR mix-ups like O for 0), service (cuci, setrika, cuci+setrika, "cs"), weight (kg, comma or dot), total (Rp, dotted thousands) and nota date. Every field gets a confidence (found, guessed, missing); guessed and missing fields are highlighted for the employee.
- **Saving**: `createOfflineOrder(db, actor, input)`: `source: "offline"`, no customer account (name and phone only), no location, `distanceM: 0`, `deliveryFee: 0`; service, weight and price validated the same way as online orders; status starts at `antre` (the laundry is already at the store) with `finalWeightKg` set when the nota has a weight, so work can begin; the code follows the usual `AL-YYMMDD-NNN`. Price is calculated from current settings and shown next to "Harga di nota"; if they differ the employee chooses which to keep and the choice is recorded. Optional "Sudah dibayar" toggle sets `paid`.
- **Customer linking**: if the phone matches a registered customer the order is linked to them, so it shows in their "Pesanan saya".
- **Reuse**: `quote` and price snapshots, `advanceOrder` rules, `markPaid`, `OrderRow`, `Field`, `styles.ts`, `normalizePhone`.
- **Open questions for the owner**: 3 to 5 photos of real paper notas (handwritten or printed? what fields, in what order?). The parser is tuned to the actual format, and handwriting recognition by Tesseract is weak, so manual correction will be the normal case for handwriting.

Target acceptance criteria (draft): parser extracts each field from representative OCR text (clean, noisy, missing fields, odd number formats) and marks confidence correctly; employee can create an offline order from a photo with every field editable and nothing saved before confirmation; manual entry works with no photo and no OCR; invalid input is refused server-side (service, weight 2 to 100 in 0,1 steps, phone, price); offline orders appear in the staff lists and flow through weigh/process/ready/deliver like online ones; a matching registered phone links the order to that customer; price mismatch between nota and settings is surfaced and the choice is recorded; drivers cannot use the page; OCR failure or a huge image shows a clear message and falls back to manual; page works at 360 px.

Out of scope for it: storing nota photos, batch scanning, handwriting model training, customer notifications, expenses and the dashboard.

Next loop turn: `git switch dev`, `git switch -c feature/offline-receipts-ocr`, write SPEC.md from the plan above, run the gate, then build. Install `tesseract.js` and check its Next 16 / Turbopack worker setup in the docs first.
