# Release Notes — Western Canada Hunan Association (`v0.9.0`)

**Release Date:** 2026-12-31  
**Version:** `v0.9.0`  
**Repository:** `marcuz-apl/hunanweb` (**Private**)  
**Runtime:** Node.js `24+` (native `node:sqlite` + `process.loadEnvFile`) · Default Port `6010`

---

## Executive Summary

Release **`v0.9.0`** delivers a complete event-day & membership operations upgrade: the **`eventmgr`** (**Event Manager**) role with **Media File Ownership**, **Venue Door Check-In QR** (`/checkin/:id`) with live 4s auto-refresh and smart guest-count adjustment, a dedicated **Non-Member Guests Directory** with 1-click **Promote to Member**, automatic **Member Tier `1` / `2`** classification, **HAWC Digital Membership Card QR**, **Batch Member Reminders**, **Configurable Rolling SQLite Backups**, and default port **`6010`**.

---

## Highlights Included in `v0.9.0` (`v0.8.7`–`v0.9.0`)

- **`eventmgr` Role & Media Ownership (`Admin → Security`, `Media Library`):** Create multiple **Event Manager** accounts scoped strictly to **Dashboard**, **Events, Notices & Polls** (Public events, RSVPs, `Door Check-In QR`), **Media Library** (upload & manage **own** files only; `editor`/`admin` can rename/delete all), and own **Security** — blocked `403` from Posts, Pages, Taxonomies, Registrations, Guests, Settings, and `Council Only` content.
- **Venue Door Check-In QR & Live Monitor (`/checkin/:id`):** Printable `600×600` PNG **Door Check-In QR** button on every RSVP-enabled event row, guest self check-in with automatic arriving guest-count adjustment (`previousGuests -> finalGuests`) and `member_registrations` cross-ID bridging, persistent `X`-only modal with 4s **`Live`** auto-refresh, and newest check-ins sorted to top.
- **Non-Member Guests Directory (`Admin → Registrations → Guests`):** Automatically records non-member RSVP/check-in guests into a separate `guests` table (with one-time `event_rsvps` backfill) and supports 1-click **Promote to Member**.
- **Automatic Member Tier `1` / `2`:** `paid` and `volunteer` members are automatically classified as **Tier `1`**, unpaid (`pending`) as **Tier `2`**, with a compact `1` / `2` column, filter, and CSV export.
- **Digital Member Card QR & Batch Reminders:** Verified members see their **HAWC Digital Member Card** + downloadable PNG QR on `/page/members`, and admins can batch-email 1-click update/renewal links to filtered members.
- **Configurable Rolling SQLite Backups (`./data/backups/`):** Schedule automatic `VACUUM INTO` snapshots (`off` / `6h` / `12h` / `daily` / `weekly`, last 7 kept), download or delete snapshots in **Site Settings**, and follow the emergency restore steps in **Admin Docs** / `docs/ADMIN_GUIDE.md`.
- **Port `6010` & Unified Banner:** Default server port switched to `6010`, and `public/hawc_banner.png?v=2` unified across both the landing page and Admin Panel.

---

## Pre-Production / Synology NAS Upgrade Notes
- **Update port to `6010`:** Ensure your NAS `.env` and `docker-compose.yml` map port `6010:6010` (and update your Cloudflare Tunnel / reverse proxy target to port `6010`).
- **No DB copy required:** Existing NAS databases upgrade automatically on startup (`guests`, `tier`, `uploaded_by`, and `guests_backfilled_v1`).
- **Build & Push Synology-Compatible Image:**
  ```bash
  docker buildx build --platform linux/amd64 --provenance=false --sbom=false \
    -t <your-registry>/hunanweb:v0.9.0 -t <your-registry>/hunanweb:latest --push .
  ```

---

## Verification Status (`v0.9.0`)
- **Automated Test Suite (`npm test`):** `20` / `20` passing across `3` suites (`0` failures), covering `eventmgr` RBAC + Media Ownership, Member Tiers, Guests directory & promotion, Door Check-In QR + guest-count adjustment + member bridging, Digital Member Card QR, Batch Reminders, and Rolling SQLite Backups.
- **Production Build (`npm run build`):** Server (`tsc`) and Client (`tsc -b && vite build`) pass with `0` errors.
