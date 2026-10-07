# Functional Specification Document: Alen Laundry Website

| | |
|---|---|
| Product | Alen Laundry website (public site, customer portal, internal portal) |
| Business | Alen Laundry, Jatimulya, Kec. Tambun Selatan, Kabupaten Bekasi, Jawa Barat, Indonesia |
| Document version | 1.0 |
| Date | 7 October 2026 |
| Describes | Branch `dev`, commit `39d329f` (all five roadmap features plus the weight-input change) |
| Status | Reflects the built system. Items marked **Owner decision** are assumptions awaiting the owner's confirmation. |
| Companion documents | `docs/Panduan-Pengguna.md` (user manual, Bahasa Indonesia), `docs/decisions.md` (engineering decisions), `README.md` (setup) |

---

## 1. Introduction

### 1.1 Purpose
This document specifies what the Alen Laundry website does: who uses it, every function available to each role, the business rules behind prices, delivery and order handling, the data it keeps, and its quality requirements. It is written for the owner, staff leads, testers and developers, and describes the system as built.

### 1.2 Scope
In scope:
- A public landing page with live prices and the delivery area.
- A customer portal for ordering pickup laundry and following its progress.
- An internal portal for employees, drivers and the admin (owner): order processing, walk-in orders from paper receipts with OCR, prices, staff accounts, expenses and an analytics dashboard.

Out of scope (not built): online payment, notifications (WhatsApp, SMS, push), password reset, staff cancelling orders, exports and accounting or tax reports, multi-branch support, inventory, multiple languages.

### 1.3 Definitions

| Term | Meaning |
|---|---|
| Kiloan | Laundry priced per kilogram. |
| Nota | The receipt for an order. On screen it is drawn as a pink carbon-copy nota; on paper it is the handwritten or printed receipt used for walk-in customers. |
| Walk-in order (offline order) | An order taken at the counter from a paper nota and entered by staff. |
| Online order | An order a customer places in the customer portal. |
| Estimated weight | The weight the customer types when ordering. |
| Final weight | The weight staff read from the scale. It sets the final price. |
| Free zone | Up to 5 km straight-line distance from the laundry. |
| Paid zone | More than 5 km and up to 10 km. |
| Omzet | Total value of non-cancelled orders created in a period. |
| Terbayar | Money recorded as received in a period. |
| Belum dibayar | Value of orders created in a period that are still unpaid. |
| Laba kas | Terbayar minus expenses in a period (cash basis, not accounting profit). |
| Jakarta day | A calendar day in Western Indonesia Time (WIB, UTC+7). All dates and periods use it. |

### 1.4 References
- Laundry location: Google Maps place "Alen Laundry", pin at latitude -6.2753613, longitude 107.026048.
- Engineering decisions and constraints: `docs/decisions.md`.

---

## 2. Business context and objectives

Alen Laundry is a neighbourhood kiloan laundry. Before this system, orders arrived by chat or at the counter and were tracked on paper. The system's objectives:

1. **Let customers order pickup from their phone** and see straight away whether they are in the free zone and what it will cost.
2. **Give every order a single shared status** that customers, employees and drivers all see, from pickup to delivery.
3. **Bring walk-in paper receipts into the same system**, with OCR to save typing.
4. **Give the owner control and insight**: prices, staff accounts, expenses and a dashboard of orders and money.

The whole user interface is in Bahasa Indonesia, mobile first, and uses the informal "kamu" for customers.

---

## 3. Users and roles

### 3.1 Roles

| Role | Who | Signs in at | Lands on |
|---|---|---|---|
| Visitor | Anyone, not signed in | - | `/` |
| Customer (`customer`) | Registers themselves | `/masuk` | `/pesanan` |
| Employee (`employee`) | Created by the admin | `/masuk` | `/internal` |
| Driver (`driver`) | Created by the admin | `/masuk` | `/internal` |
| Admin (`admin`) | The owner; the first one is created by the setup script | `/masuk` | `/internal` |

All roles share one sign-in page and one user store. The admin can do everything an employee or driver can.

### 3.2 Permission matrix

