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
1. `customer-ordering`: app scaffold, auth (customers and staff share one users collection), price settings with defaults, saved addresses, order creation with GPS + zone map + fee, "Pesanan saya".
2. `staff-workflow`: internal portal, employee backlog and status updates, driver pickup/delivery, admin manages staff and prices, payment marking.
3. `landing-page`: public landing page.
4. `offline-receipts-ocr`: employee records offline orders from paper receipts with Tesseract.js assist.
5. `admin-dashboard-expenses`: expense log and analytics dashboard.
