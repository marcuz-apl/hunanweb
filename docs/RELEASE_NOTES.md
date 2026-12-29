# Release Notes — Western Canada Hunan Association (`v0.6.9`)

**Release Date:** 2026-12-29  
**Version:** `v0.6.9`  
**Repository:** `marcuz-apl/hunanweb` (**Private**)  
**Runtime:** Node.js `24+` (native `node:sqlite` + `process.loadEnvFile`) · Default Port `4060`

---

## Executive Summary

Release **`v0.6.9`** upgrades the community notifier into **`Events & Notices` (`活动与公告`)** with **Admin-managed custom bilingual categories**, **clickable Venue & GPS Navigation** (launching **Google Maps**, **Apple Maps**, or native **`geo:` GPS apps** in one tap), unified internal `/events-notices` URLs & REST APIs, and a **compact Admin Studio sidebar** featuring a merged **`Activity & Logs`** workspace (**Visitor Log** | **Audit Log**) so every navigation item, **Live Site**, **Sign Out**, and the **Footer** remain visible above the fold without scrolling.

---

## Highlights Included in `v0.6.9`

### `Events & Notices` (`活动与公告`) + Custom Categories
- **Full Rebrand & API Alignment:** Updated UI labels, Bell popover (`Events & Notices` / `活动与公告`), Admin sidebar (`/admin/events-notices`), and REST endpoints (`/api/public/events-notices`, `/api/admin/events-notices`, `/api/admin/events-notices/categories`), with seamless automatic database migration and legacy route redirect (`/admin/announcements` → `/admin/events-notices`).
- **Admin Custom Categories:** Primary `admin` and `sitemgr` can create custom bilingual categories (e.g., *Sports & Recreation / 文体活动*, *Volunteering / 义工招募*, *Gala / 晚会*) with custom badge colors and an optional **Venue & GPS** toggle — either from **Manage Categories** or inline via **+ Add Category** inside the New/Edit modal. Built-in system categories (`Event`, `Training`, `Committee Meeting`, `Notice`) are protected from deletion; deleting a custom category cleanly reassigns its entries to `Notice`.

### Venue & Cross-Platform GPS Navigation (`Google Maps` · `Apple Maps` · `GPS App`)
- **Dedicated Venue & GPS Box:** Automatically appears for **Event**, **Training**, **Committee Meeting**, and any custom category with Venue enabled — accepting both street addresses (e.g., `8900 48 Ave NW, Calgary, AB`) and GPS coordinates (`51.0972, -114.2185`), with a live clickable preview inside the Admin modal.
- **Smart 1-Tap Navigation:** Clicking a venue opens **Apple Maps** on iOS/iPadOS and **Google Maps** on Android/Desktop by default, plus explicit **`Google Maps`**, **`Apple Maps`**, and **`GPS App` (`geo:`)** links across the Header Bell popover, Top Banner, Admin cards, and the `/rsvp/:id` Event RSVP Location Card (also reflected in WeChat/WhatsApp Open Graph previews).

### Compact Admin Sidebar & Merged `Activity & Logs`
- **Above-the-Fold Sidebar Ergonomics:** Tightened sidebar item height and placed **`Live Site ↗`** and **`Sign Out`** side-by-side on one compact action row so all navigation items, Sign Out, and the Admin footer remain visible without vertical scrolling on standard laptop displays.
- **Merged `Activity & Logs` (`/admin/activity`):** Combined **Visitor Log** and **Audit Log** under one sidebar tab with top sub-tabs (`Visitor Log | Audit Log`) and automatic redirects from `/admin/visitors` and `/admin/audit-log`.

---

## Pre-Production / Synology NAS Upgrade Notes
- **No DB copy required:** On startup, `server/src/db.ts` automatically migrates existing SQLite databases in place (adds `announcement_categories`, adds `venue` + `venue_address`, and removes the old hardcoded 4-category `CHECK` constraint while preserving all rows and `event_rsvps` foreign keys).
- **Build & Push Synology-Compatible Image:**
  ```bash
  docker buildx build --platform linux/amd64 --provenance=false --sbom=false \
    -t <your-registry>/hunanweb:v0.6.9 -t <your-registry>/hunanweb:latest --push .
  ```
- **Deploy on NAS:**
  ```bash
  docker-compose pull && docker-compose up -d
  ```

---

## Verification Status (`v0.6.9`)
- **Automated Test Suite (`npm test`):** `15 / 15` passing across `api.test.ts`, `association.test.ts`, and `seed.test.ts` (including custom category CRUD, duplicate/system protections, `editor` `403` guard, Venue + GPS persistence, `/events-notices` routes, and RSVP capacity checks).
- **Production Build (`npm run build`):** Server TypeScript (`tsc`) and Client Vite (`tsc -b && vite build`) pass with `0` errors.
- **Live Browser Verification (Edge):** Verified `Events & Notices` custom categories, Venue/GPS links, `/rsvp/:id` Location Card, and above-the-fold Admin sidebar (`Activity & Logs` sub-tabs + visible `Sign Out` & footer) with `0` console errors and `0` horizontal overflows.