| Capability | Visitor | Customer | Employee | Driver | Admin |
|---|:-:|:-:|:-:|:-:|:-:|
| View landing page | ✓ | ✓ | ✓ | ✓ | ✓ |
| Register a customer account | ✓ | | | | |
| Manage own saved addresses | | ✓ | | | |
| Place an online order | | ✓ | | | |
| View and cancel own orders | | ✓ | | | |
| Open the internal portal | | | ✓ | ✓ | ✓ |
| See all orders and order details | | | ✓ | ✓ | ✓ |
| Mark pickup done (`menunggu_jemput → antre`) | | | | ✓ | ✓ |
| Weigh an order | | | ✓ | | ✓ |
| Start work, mark ready (`antre → diproses → siap_antar`) | | | ✓ | | ✓ |
| Start delivery, mark delivered (`siap_antar → diantar → selesai`) | | | | ✓ | ✓ |
| Mark an order paid | | | ✓ | ✓ | ✓ |
| Record a walk-in order (nota offline, OCR) | | | ✓ | | ✓ |
| Edit prices | | | | | ✓ |
| Create, deactivate, reactivate staff | | | | | ✓ |
| Log, edit, void expenses | | | | | ✓ |
| View the dashboard | | | | | ✓ |

Every permission is enforced on the server, inside the service that performs the action, not only by hiding buttons.

---

## 4. System overview

