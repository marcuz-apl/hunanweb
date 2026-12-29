# Release Notes — Western Canada Hunan Association (`v0.7.1`)

**Release Date:** 2026-12-29  
**Version:** `v0.7.1`  
**Repository:** `marcuz-apl/hunanweb` (**Private**)  
**Runtime:** Node.js `24+` (native `node:sqlite` + `process.loadEnvFile`) · Default Port `4060`

---

## Executive Summary

Release **`v0.7.1`** introduces full **Community & Council-Only Polls** integrated directly into **Admin Panel → Events & Notices (`Events & Notices | Polls`)**, supporting **web voting**, **live embedded poll posts (`[[poll:ID]]`) with real-time ticking deadline countdowns**, **1-click Email Ballots** (via Resend / Google App Mail), and **WeChat / WhatsApp 1-click personal ballots + group QR codes** (working even without SMTP configured).

---

## Highlights Included in `v0.7.1`

### Public & Council-Only Polls (`/poll/:id` & `/admin/events-notices?tab=polls`)
- **Two Audiences, One Clean Studio:** Create bilingual single-choice or multi-choice **Public Polls** (for community events, workshops, and feedback) or **Council-Only Private Polls** (restricted to logged-in Admins and authorized Council Access emails, enforcing 1 vote per member with an optional **Anonymous Council Ballot** toggle).
- **Zero Sidebar Bloat:** Lives cleanly as the second top sub-tab inside **`Events & Notices`** (`Events & Notices | Polls`) — preserving the readable, above-the-fold Admin sidebar and sticky footer. Active polls also surface automatically inside the Header **Events & Notices Bell**.

### Live Embedded Poll Posts (`[[poll:ID]]`) + Ticking Deadline Countdown
- **1-Click "Create Post":** Publish a bilingual community story with an auto-generated editorial cover and `[[poll:ID]]` embedded right inside the article (or copy `[[poll:ID]]` into any existing post).
- **Real-Time Results & Countdown:** Readers can vote directly inside the post (or on `/poll/:id`), watch a **live 1-second deadline countdown** (`Closes in 2d 05h 18m 42s` / `距离截止还有 ...`), and see horizontal result bars refresh automatically every 15 seconds (and on demand).

### Multi-Channel 1-Click Ballots (Email, WeChat & WhatsApp) + QR Codes
- **WeChat / WhatsApp Group Share + QR Code:** 1-click copy bilingual group invite message, direct **Share on WhatsApp (`wa.me`)**, dynamic Open Graph preview cards (`/poll/:id`), and downloadable **SVG QR Code** (`/api/public/polls/:id/qr.svg`) ready for WeChat groups or posters.
- **WeChat / WhatsApp Personal Ballots (Council — No SMTP Required):** Track who has **Voted ✓** vs **Pending** (without revealing secret votes), and generate each member's unique authenticated 1-click ballot link to paste into **WeChat DM** or launch in **WhatsApp ↗**.
- **1-Click Batch Email Ballots:** Send bilingual HTML emails with clickable option buttons (`?ballot=<token>&pick=<optionId>`) via configured **Resend** or **Google App Mail** to **All Council Members**, **Registered Members**, or custom email lists (scanner-safe 1-tap confirmation; skips members who already voted).
- **CSV Export:** Export option totals (and named voter breakdowns for non-anonymous Council polls) via `/api/admin/polls/:id/results.csv`.

---

## Pre-Production / Synology NAS Upgrade Notes
- **No DB copy required:** On startup, `server/src/db.ts` creates `polls`, `poll_options`, `poll_votes`, and `poll_ballots` automatically via `CREATE TABLE IF NOT EXISTS` with zero impact on existing NAS data.
- **Build & Push Synology-Compatible Image:**
  ```bash
  docker buildx build --platform linux/amd64 --provenance=false --sbom=false \
    -t <your-registry>/hunanweb:v0.7.1 -t <your-registry>/hunanweb:latest --push .
  ```
- **Deploy on NAS:**
  ```bash
  docker-compose pull && docker-compose up -d
  ```

---

## Verification Status (`v0.7.1`)
- **Automated Test Suite (`npm test`):** `16 / 16` passing across `api.test.ts`, `association.test.ts`, and `seed.test.ts` (including Public & Council-Only Polls, duplicate-vote `409`, 1-click WeChat/WhatsApp personal ballot voting, QR SVG, 1-click Create Live Poll Post with `[[poll:ID]]`, `editor` `403` RBAC guard, and CSV export).
- **Production Build (`npm run build`):** Server TypeScript (`tsc`) and Client Vite (`tsc -b && vite build`) pass with `0` errors.
- **Live Browser Verification (Edge):** Verified `/admin/events-notices?tab=polls`, `/poll/:id` with live countdown, embedded `[[poll:ID]]` inside Posts, and `0` console/overflow issues across `390px`, `1024px`, and `1440px`.
