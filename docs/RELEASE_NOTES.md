# Release Notes — Community Association Portal (`v0.9.7`)

**Release Date:** 2027-01-02  
**Version:** `v0.9.7`  
**Repository:** `marcuz-apl/hunanweb`  
**Runtime:** Node.js `24+` (native `node:sqlite` + `process.loadEnvFile`) · Default Port `6010`

---

## Executive Summary

Release **`v0.9.7`** brings **Payments, Paid Event Tickets & Membership Renewals** (`/admin/payments`), the **Member Self-Service Portal** (`/member`) and **Segmented Email Newsletters** (`/admin/newsletters`), a **Compact Site Settings** layout, and a **Vivid One-Page Tabbed Analytics Dashboard** (`/admin`) featuring interactive zero-dependency SVG charts for Visitor Locations, Traffic Trends, Members & Dues, Archive History, and Media Storage.

---

## Highlights Included in `v0.9.7`

- **Payments, Paid Events & Membership Renewals (`/admin/payments`):** Full `payment_transactions` ledger with optional Stripe Checkout (with strict `payment_secret_stripe_key` isolation), printable Heritage Crimson HTML receipts (`/api/public/receipts/:receiptNo/print`), CSV export, paid ticket pricing on RSVP events (`ticket_price_cents` / `ticket_currency`), and an Expiring Members queue with 1-click renewal + official receipt generation.
- **Member Self-Service Portal (`/member`):** Returning members verify via 2-of-5 identity match to view their Digital Member Card & QR, download past payment receipts, review RSVP history, and manage newsletter subscription preferences (with 1-click email unsubscribe links).
- **Segmented Email Newsletters (`/admin/newsletters`):** Send targeted email broadcasts to `All Opted-In`, `Active Paid`, `Expiring / Unpaid`, or `Council / VIP` member segments with full campaign history logging.
- **Vivid One-Page Tabbed Analytics Dashboard (`/admin`):** Upgraded Dashboard into a zero-scroll executive cockpit with **`Overview & Charts`** and **`Recent Content`** tabs on a single top bar, slim 4-card KPI strip, **Visitor Locations** interactive Donut + Ranked Bars (`City / Region` vs `Country`), **Visitor Traffic Trend** Area/Line Chart (`14d` / `30d` / `All`), **Members & Dues** Donut, **Posts by Year** Bar Chart, and **Media & Storage** Donut — built with zero external charting dependencies.
- **Compact Site Settings Layout (`/admin/settings`):** Moved Secondary Language + Auto-Translate to the top row, organized identity fields into balanced 4-column and 2-column rows, grouped Homepage Hero & Brand Assets cleanly, and placed Backup File Prefix directly inside the Database Backup card.
- **Streamlined Security Workspace (`/admin/security`):** Arranged **Two-Factor Authentication**, **Change Password**, and **Active Sessions** side by side in a balanced 3-column row (`lg:grid-cols-3`) and removed the developer-oriented **Emergency Host Recovery Scripts** panel from the UI (kept documented in `docs/ADMIN_GUIDE.md`).

---

## Verification Status (`v0.9.7`)
- **Automated Test Suite (`npm test`):** `24` / `24` passing across `3` suites (`0` failures).
- **Production Build (`npm run build`):** Server (`tsc`) and Client (`tsc -b && vite build`) pass with `0` errors.