### 4.1 Architecture
- **Web application:** Next.js 16 (App Router, TypeScript, React 19), Tailwind CSS 4. Pages are server-rendered; changes go through Server Actions that call server-side services.
- **Database:** MongoDB Community (standalone). Collections are created on first use with their indexes.
- **Browser-only components:** the delivery-zone map (Leaflet with OpenStreetMap tiles), device location (browser Geolocation), and OCR (Tesseract.js running in the browser).
- **External links, not integrations:** Google Maps (directions and the laundry's pin) and WhatsApp (`wa.me`) are opened as links. No data is sent to them by the system.

### 4.2 Route map

| Path | Audience | Purpose |
|---|---|---|
| `/` | Everyone | Landing page |
| `/daftar` | Visitors | Register a customer account |
| `/masuk` | Everyone | Sign in (all roles) |
| `/pesan` | Customer | Place an order |
| `/pesanan` | Customer | "Pesanan saya": list of own orders |
| `/pesanan/[code]` | Customer | Order detail (nota, timeline, cancel) |
| `/profil` | Customer | Name, phone, saved addresses, sign out |
| `/internal` | Staff | "Tugas": task lists by role |
| `/internal/pesanan` | Staff | All orders, filter by status |
| `/internal/pesanan/[code]` | Staff | Order detail and actions |
| `/internal/nota-offline` | Employee, admin | Record a walk-in order from a paper nota |
| `/internal/dasbor` | Admin | Dashboard |
| `/internal/pengeluaran` | Admin | Expense log |
| `/internal/harga` | Admin | Prices |
| `/internal/staf` | Admin | Staff accounts |
| `/robots.txt`, `/sitemap.xml` | Crawlers | Search engine files |

Visitors without a session who open `/pesan`, `/pesanan`, `/profil` or anything under `/internal` are sent to `/masuk?next=<path>` and returned there after signing in. Signed-in users opening a page their role may not use are sent to their own home page.

---

## 5. Functional requirements

Requirement IDs (FR-x.y) are referenced by the test suite where applicable.

### 5.1 Landing page (`/`)

| ID | Requirement |
|---|---|
| FR-1.1 | The page is public and shows a headline, a "Pesan laundry" button (to `/pesan`) and a "Cek area layanan" link to the delivery-area section. |
| FR-1.2 | The hero shows a nota with the **current** price per kg for Cuci, Setrika and Cuci & Setrika, the free-zone rule and the paid-zone fee, read from the admin's price settings on every request. |
| FR-1.3 | The header link adapts: "Masuk" for visitors, "Pesanan saya" for customers, "Portal internal" for staff. |
| FR-1.4 | A "Cara kerjanya" section explains the four real steps: order on the phone, driver pickup, weighing and processing, delivery. |
| FR-1.5 | The delivery-area section shows the zone rule as text (free up to 5 km; starter fee plus per-km fee from 5 to 10 km; not served beyond 10 km), a worked example computed by the real pricing function, and the zone map. |
| FR-1.6 | The address section shows the full address and a Google Maps link to the exact pin used for distance. A WhatsApp button and opening hours appear only when configured (see 9.3). |
| FR-1.7 | A FAQ answers: minimum weight, whether the form price is final, how to pay, service beyond 5 km, and why location access is needed. |
| FR-1.8 | The page provides an Indonesian title and description, Open Graph tags and JSON-LD of type `LaundryOrDryCleaner` with address and coordinates. |
| FR-1.9 | `robots.txt` allows `/` and disallows `/internal`, `/pesan`, `/pesanan`, `/profil`, `/masuk`, `/daftar`; `sitemap.xml` lists the home page. Both use `SITE_URL`. |
| FR-1.10 | The hero nota animates in once on load and does not animate when the visitor's device requests reduced motion. |

### 5.2 Accounts and sign-in

| ID | Requirement |
|---|---|
| FR-2.1 | A visitor registers with name (2 to 60 characters), WhatsApp number and password (8 to 100 characters). On success they are signed in and taken to `/pesan`. |
| FR-2.2 | Phone numbers are normalised to `628…`. Accepted inputs include `0812…`, `+62 812…`, `62812…` and `812…`, with spaces, dashes, dots or brackets. The result must match `628` followed by 8 to 11 digits. |
| FR-2.3 | A phone number can belong to only one account (any role). Registering a used number shows "Nomor ini sudah terdaftar". |
| FR-2.4 | Sign-in takes phone and password. A wrong phone or wrong password shows the same message, "Nomor atau kata sandi salah", and takes about the same time, so the page does not reveal which numbers have accounts. |
| FR-2.5 | A deactivated staff account that enters the correct password sees "Akun ini dinonaktifkan. Hubungi admin." |
| FR-2.6 | After sign-in, users return to the page they were sent from (`next`), if it is a same-site path, otherwise to their role's home. |
| FR-2.7 | A session lasts 30 days. Signing out ends it immediately. |
| FR-2.8 | Password reset is not available. A customer who forgets their password must contact the laundry; staff are re-created or reactivated by the admin. |

### 5.3 Customer profile and saved addresses (`/profil`)

| ID | Requirement |
|---|---|
| FR-3.1 | The profile shows the customer's name and phone and a "Keluar" (sign out) button. |
| FR-3.2 | A customer can save up to 10 addresses, each with a label (1 to 40 characters, for example "Rumah") and full address (5 to 300 characters). |
| FR-3.3 | A customer can delete a saved address. Editing is done by deleting and adding again. |
| FR-3.4 | A customer can only see and change their own addresses. |

### 5.4 Placing an order (`/pesan`)

| ID | Requirement |
|---|---|
| FR-4.1 | The form asks for: service (Cuci, Setrika, Cuci & Setrika, each shown with its price per kg), estimated weight, pickup address (a saved address or a new one, with an optional "Simpan ke profil" tick), the device location, and optional notes. |
| FR-4.2 | **Estimated weight:** 2 to 50 kg with up to 2 decimals (for example 2,35). Plus and minus buttons change it by 0,5 kg within the limits. See 5.15 for how the weight box behaves. |
| FR-4.3 | **Location is mandatory.** The page asks the browser for the device location on load and shows it on a mini map with the laundry pin and the 5 km and 10 km circles, plus a written line with the distance and the zone. A "Cari lokasi lagi" button retries. |
| FR-4.4 | If location is denied, unavailable, times out, or is less accurate than 300 m, the order cannot be submitted and the page explains how to fix it. |
| FR-4.5 | If the location is more than 10 km away the order cannot be submitted ("di luar area layanan"). |
| FR-4.6 | The price updates live: cleaning cost, delivery fee ("gratis" in the free zone), and an estimated total, in a sticky bar with the "Pesan sekarang" button. |
| FR-4.7 | Notes are optional, up to 500 characters, with a live counter. |
| FR-4.8 | On submit, the server re-checks everything and **recomputes the price from the current settings**; any price sent by the browser is ignored. |
| FR-4.9 | A new order gets status `menunggu_jemput` and a code `AL-YYMMDD-NNN` (Jakarta day, number restarts daily), and the customer is taken to its detail page. |
| FR-4.10 | The order stores snapshots of price per kg, cleaning cost, delivery fee, total, distance, location (with accuracy) and address, so later price changes do not alter it. |
| FR-4.11 | Only customer accounts can place online orders. |

### 5.5 Following and cancelling orders (`/pesanan`, `/pesanan/[code]`)

| ID | Requirement |
|---|---|
| FR-5.1 | "Pesanan saya" lists the customer's latest 50 orders, newest first, with code, status, service, weight, date and total. An empty list invites the first order. |
| FR-5.2 | The detail page shows a friendly sentence for the current status, the nota (code, date, service, estimated or weighed weight, price per kg, cleaning cost, delivery fee and distance, total, and a "Lunas" or "Belum lunas" stamp), the status timeline with times, the pickup address and the customer's notes. |
| FR-5.3 | Before weighing, the nota says "Perkiraan total" with a note that the final price follows the scale weight after the laundry arrives. After weighing it shows "Berat timbangan" and "Total". |
| FR-5.4 | A customer can cancel only while the order is `menunggu_jemput`, with a second tap to confirm ("Ya, batalkan"). Afterwards the cancel option disappears and the server refuses it. |
| FR-5.5 | A customer can never see another customer's order; such a code shows "Halaman tidak ditemukan". |
| FR-5.6 | Walk-in orders linked to a customer appear in that customer's list and show "Langsung di toko" instead of a delivery fee. |

### 5.6 Internal portal home ("Tugas", `/internal`)

| ID | Requirement |
|---|---|
| FR-6.1 | The header shows the staff member's name and role, a sign-out button and the navigation for their role: Tugas, Dasbor (admin), Semua pesanan, Nota offline (employee, admin), Pengeluaran, Harga, Staf (admin). |
| FR-6.2 | Task lists, oldest first, with a count and an empty message each: Driver: "Perlu dijemput", "Siap diantar", "Sedang diantar". Employee: "Perlu ditimbang dan dikerjakan", "Sedang dikerjakan". Admin: all five. |
| FR-6.3 | Each order row shows code, status, customer name, service with estimated (±) or weighed weight, address, date, total and a "Lunas" chip when paid, and opens the order page. |

### 5.7 Order workflow (state machine)

Statuses, in order, with their Indonesian labels:

| Code | Label | Meaning |
|---|---|---|
| `menunggu_jemput` | Menunggu dijemput | Order placed, waiting for the driver |
| `antre` | Dalam antrean | Laundry is at the shop, waiting to be weighed and processed |
| `diproses` | Sedang dikerjakan | Being washed and/or ironed |
| `siap_antar` | Siap diantar | Clean and ready for delivery |
| `diantar` | Sedang diantar | Driver is on the way |
| `selesai` | Selesai | Delivered |
| `dibatalkan` | Dibatalkan | Cancelled by the customer before pickup |

Allowed moves (one step forward only):

| From | To | Button label | Who |
|---|---|---|---|
| `menunggu_jemput` | `antre` | Sudah dijemput | Driver, admin |
| `antre` | `diproses` | Mulai dikerjakan | Employee, admin (only after weighing) |
| `diproses` | `siap_antar` | Siap diantar | Employee, admin |
| `siap_antar` | `diantar` | Mulai antar | Driver, admin |
| `diantar` | `selesai` | Sudah diterima pelanggan | Driver, admin |
| `menunggu_jemput` | `dibatalkan` | Batalkan pesanan | The customer who owns the order |

| ID | Requirement |
|---|---|
| FR-7.1 | Every other move (skipping, going back, anything from `selesai` or `dibatalkan`) is refused, for every role including admin. |
| FR-7.2 | Each status button needs a second tap ("Ya, …") because moves cannot be undone. |
| FR-7.3 | Every move appends an entry to the order's history with the new status, time and who made it. The customer's timeline shows these times. |
| FR-7.4 | If two people press the same action at the same time, exactly one succeeds and the other sees "Pesanan ini baru saja diubah orang lain. Muat ulang halaman." |
| FR-7.5 | Staff cannot cancel orders (not built). |

### 5.8 Staff order page (`/internal/pesanan/[code]`)

| ID | Requirement |
|---|---|
| FR-8.1 | The page shows the actions allowed to this person at this status (or "Tidak ada tindakan untuk kamu di tahap ini"), then the customer's name and phone with WhatsApp and Telepon buttons, the address and distance, a "Buka rute di Google Maps" button to the pickup location, the customer's notes, all weights and money, payment status and the timeline. |
| FR-8.2 | Contact buttons are hidden when there is no phone number; distance and the route button are hidden for walk-in orders (no location). |
| FR-8.3 | For walk-in orders the page also shows the paper nota number and the total written on the paper, when recorded. |

### 5.9 Weighing

| ID | Requirement |
|---|---|
| FR-9.1 | Employees and the admin can weigh an order in `antre` or `diproses` (re-weighing is allowed in both). |
| FR-9.2 | The scale weight is 2 to 100 kg with up to 2 decimals. The 2 kg order minimum also applies to the billed weight (enter 2 if the scale shows less). **Owner decision.** |
| FR-9.3 | The weigh box is prefilled with the current (estimated or previous) weight. |
| FR-9.4 | Weighing recomputes the cleaning cost from the order's own price snapshot and keeps the quoted delivery fee: cleaning cost = round(final weight × price per kg); total = cleaning cost + delivery fee. |
| FR-9.5 | Work cannot start (`antre → diproses`) until the order is weighed. The button is shown disabled with the reason. **Owner decision.** |

### 5.10 Payment

| ID | Requirement |
|---|---|
| FR-10.1 | Any staff member can mark an order paid ("Tandai lunas") once, for any non-cancelled order, regardless of status. Who and when are recorded. |
| FR-10.2 | There is no online payment. Customers pay cash or by transfer to staff, who record it. |
| FR-10.3 | The customer's nota shows "Lunas" once paid. |

### 5.11 All orders (`/internal/pesanan`)

| ID | Requirement |
|---|---|
| FR-11.1 | Staff see the newest 100 orders, filterable by any status through chips ("Semua", then each status). |
| FR-11.2 | An empty filter shows a clear message naming the status. |

### 5.12 Walk-in orders from paper notas (`/internal/nota-offline`)

| ID | Requirement |
|---|---|
| FR-12.1 | Employees and the admin start with "Foto nota" (in-page camera), "Pilih dari galeri" or "Isi manual". Drivers cannot use this page. |
| FR-12.1a | **In-page camera.** "Foto nota" opens a full-screen live view of the back camera inside the app, with a frame guide, "Ambil foto" and "Batal" (Escape also cancels). A shot shows as a still with "Pakai foto ini" (starts reading) and "Foto ulang". The camera is switched off whenever the live view is left. Browsers allow the camera only on https or localhost. If it cannot start (permission refused, no camera, camera busy, plain-http address, unsupported browser), the start screen shows a specific message and the gallery and manual options remain. |
| FR-12.2 | **OCR in the browser.** The photo is shrunk to at most 1600 px, converted to high-contrast greyscale and read by Tesseract.js (Indonesian and English) on the device, with a progress bar and a cancel button. The photo is never uploaded or stored. Photos over 15 MB, or files that are not images, are refused with a message. |
| FR-12.3 | The OCR text is parsed into name, phone, service, weight, total and date. Each field is marked "found", "guess" or "missing"; the form shows "Perlu dicek" (guess) or "Tidak terbaca" (missing) beside the field. The raw text is available under "Teks hasil baca foto". |
| FR-12.4 | Parser rules: letters read in place of digits in phone numbers (O, I, l, S, B) are repaired and marked "guess"; a weight needs a kg unit to be "found" (a "Berat" line without unit is a "guess"); an amount on a total, jumlah or bayar line is "found", otherwise the largest amount is a "guess"; weights outside 0,1 to 100 kg and amounts outside Rp1.000 to Rp9.999.999 are never accepted; the shop's own header is not taken as the customer's service; dates in numeric (07/10/2026, 7-10-26) or Indonesian month formats (7 Okt 2026) are read. |
| FR-12.5 | If OCR fails, finds no text, or the device is offline on the first use, the form still opens with a clear message and can be filled by hand. |
| FR-12.6 | Fields: customer name (2 to 60, required), WhatsApp number (optional, valid if given), service (required), weight (2 to 100 kg, up to 2 decimals), total written on the nota (optional, whole rupiah 0 to 10.000.000), nota number (optional, up to 30 characters), nota date (optional; empty means today), notes (up to 500), and "Sudah dibayar". |
| FR-12.7 | **Price:** the order is priced from the current settings; the paper total is only stored for reference. When they differ, the form warns before saving. **Owner decision.** |
| FR-12.8 | Nothing is saved until "Simpan pesanan". The new order is created with source "offline", status `antre`, already weighed, no location, no delivery fee, address "Di toko", and opens on its staff page. |
| FR-12.9 | **Nota number:** a paper nota number can be recorded only once; a repeat is refused with "Nota ini sudah tercatat sebagai AL-…". |
| FR-12.10 | **Nota date:** if given, it dates the order (midday in Jakarta) and its code; it cannot be in the future or more than 365 days ago. A nota dated today keeps the actual time. |
| FR-12.11 | If the phone number belongs to a registered customer, the order is linked to that customer and appears in their "Pesanan saya". Staff accounts are never linked. |
| FR-12.12 | "Sudah dibayar" records the order as paid by the person entering it. |

### 5.13 Prices (`/internal/harga`, admin)

| ID | Requirement |
|---|---|
| FR-13.1 | The admin edits five prices: Harga Cuci per KG, Harga Setrika per KG, Harga Bundling Cuci & Setrika per KG, Harga Starter Delivery (di atas 5 KM), Harga Tambahan Delivery per KM. |
| FR-13.2 | Values are whole rupiah. The per-kg prices and the starter fee range from Rp1.000 to Rp1.000.000; the per-km fee from Rp0 to Rp1.000.000. Input accepts "Rp 6.000", "6.000" or "6000". |
| FR-13.3 | New prices apply to new orders only. Existing orders keep their snapshot. The landing page and order form show the new prices immediately. |
| FR-13.4 | Default prices (until changed): Cuci Rp5.000/kg, Setrika Rp5.000/kg, Cuci & Setrika Rp7.000/kg, delivery starter Rp10.000, per km Rp3.000. **Owner decision.** |

### 5.14 Staff accounts (`/internal/staf`, admin)

| ID | Requirement |
|---|---|
| FR-14.1 | The admin creates staff accounts with name, WhatsApp number, role (Karyawan, Driver, Admin) and a first password (8+ characters), which the admin passes on in person. |
| FR-14.2 | The admin can deactivate a staff member (second tap to confirm) and reactivate them. A deactivated person cannot sign in and their open sessions end immediately. |
| FR-14.3 | An admin cannot deactivate themselves, which guarantees at least one active admin. |
| FR-14.4 | Customer accounts cannot be managed from this page. |

### 5.15 Weight input (all weight boxes)

| ID | Requirement |
|---|---|
| FR-15.1 | The customer's estimated weight, the staff scale weight and the walk-in nota weight use one shared input box. |
| FR-15.2 | The decimal separator is the Indonesian comma. A typed "." turns into "," immediately; letters and any second comma are removed as you type. |
| FR-15.3 | When the box is empty it shows the placeholder "Contoh: 2,5"; the hints say "Tulis dengan koma". |
| FR-15.4 | Up to 2 decimals are accepted. A third decimal shows "Berat paling banyak 2 angka di belakang koma, misalnya 2,35". |

### 5.16 Expense log (`/internal/pengeluaran`, admin)

| ID | Requirement |
|---|---|
| FR-16.1 | The admin records an expense with date (not in the future), category, amount (whole rupiah, 1 to 100.000.000) and an optional note (up to 200 characters). |
| FR-16.2 | Categories: Deterjen dan pewangi, Plastik dan kemasan, Listrik, air dan gas, Bensin driver, Gaji, Perawatan mesin, Lainnya. **Owner decision.** |
| FR-16.3 | The page shows one month at a time (previous/next month links), with the month's total, a bar per category (largest first) and the list newest first. |
| FR-16.4 | "Ubah" loads an expense into the form for editing. "Batalkan" voids it after a second tap: it leaves lists and totals but stays stored with who voided it and when. A voided expense cannot be edited or voided again. |

### 5.17 Dashboard (`/internal/dasbor`, admin)

| ID | Requirement |
|---|---|
| FR-17.1 | One filter row: presets "Hari ini", "7 hari terakhir" (default), "Bulan ini", "Bulan lalu", and "Pilih tanggal sendiri" (custom range of up to 92 days). An invalid range shows a message and falls back to the last 7 days. |
| FR-17.2 | The comparison period is the same number of days ending the day before the selected period; the page names both periods. |
| FR-17.3 | Six tiles: Pesanan (with the online and walk-in split), Omzet, Terbayar, Belum dibayar, Pengeluaran, Laba kas. Each (except Belum dibayar) shows "Naik x%" or "Turun x%" against the comparison period, "Sama seperti sebelumnya", or "Belum ada pembanding". For Pengeluaran, going up is shown as bad. |
| FR-17.4 | Cancelled orders are excluded from all numbers and counted separately below the tiles. |
| FR-17.5 | Charts: "Uang masuk dan keluar per hari" (two lines: Terbayar in blue, Pengeluaran in orange), "Pesanan per hari" (columns), "Layanan yang dipesan", "Dari mana pesanan datang" (online versus walk-in) and "Posisi pesanan sekarang" (by current status). |
| FR-17.6 | Each daily chart has a hover/touch tooltip, keyboard reading with the arrow keys, a screen-reader summary and a "Lihat sebagai tabel" table. |
| FR-17.7 | An "Arti angka-angka ini" panel explains each money definition (see 6.6). |
| FR-17.8 | A period with no data shows zeros, empty states and no errors. |

---

## 6. Business rules

### 6.1 Delivery zones and fee
- Distance is the straight-line (haversine) distance from the laundry pin to the customer's device location, rounded to whole metres.
- Up to and including 5 km: delivery is free.
- More than 5 km and up to and including 10 km: fee = starter fee + per-km fee × (number of started kilometres beyond 5). Charged once per order, covering pickup and delivery.
- More than 10 km: the order is refused.

Examples with default prices: 3,2 km → Rp0; 5,4 km → Rp10.000 + 1 × Rp3.000 = Rp13.000; 7,2 km → Rp10.000 + 3 × Rp3.000 = Rp19.000; 10,0 km → Rp25.000; 10,5 km → refused.

### 6.2 Order price
- Cleaning cost = round(weight × price per kg of the chosen service), in whole rupiah.
- Total = cleaning cost + delivery fee.
- At ordering, the estimated weight is used; after weighing, the final weight replaces it. The delivery fee does not change.
- Example: 2,35 kg of Cuci & Setrika at Rp7.000/kg = Rp16.450.

### 6.3 Weight limits
- Customer estimate: 2 to 50 kg. Staff and walk-in weight: 2 to 100 kg. All weights: up to 2 decimals.

### 6.4 Order code
`AL-YYMMDD-NNN`, where YYMMDD is the Jakarta day the order is dated and NNN is a counter that restarts each day (001, 002, …).

### 6.5 Time
All dates, days, periods and order codes use Jakarta time (WIB). Times are shown as "7 Okt 2026, 10.15 WIB".

### 6.6 Money definitions (dashboard)

| Figure | Definition |
|---|---|
| Pesanan | Count of non-cancelled orders created in the period |
| Omzet | Sum of totals of non-cancelled orders created in the period |
| Terbayar | Sum of totals of non-cancelled orders whose payment was recorded in the period (an order created earlier counts when it is paid) |
| Belum dibayar | Sum of totals of non-cancelled orders created in the period that are unpaid now |
| Pengeluaran | Sum of non-voided expenses dated in the period |
| Laba kas | Terbayar minus Pengeluaran |

A cancelled order that had been marked paid is not counted as money received. **Owner decision.**

---

## 7. Data model (MongoDB)

| Collection | Key fields | Indexes |
|---|---|---|
| `users` | name, phone (`628…`), passwordHash (scrypt), role, addresses (up to 10: id, label, detail), active (missing means active), createdAt | phone unique |
| `sessions` | tokenHash (SHA-256 of the cookie token), userId, expiresAt | tokenHash unique; expiresAt TTL (auto-delete) |
| `settings` | one document `_id: "prices"`: washPerKg, ironPerKg, washIronPerKg, deliveryStarter, deliveryPerKm, updatedAt, updatedBy | - |
| `orders` | code, source (`online`/`offline`), customer {userId?, name, phone}, service, estimatedWeightKg, finalWeightKg, pricePerKg, subtotal, deliveryFee, total, distanceM, location? {lat, lng, accuracyM}, address {label, detail}, notes, status, statusHistory [{status, at, by}], weighedBy?, weighedAt?, paid, paidAt?, paidBy?, notaRef?, paperTotal?, createdAt, updatedAt | code unique; {customer.userId, createdAt}; {status, createdAt}; notaRef unique (only where present) |
| `counters` | `_id: "order-YYMMDD"`, seq | - |
| `expenses` | date (`yyyy-mm-dd`), category, note, amount, recordedBy, createdAt, updatedAt?, voidedAt?, voidedBy? | date descending |

The application never deletes orders, users or expenses (expenses are voided, staff are deactivated). It deletes only: a saved address when the customer removes it, sessions on sign-out or staff deactivation, and expired sessions (automatically).

---

## 8. Interfaces

### 8.1 Server actions (internal API)

| Action | Who | Purpose |
|---|---|---|
| registerAction, loginAction, logoutAction | Anyone / signed-in | Account and session |
| addAddressAction, deleteAddressAction | Customer | Saved addresses |
| createOrderAction | Customer | Place an online order |
| cancelOrderAction | Customer (owner) | Cancel before pickup |
| advanceAction | Staff by role | Move an order one step |
| weighAction | Employee, admin | Record the scale weight |
| markPaidAction | Staff | Record payment |
| createOfflineOrderAction | Employee, admin | Save a walk-in order |
| savePricesAction | Admin | Update prices |
| createStaffAction, setActiveAction | Admin | Staff accounts |
| saveExpenseAction, voidExpenseAction | Admin | Expense log |

Each action re-checks the session and role and validates input on the server before calling its service.

### 8.2 External dependencies

| Dependency | Used for | Notes |
|---|---|---|
| OpenStreetMap tiles | Zone maps | Public tile server with attribution; heavy traffic needs a tile provider. |
| Tesseract.js CDN | OCR worker, engine and language data | Downloaded on the first scan per device, then cached by the browser. Self-hosting is possible. |
| Browser Geolocation | Customer location | Requires HTTPS (or localhost) and the customer's permission. |
| Browser camera (getUserMedia) | Photographing paper notas | Requires HTTPS (or localhost) and the employee's permission. The photo stays on the device. |
| Google Maps (links) | Laundry pin, driving directions | Opened in a new tab; no data sent by the system. |
| WhatsApp (`wa.me` links) | Contact customer; laundry contact on the landing page | Opened in a new tab. |

---

## 9. Non-functional requirements

### 9.1 Security and privacy
- Passwords are hashed with scrypt; only a SHA-256 hash of each session token is stored. Session cookies are HTTP-only, SameSite=Lax and Secure in production.
- All permissions are enforced on the server. Customers see other customers' orders as "not found", never as "forbidden".
- Every money figure is computed on the server; browser-sent prices are ignored.
- Concurrent actions are safe: each status change, weighing, payment, void and nota number is protected by conditional updates or unique indexes.
- OCR photos stay on the device. Location is only used for the order it was captured for.
- Not built: login rate limiting.

### 9.2 Usability and accessibility
- Mobile first; tested at 360 to 390 px wide with no horizontal scroll. Touch targets are at least 44 px.
- All text is Bahasa Indonesia; rupiah is shown as `Rp19.000`, distances as `7,2 km`, weights as `2,35 kg`.
- Labels on all inputs, errors tied to their fields, visible keyboard focus, reduced motion respected.
- Irreversible actions (status moves, cancel, deactivate, void) need a second tap.
- Charts never rely on colour alone (arrows and words, legends, tables).

### 9.3 Configuration and deployment
| Setting | Where | Purpose |
|---|---|---|
| `MONGODB_URI`, `MONGODB_DB` | `.env` | Database connection |
| `ADMIN_PHONE`, `ADMIN_PASSWORD` | `.env` | First admin, created by `pnpm seed` (never overwrites an existing admin) |
| `SITE_URL` | `.env` | Public address for sitemap, robots and link previews |
| WhatsApp number, opening hours | `src/lib/business.ts` | Shown on the landing page only when filled in |

- `pnpm seed` stores the default prices and the first admin; it is safe to run again.
- The site must be served over HTTPS in production, or browsers will not share the customer's location.

### 9.4 Performance
- Lists are capped (customer 50, all orders 100, task lists 200).
- Dashboard ranges are capped at 92 days.
- The map and OCR code load only in the browser and only when needed.

---

## 10. Verification

The automated suite (Vitest against a real local MongoDB test database) has 218 tests in 17 files, covering pricing and zones, phone and weight rules, accounts and sessions, addresses, ordering, the order state machine and its permissions, weighing, payment, prices, staff accounts, the receipt parser, camera start-up messages, walk-in orders, periods, expenses and dashboard statistics (including Jakarta-midnight boundaries), chart maths and the search-engine files. Type checking, linting and a production build pass. Each feature was also exercised by hand in a browser at phone size.

---

## 11. Assumptions, limitations and open items

### 11.1 Owner decisions to confirm
1. Default prices (FR-13.4).
2. The 2 kg minimum also applies to the billed weight (FR-9.2).
3. Weighing is required before work starts (FR-9.5).
4. Walk-in orders are priced from the price list, not the paper total (FR-12.7).
5. Dashboard money definitions (6.6) and expense categories (FR-16.2).
6. Expenses are admin only.

### 11.2 Information still needed from the owner
- The laundry's WhatsApp number and opening hours.
- The public web address (`SITE_URL`).
- 3 to 5 photos of real paper notas, to tune the OCR parser (so far it has only been tested on clean printed text; handwriting will usually need manual correction).
- A logo or photos, if wanted on the landing page.

### 11.3 Known limitations
- No password reset, notifications, online payment, staff cancellation, exports or login rate limiting.
- The first OCR scan on a device needs internet.
- Location accuracy depends on the device; indoors it may need a retry near a window.
- Open technical issue: the automated test run has occasionally reported fewer tests than expected without an error (about 4 times in roughly 100 runs, not reproducible). Recorded in `PROGRESS.md`.

### 11.4 Possible future enhancements
Password reset by WhatsApp, WhatsApp status notifications, online payment (QRIS gateway), staff cancellation with reason, exporting the dashboard and expenses, self-hosted OCR files, login rate limiting.
