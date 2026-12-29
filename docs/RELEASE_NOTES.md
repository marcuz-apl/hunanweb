# Release Notes — Western Canada Hunan Association (`v0.7.0`)

**Release Date:** 2026-12-29  
**Version:** `v0.7.0`  
**Repository:** `marcuz-apl/hunanweb` (**Private**)  
**Runtime:** Node.js `24+` (native `node:sqlite` + `process.loadEnvFile`) · Default Port `4060`

---

## Executive Summary

Release **`v0.7.0`** completes the **`Events & Notices` (`活动与公告`)** and **HAWC CMS Studio** upgrade cycle with full cross-viewport polish across desktop (`1440px`), tablet (`1024px`), and mobile (`390px`). Building directly on `v0.6.9`'s custom categories, clickable Venue/GPS map navigation, and merged **`Activity & Logs`** workspace, `v0.7.0` restores crisp `text-sm` sidebar readability, pins the 1-line Admin footer permanently at the bottom of the viewport, and eliminates horizontal overflows in mobile Admin views (**Events & Notices** and **Admin Docs**).

---

## Highlights Included in `v0.7.0` (including `v0.6.9` milestone features)

### Always-Visible Admin Footer, Readable Sidebar & Zero-Overflow Mobile Admin (`v0.7.0`)
- **Readable Above-the-Fold Sidebar:** Restored full `text-sm` (`15.75px`) font size across all sidebar links and the side-by-side **`Live Site ↗`** / **`Sign Out`** bar while keeping compact row padding (`Sign Out` sits at `y = 654px` on a `1280×768` laptop screen — zero sidebar scrolling).
- **Sticky Full-Width Admin Footer:** The 1-line Admin footer stays pinned flush at the bottom of the viewport (`sticky bottom-0 z-20`) even on long pages like **Posts** and **Admin Docs**, with the sticky desktop sidebar aligned directly above it (`0.0px` seam).
- **Mobile `390px` Responsive Fixes:** Fixed quick-action button wrapping and long URL breaks in **Events & Notices** and added `min-w-0` grid/code constraints in **Admin Docs** and `AdminLayout`, achieving **`0px` horizontal overflow** across `390px`, `1024px`, and `1440px`.

### `Events & Notices` (`活动与公告`), Custom Categories & Venue/GPS Navigation (`v0.6.9`)
- **Unified Naming & Routes:** Renamed `Announcements` → **`Events & Notices` (`活动与公告`)** across UI, Header Bell popover, Admin sidebar (`/admin/events-notices`), and REST APIs (`/api/public/events-notices`, `/api/admin/events-notices`, `/api/admin/events-notices/categories`), with legacy redirect from `/admin/announcements`.
- **Admin Custom Categories:** Primary `admin` / `sitemgr` can create custom bilingual categories with badge colors and per-category **Venue & GPS** toggles via **Manage Categories** or inline **`+ Add Category`** inside the New/Edit modal (`editor` role blocked `403`).
- **1-Tap GPS Navigation (`Google Maps` · `Apple Maps` · `GPS App`):** Dedicated **Venue & GPS Navigation** box for **Event**, **Training**, **Committee Meeting**, and venue-enabled custom categories — accepting street addresses or `lat, lng` coordinates, launching Apple Maps on iOS/iPadOS or Google Maps on Android/Desktop, plus explicit `Google Maps`, `Apple Maps`, and `geo:` GPS links across Bell popover, Top Banner, Admin cards, and `/rsvp/:id` (with Open Graph description support).
- **Merged `Activity & Logs` (`/admin/activity`):** Combined **Visitor Log** and **Audit Log** under one sidebar tab with top sub-tabs (`Visitor Log | Audit Log`) and redirects from `/admin/visitors` and `/admin/audit-log`.

---

## Pre-Production / Synology NAS Upgrade Notes
- **No DB copy required:** On startup, `server/src/db.ts` automatically migrates existing SQLite databases in place (adds `announcement_categories`, adds `venue` + `venue_address`, and removes the legacy hardcoded 4-category `CHECK` constraint while preserving all rows and `event_rsvps` foreign keys).
- **Build & Push Synology-Compatible Image:**
  ```bash
  docker buildx build --platform linux/amd64 --provenance=false --sbom=false \
    -t <your-registry>/hunanweb:v0.7.0 -t <your-registry>/hunanweb:latest --push .
  ```
- **Deploy on NAS:**
  ```bash
  docker-compose pull && docker-compose up -d
  ```

---

## Verification Status (`v0.7.0`)
- **Automated Test Suite (`npm test`):** `15 / 15` passing across `api.test.ts`, `association.test.ts`, and `seed.test.ts`.
- **Production Build (`npm run build`):** Server TypeScript (`tsc`) and Client Vite (`tsc -b && vite build`) pass with `0` errors.
- **Live Browser Verification (Edge):** `0` console/page errors and `0px` horizontal overflow across `/`, `/rsvp/4`, `/admin/events-notices`, `/admin/activity`, and `/admin/docs` at `390px`, `1024px`, and `1440px` viewports.
