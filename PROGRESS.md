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

## staff-workflow — PLANNED (next)
Goal: staff run the laundry from `/internal`; every status in the customer's timeline gets a real actor.

Approach (assumptions made by the loop; confirm or change at the next gate):
- **State machine** in `src/lib/status.ts` + `src/server/orders.ts` (`advanceOrder(db, actor, code, to)`): the update filter includes the expected current status, so two staff can't double-advance. Every move appends to `statusHistory` with the actor.
  - driver: `menunggu_jemput → antre` ("sudah dijemput", cucian masuk antrean karyawan); `siap_antar → diantar`; `diantar → selesai`.
  - employee: weighs the order (`finalWeightKg`, recomputes `subtotal`/`total`, delivery fee unchanged), `antre → diproses`, `diproses → siap_antar`.
  - admin: everything above.
- **Pages**: `/internal` becomes a role-aware home with a task list (Karyawan: Antrean + Dikerjakan; Driver: Jemput + Antar, each with a Google Maps link built from `location` and a WhatsApp link to the customer); `/internal/pesanan/[code]` for details and actions.
- **Admin only**: `/internal/harga` (edit the 5 prices, validated integers), `/internal/staf` (create employee/driver/admin accounts with a phone and a first password; deactivate).
- **Payment**: staff can mark an order "Lunas" (cash on delivery or transfer) from the order page; stored as `paid` + `paidAt` + `paidBy`.
- Customer pages already show every status; add nothing there except the weighed weight (already supported).

Target acceptance criteria (draft, to be written into the next SPEC.md): role gates (customer can't reach /internal, driver can't weigh, employee can't edit prices); each allowed transition works and each other transition is refused; concurrent double-advance is refused; weighing recomputes price correctly for each service and keeps the delivery fee; price edits are validated and affect new orders only; admin can create and deactivate staff, deactivated staff can't sign in; mark-paid is recorded with who/when.

Out of scope for it: push/WhatsApp notifications, route optimisation, landing page, OCR/offline receipts, dashboard/expenses.

Next loop turn: `git switch dev`, `git switch -c feature/staff-workflow`, write SPEC.md from the plan above, run the approval gate, then build.

