# Release Notes — Western Canada Hunan Association (`v0.6.8`)

**Release Date:** 2026-12-29  
**Version:** `v0.6.8`  
**Repository:** `marcuz-apl/hunanweb` (**Private**)  
**Runtime:** Node.js `24+` (native `node:sqlite` + `process.loadEnvFile`) · Default Port `4060`

---

## Executive Summary

Release **`v0.6.8`** rounds out the **Western Canada Hunan Association (加西湖南同乡会)** bilingual community portal and **HAWC CMS Studio** with full operational observability, event coordination, and social-sharing readiness. Building on `v0.6.2`'s 3-tier RBAC and dynamic email allocation, this release introduces the **Visitor Log** (GeoIP Country/Province tracking, Top Locations breakdown, `Views` counts, `0s`-stay cleanup, and CSV export), **Dynamic WeChat / WhatsApp Open Graph Cards** + automatic **`/robots.txt` & `/sitemap.xml`**, **One-Click SQLite DB Backup** (`VACUUM INTO`), an immutable **Admin Audit Log**, a bilingual **Event RSVP Sign-Up Sheet** (with **WhatsApp ID**, live capacity enforcement, Admin roster/CSV export, and a crimson **`RSVP`** header pill), a compact single-icon **`EN / 中文`** language toggle, and a `1024px` tablet header responsiveness fix.

---

## Highlights Included in `v0.6.8`

### Event RSVP Sign-Up Sheet & Crimson Header `RSVP` Indicator (`v0.6.5`–`v0.6.8`)
- **Announcement-Linked Event Registration (`/rsvp/:id`):** Toggle **Enable Event RSVP** (and optional guest capacity) on any public Announcement to publish a dedicated bilingual sign-up sheet with Name, Party Size, **WeChat ID**, **WhatsApp ID**, **Email**, **Phone**, and Notes, live attendee count, and `409` capacity protection.
- **Header Crimson `RSVP` (`报名`) Pill:** Whenever an active public event has RSVP enabled (until its expiry date), a crimson **`RSVP`** badge appears right before the Header Bell and opens/scrolls directly to the RSVP flow.
- **Admin Attendee Roster & CSV Export:** View live headcounts, inspect guest details (including WeChat & WhatsApp IDs), remove entries, or download an Excel-ready UTF-8 CSV from **Admin Panel → Announcements**.

### Visitor Log & Community Reach Analytics (`v0.6.3`, `v0.6.5`)
- **Zero-Cookie Public Session Tracking:** Lightweight `PublicShell`-only tracker (`sessionStorage` + `15s` heartbeat + `navigator.sendBeacon`) with proxy-aware IP detection (`CF-Connecting-IP`, `X-Forwarded-For`, `X-Real-IP`) and 30-day cached Country & State/Province GeoIP lookups.
- **Admin Panel → Visitor Log (`/admin/visitors`, `admin` only):** Features inline `← Prev Page X of Y Next →`, **Delete records of 0s stay**, **Export CSV**, and Search on the title row; 4-card reach summary; clickable **Top Locations** breakdown pills; and a 10-row table with single-line `Visited At` timestamps and dedicated per-session `Views` counts.

### Dynamic WeChat / WhatsApp Open Graph Cards, `/robots.txt` & `/sitemap.xml` (`v0.6.4`)
- **Rich Link Previews:** Server-side HTML meta injection (`server/src/seo.ts`) renders post/page/RSVP titles, excerpts, and cover images automatically when links are shared in **WeChat**, **WhatsApp**, **Facebook**, **iMessage**, or **X**.
- **Domain-Agnostic SEO:** `/robots.txt`, `/sitemap.xml`, and canonical URLs derive the active scheme and host dynamically from `Host` / `X-Forwarded-Proto` — automatically adapting when switching between `hunan.alfazen.org`, `hunan.ca`, or any future domain. `/admin` and `/page/council` remain excluded and `noindex`.

### One-Click SQLite Database Backup & Admin Audit Log (`v0.6.4`)
- **Hot-Safe DB Backup (`Site Settings → Database Backup`):** Primary `admin` and `sitemgr` can download a clean, compacted SQLite snapshot (`VACUUM INTO`) in one click without stopping the server or SSHing into the NAS.
- **Admin Audit Log (`/admin/audit-log`):** Records every admin mutation (sign-in/out, MFA & account changes, posts/pages, settings, registrations, announcements, RSVP management, visitor purges, and DB backups) with actor/action filtering.

### Header Ergonomics & Full-Width Admin Docs (`v0.6.3`, `v0.6.7`, `v0.6.8`)
- **Single-Icon Language Toggle:** Replaced the two-button `EN | 中文` control in the Header with a compact `🌐 EN / 中文` cycling button to keep the navigation bar uncluttered alongside the `RSVP` pill and `Bell`.
- **Tablet `1024px` Overflow Fix (`v0.6.8`):** Tightened `lg:` desktop Header sizing so the brand mark, navigation links, crimson `RSVP` pill, Bell, Search, and Language toggle fit cleanly with `0px` horizontal overflow across `390px`, `1024px`, and `1440px` viewports in both EN and 中文.
- **Admin Docs Polish:** Widened Admin Docs Cards 7 & 8 to full page width for visual consistency across the entire operations handbook.

---

## Pre-Production Deployment Checklist (Synology NAS / Cloud Host)

1. **Prepare 4 host items:** `docker-compose.yml` (from `docker-compose.synology.yml`), `.env` (from `.env.example`), `./data/hunanweb.db`, and `./media/` (`images/`, `video/`, `docs/drive/`).
2. **Build & Push Synology-Compatible Image:**
   ```bash
   docker buildx build --platform linux/amd64 --provenance=false --sbom=false \
     -t <your-registry>/hunanweb:v0.6.8 -t <your-registry>/hunanweb:latest --push .
   ```
3. **Launch on Host:**
   ```bash
   docker-compose pull && docker-compose up -d
   ```
4. **Rotate Default Credentials & Enforce MFA:** Sign into `/admin/security` as `admin`, rotate passwords for `admin`, `sitemgr`, and `editor`, enroll TOTP 2FA (save the 8 recovery codes offline), and click **Force MFA** on `sitemgr` and `editor`.
5. **Confirm Email Allocation:** In `/admin/settings`, verify `hunanasso@gmail.com` is active while on `hunan.alfazen.org` (or switch back to `info@hunan.ca` / `finance@hunan.ca` with one click when ready).

---

## Verification Status (`v0.6.8`)
- **Automated Test Suite (`npm test`):** `14 / 14` passing across `api.test.ts`, `association.test.ts`, and `seed.test.ts` (covering Visitor Log + Top Locations + CSV, Dynamic OG/robots/sitemap, `VACUUM INTO` DB Backup, Admin Audit Log, Event RSVP + WhatsApp ID + capacity guard, 3-tier `editor` RBAC, TOTP MFA, Announcements, Registrations, Messages, and Seeder).
- **Production Build (`npm run build`):** Server TypeScript (`tsc`) and Client Vite (`tsc -b && vite build`) pass with `0` errors.
- **Live Browser Verification (Edge):** `0` console/page errors and `0` horizontal overflows across `390px`, `1024px`, and `1440px` viewports in both EN and 中文 (including active crimson `RSVP` pill, single-icon language toggle, `/rsvp/:id`, and Admin Studio).
- **SQLite Integrity:** `PRAGMA integrity_check` returns `ok` on checkpointed `data/hunanweb.db`.
