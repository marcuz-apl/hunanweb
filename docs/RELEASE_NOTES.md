# Release Notes — Western Canada Hunan Association (`v0.6.2`)

**Release Date:** 2026-12-28  
**Version:** `v0.6.2`  
**Repository:** `marcuz-apl/hunanweb` (**Private**)  
**Runtime:** Node.js `24+` (native `node:sqlite` + `process.loadEnvFile`) · Default Port `4060`

---

## Executive Summary

Release **`v0.6.2`** delivers a production-ready, self-hosted bilingual community portal and CMS Admin Studio for the **Western Canada Hunan Association (加西湖南同乡会)**, ready for subdomain deployment (`hunan.alfazen.org`) on Synology NAS or any cloud host. This release introduces **3-tier Role-Based Access Control** (`admin`, `sitemgr`, and scoped day-to-day **`editor`**), **Dynamic Official Email Allocation** (1-click switching between `hunanasso@gmail.com` and `@hunan.ca` across every public and admin surface), the bilingual **About Portal** modal, a refined **HAWC CMS Studio** layout, Synology NAS pull-only Docker tooling, and 100% verified media & RBAC hygiene.

---

## Highlights Included in `v0.6.2`

### 3-Tier Role-Based Access Control (`admin` / `sitemgr` / `editor`)
- **`admin` (Primary Administrator):** Full CMS access plus exclusive account governance (create/delete `admin` or `editor` accounts, **Force MFA**, **Revoke 2FA**, **Reset Password**) and full-width host CLI recovery reference.
- **`sitemgr` (Site Manager · `admin` role):** Full CMS & operations access (including Site Settings, Member Registrations, Contact Messages, Council Access, Internal Archive🔒, and Admin Docs); manages own password, 2FA, and sessions.
- **`editor` (Content Editor · `editor` role):** Auto-seeded and strictly scoped to day-to-day content operations (**Dashboard**, **Posts**, **Pages**, **Categories & Tags**, **Media Library**, **Public Announcements**, and own password/2FA). Blocked (`403` / `401`) from Site Settings, Member Registrations, Contact Messages, Council Access, `Council Only` announcements, the `council` page, Internal Archive documents (`/media/docs/*`), and Admin Docs.
- Full 3-role comparison matrix documented in both **Admin Panel → Admin Docs** and [docs/ADMIN_GUIDE.md](./ADMIN_GUIDE.md).

### Dynamic Official Email Allocation & Subdomain Readiness
- **Admin Panel → Site Settings → Official Email Allocation** (under the **General** card) dynamically controls `contact_email` and `finance_email` site-wide with 1-click presets (`Use hunanasso@gmail.com` / `Restore @hunan.ca`).
- Propagates live to Footer, Contact Us, About Portal, Join Us (including post-submission EN/ZH confirmations), Support Us, Partners, Admin Docs, and legacy post/page HTML bodies.

### Public Community Portal (`/`)
- **Bilingual `EN / 中文` Experience:** Instant language switcher, Header **Announcements Bell** notifier + optional dismissible **Top Banner** (with `Council Only` isolation), single-row desktop Hero slideshow, Community Media Theater (`/gallery`), and bilingual `⌘K` instant search.
- **About Portal Modal (`ⓘ About`):** Compact bilingual portal summary showing live `VERSION`, archive metrics, separate **Society** & **Registry** (`Alberta Societies Act · #5021045017`) rows, cloud-agnostic platform stack, Apache 2.0 license link, and live contact email — flush-aligned on desktop (`564px`, `0.0px` edge delta) and cleanly clamped on `390px` mobile.
- **6 Structured Association Pages:** **Who We Are**, **Join Us**, **Support Us**, **Partners**, **Council Directory** (`理事会名录`), and **Internal Archive 🔒** (`内部档案`, with inline previewer for PDF/XFA `REG3185`, DOCX, XLSX/XLS/CSV, TXT, images, and MP4).

### CMS Admin Studio (`/admin`)
- **Clean Studio Ergonomics:** Content/Operations sidebar divider, **View Live Site** & **Sign Out** anchored right below **Admin Docs** (never pushed off-screen on long pages), full-width 1-line minimal Admin footer, inline `Prev / Page X of Y / Next` pagination next to Search in both **Posts** and **Media Library** (2-row / 12-item grid), and default-expanded **Message Delivery & Email Forwarding Backup** in **Messages**.
- **3-Mode Editor + Collapsible Publishing Rail:** Visual (TipTap WYSIWYG), full GitHub-Flavored Markdown with live Split Preview, and Raw HTML, plus 4-digit year auto-advancing date/time pickers.
- **100% Verified Media Integrity:** `450` photos + `1` public PDF + `22 / 22` HD videos quoted in posts (including `2018_summer_gathering_at_bowness_park.mp4` in Post `#1042` with original 2018 timestamps preserved) + `119` private files strictly isolated under `./media/docs/drive/`, with zero broken links.

---

## Pre-Production Deployment Checklist (Synology NAS / Cloud Host)

1. **Prepare 4 host items:** `docker-compose.yml` (from `docker-compose.synology.yml`), `.env` (from `.env.example`), `./data/hunanweb.db`, and `./media/` (`images/`, `video/`, `docs/drive/`).
2. **Build & Push Synology-Compatible Image:**
   ```bash
   docker buildx build --platform linux/amd64 --provenance=false --sbom=false \
     -t <your-registry>/hunanweb:v0.6.2 -t <your-registry>/hunanweb:latest --push .
   ```
3. **Launch on Host:**
   ```bash
   docker-compose pull && docker-compose up -d
   ```
4. **Rotate Default Credentials & Enforce MFA:** Sign into `/admin/security` as `admin`, rotate passwords for `admin`, `sitemgr`, and `editor`, enroll TOTP 2FA (save the 8 recovery codes offline), and click **Force MFA** on `sitemgr` and `editor`.
5. **Confirm Email Allocation:** In `/admin/settings`, verify `hunanasso@gmail.com` is active while on `hunan.alfazen.org` (or switch back to `info@hunan.ca` / `finance@hunan.ca` with one click when ready).

---

## Verification Status (`v0.6.2`)
- **Automated Test Suite (`npm test`):** `11 / 11` passing across `api.test.ts`, `association.test.ts`, and `seed.test.ts` (covering 3-tier `editor` RBAC, `council` page guard, TOTP MFA, Announcements, Registrations, Messages, and Seeder).
- **Production Build (`npm run build`):** Server TypeScript (`tsc`) and Client Vite (`tsc -b && vite build`) pass with `0` errors.
- **Live Browser Verification (Edge):** `0` console/page errors and `0` horizontal overflows across `390px`, `1024px`, and `1440px` viewports (including the responsive About Portal modal).
- **Media Audit:** `0` broken references, `0` missing files, `22 / 22` videos quoted in posts, `473` public media items in Media Library, and `119` private Council files isolated in `./media/docs/drive/`.
