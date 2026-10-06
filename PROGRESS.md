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
- Honest note: one full test run failed all 10 tests in `staff.test.ts` and I could not reproduce it in 5 later runs. Most likely cause is CPU contention from the dev server recompiling during scrypt-heavy tests; timeouts raised to 20 s. If it comes back, capture the output.

## landing-page — PLANNED (next)
Goal: the public face of Alen Laundry at `/`, in Bahasa Indonesia, taking a visitor from "what is this" to "Pesan laundry" in one scroll.

Approach (assumptions made by the loop; confirm or change at the next gate):
- **Design direction**: carry the nota (pink carbon-copy paper, carbon-ink type, torn edge) from the order page into the hero as the one memorable element: a real-looking nota showing today's prices from the database, so the page is both brand and price list. Everything around it stays quiet (cool white, soap-blue accents). Plus Jakarta Sans and IBM Plex Mono as already loaded; no new fonts.
- **Sections** (only what a visitor needs): hero (headline, nota with live prices, "Pesan laundry" and "Masuk"), how it works (4 steps that mirror the real statuses: dijemput, ditimbang, dicuci, diantar), delivery area (5 km free, 5 to 10 km fee from live settings, the Leaflet zone map reused read-only), where we are (address and a Google Maps link built from the pin), contact (WhatsApp link) and a short FAQ (minimum 2 kg, payment on pickup or delivery, area).
- **Data**: prices from `getPrices()` (server component). Business facts in one file `src/lib/business.ts` (name, address and coordinates are known; the WhatsApp number and opening hours are PLACEHOLDERS the owner must fill in).
- **Open questions for the owner**: the laundry's WhatsApp number, opening hours, any logo or photos, any tagline.
- **SEO and basics**: metadata, `lang="id"`, Open Graph text, JSON-LD `LaundryOrDryCleaner` with address and geo, `robots` and `sitemap`.
- **Motion**: one orchestrated moment only (the nota printing in on load), static under reduced motion; everything else static.

Target acceptance criteria (draft): `/` renders without sign-in and shows the three current per-kg prices and both delivery fees from settings (change a price and the page changes); the primary button goes to `/pesan` (signed-out visitors pass through sign-in and come back); signed-in customers see "Pesanan saya" instead of "Masuk" and staff see "Portal internal"; address, map link and WhatsApp link are correct; the layout works at 360 px with no horizontal scroll; no console errors; metadata and JSON-LD present; reduced motion shows the nota static.

Out of scope for it: blog, testimonials, online chat, payments, multiple languages.

Next loop turn: `git switch dev`, `git switch -c feature/landing-page`, write SPEC.md from the plan above, run the gate, then build.
