# Release Notes — Western Canada Hunan Association (`v0.5.7`)

**Release Date:** 2026-12-28  
**Version:** `v0.5.7`  
**Repository:** `marcuz-apl/hunanweb` (**Private**)  
**Runtime:** Node.js `24+` (native `node:sqlite` + `process.loadEnvFile`) · Default Port `4060`

---

## Executive Summary

Release **`v0.5.7`** marks a complete, production-ready milestone for the **Western Canada Hunan Association (加西湖南同乡会)** bilingual community portal and CMS Admin Studio. The platform replaces the legacy WordPress site with a fast, self-hosted full-stack application featuring bilingual `EN / 中文` navigation, a protected Council Committee document portal with inline Office/PDF/XFA previewing, a full-featured Admin CMS with TOTP MFA and Markdown editing, an Announcements & Notifier system, Docker `SIGTERM` graceful shutdown, and an archived/curated local media library.

---

## Highlights Included in `v0.5.7`

### Public Community Portal (`/`)
- **Bilingual `EN / 中文` Experience:** Instant language toggle persisted in `localStorage`, single-row fluid desktop Hero slideshow, asymmetric Latest Stories grid, Community Events & Training showcases, and `⌘K` bilingual instant search (SQLite FTS5 + CJK matching).
- **Header Announcements Notifier & Optional Top Banner:** Circular Bell icon with crimson unread badge (`localStorage`-tracked), rich bilingual popover (Events, Training, Committee Meetings, Notices), optional auto-expiry schedules, and dismissible urgent **Top Banner**—with strict **`Council Only`** privacy isolation for internal committee meetings.
- **Community Media Theater (`/gallery`):** 450 curated, deduplicated photos and 22 standardized H.264 `.mp4` videos with posters, Lightbox viewer, theater-width Video modal, and `All` / `In Stories` / `Unquoted Archive` filters.
- **6 Interactive Association Pages:** **Who We Are**, **Join Us** (online member registration), **Support Us** (with editable Donor Honor Roll), **Partners**, **Council Committee** (historical term cards), and **Council Portal** (auth-gated internal society archive with server-assisted inline previewing for standard PDF, Adobe LiveCycle XFA `REG3185` forms, DOCX, XLSX/XLS/CSV, TXT, images, and MP4).
- **Contact Us Section (`/#contact`):** Bilingual form + Calgary map card backed by SQLite inbox and optional **Resend** / **Google App Mail** forwarding to `info@hunan.ca`.

### CMS Admin Studio (`/admin`)
- **3-Mode Post & Page Editor:** Switch seamlessly between **Visual (TipTap WYSIWYG)**, full **GitHub-Flavored Markdown** (with toolbar, Media Library insert, and live Split Preview), and **Raw HTML**, paired with a collapsible vertical **Publishing** rail (`+494px` editor width) and 4-digit year auto-advancing date/time pickers.
- **Visual Bilingual Page Config & Drag-and-Drop Reordering:** Reorder live Header **Association ▾** items by dragging rows and edit Association pages (including embedded **Council Cards**) through structured bilingual forms—no raw HTML required.
- **Association Member Registrations (`/admin/registrations`):** Tracks `YYYYNNN` **Membership ID**, `Member`, `Email`, `Phone#`, `WeChat`, `WhatsApp`, `Hometown`, `Fee` (`Paid`/`Unpaid`/`Volunteer`), and `Status` (`Registered`/`Pending`/`Observer`), pre-populated with all 63 historical 2018-02-02 records plus **+ Add Member** and **Export CSV**.
- **Security & MFA (`/admin/security`):** Primary `admin` + `sitemgr` + custom admin-role account creation/deletion, RFC 6238 TOTP Authenticator 2FA + 8 recovery codes, **Force MFA**, always-visible **Revoke 2FA**, non-destructive **Session Expired** banner (`Sign In (New Tab)`), and host CLI lockout recovery scripts.
- **Built-in Admin Docs (`/admin/docs`):** In-app handbook + offline [docs/ADMIN_GUIDE.md](./ADMIN_GUIDE.md).

---

## Pre-Production Deployment Checklist

Before deploying `v0.5.7` to your live server:
1. **Configure `.env`:** Copy `.env.example` → `.env` and set `HOST` (`0.0.0.0` if behind Nginx/Caddy/Cloudflare Tunnel), `PORT=4060`, and optional Resend / Google App Mail credentials.
2. **Rotate Default Passwords & Enroll 2FA:** Sign into `/admin/security` as `admin`, change the passwords for `admin` and `sitemgr`, enroll an authenticator app (save the 8 recovery codes offline), and click **Force MFA** on `sitemgr` and any other admin accounts.
3. **Verify Council Portal Access:** Open `/admin/council-access` to verify the authorized Council member emails, optional passcode, and storage mode (`Local Only`, `Parallel`, or `Google Drive Only`).
4. **Mount/Copy Private Host Media:** Ensure host-only gitignored folders `./media/video/` (22 HD videos + posters) and `./media/docs/drive/` (private society filings, including `0_Admin/Member_Sheet_2018-02-02.png`) are present on the target host and included in regular backups.
5. **Deploy via Node 24 or Docker:**
   ```bash
   # Option A — Docker (recommended)
   docker compose up -d --build

   # Option B — Native Node.js 24+
   npm run install:all
   npm run build
   npm start
   ```

---

## Verification Status (`v0.5.7`)
- **Automated Test Suite (`npm test`):** `10 / 10` passing across `api.test.ts`, `association.test.ts`, and `seed.test.ts` (zero leftover temp files).
- **Database Integrity:** `0` broken media or post links across `484` media records and `124` posts/pages (`63` member registration records loaded).
- **Live Browser Verification (Edge):** `0` console/page errors and `0` horizontal overflows across `390px`, `1024px`, `1280px`, `1440px`, and `1920px` viewports; verified Bell Notifier, Top Banner, `Council Only` isolation, Markdown Split Preview, collapsible Publishing rail, and 4-digit year auto-advance.

---

For the full version-by-version history, see [CHANGELOG.md](../CHANGELOG.md). For day-to-day administration and emergency recovery commands, see [docs/ADMIN_GUIDE.md](./ADMIN_GUIDE.md).
