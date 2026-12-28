# Changelog — Western Canada Hunan Association (`hunanweb`)

All notable architectural milestones, features, security hardenings, and UI refinements for the **Western Canada Hunan Association (加西湖南同乡会)** bilingual community portal and CMS Admin Studio are documented in this file.

Versioning follows plain semantic `v<Major>.<Minor>.<Patch>` (single-digit `0–9` rollover on `Minor` and `Patch`, synced with the root [VERSION](./VERSION) file).

---

## Semantic Version Progression Matrix

```text
v0.1.0 (Baseline Full-Stack Revival: React + TypeScript + Express + Node 24 SQLite3 + Docker)
  │
  ├─► v0.1.7–v0.1.9 (Feat: EN / 中文 Bilingual Switcher & Association Dropdown Navigation)
  │
  ├─► v0.2.0 (Feat: 6 Interactive Association Pages, Council CRUD, Local Join Us & Council Portal)
  │     │
  │     ├─► v0.2.1–v0.2.4 (Feat: Local/Google Drive Switcher, Contact Us Map + Inbox & 4x HiDPI Assets)
  │     ├─► v0.2.5–v0.2.7 (Feat: Native HAWC Editorial Strip, Masonry Photos & Auto-Generated Covers)
  │     └─► v0.2.8–v0.2.9 (Refactor: Community Media Theater, 22 Standardized MP4s & 505 Renamed Assets)
  │
  ├─► v0.3.0 (Fix: Media Deduplication & Privacy Scrub of 2018 Roster Screenshots)
  │     │
  │     ├─► v0.3.1–v0.3.4 (Feat: Inline Document Preview Modal — PDF/XFA, DOCX, XLSX, CSV, TXT & Video)
  │     ├─► v0.3.5–v0.3.6 (Feat: Widened Admin Studio, Security & TOTP MFA Tab, Lost-Phone 2FA Recovery)
  │     └─► v0.3.7–v0.3.9 (Feat: Posts Inline Filters, Drag-and-Drop Pages & Visual Bilingual Page Editors)
  │
  ├─► v0.4.0 (Feat: Auto-Extending Equal-Height Textareas & Embedded Council Cards in Pages)
  │     │
  │     ├─► v0.4.3–v0.4.4 (Fix: Flush Publishing Sidecar & 1:1 Join Us ↔ Admin Registrations Table)
  │     ├─► v0.4.5–v0.4.6 (Feat: Contact Us SQLite Default + Resend/Gmail Backup with .env Write-Back)
  │     └─► v0.4.7–v0.4.9 (Feat: Primary Admin Force MFA/CLI Scripts, Admin Docs & 18px Community Scale)
  │
  ├─► v0.5.0 (Feat: Admin Account Management, Docker .env Integration & Council Committee Rebrand)
  │     │
  │     ├─► v0.5.2–v0.5.4 (Fix: Single-Row Desktop Hero, Always-Visible Revoke 2FA & Private Repo Tracking)
  │     ├─► v0.5.5–v0.5.7 (Feat: Full GFM Markdown Editor + Live Preview & Collapsible Publishing Rail)
  │     └─► v0.5.8–v0.5.9 (Feat: YYYYNNN Membership ID, 2018 Roster OCR Import & Compact Table Layout)
  │
  └─► v0.6.0 (Fix: Consistent Action Verbs — Observe Button)
        │
        ├─► v0.6.1 (Feat: Announcements & Notifier System — Header Bell, Top Banner & Council Privacy)
        ├─► v0.6.2 (Fix: Non-Destructive Session-Expired Banner with New-Tab Re-Login)
        └─► v0.6.3 (Fix: 4-Digit Year Cap on datetime-local Pickers for Smooth Keyboard Entry)
```

---

## Milestone Change Log Details

### [v0.6.0 – v0.6.3] — 2026-12-28
**Feature & UX Release: Announcements & Notifier System, Session Recovery & Date-Input Polish**
- **Type**: `feat` / `fix` / `admin` / `public-header`
- **Scope**: `server/src/db.ts`, `server/src/routes/association.ts`, `server/tests/association.test.ts`, `client/src/components/AnnouncementBell.tsx`, `client/src/components/Header.tsx`, `client/src/App.tsx`, `client/src/admin/AnnouncementsAdminPage.tsx`, `client/src/admin/AdminLayout.tsx`, `client/src/admin/RegistrationsAdminPage.tsx`, `client/src/admin/PostEditorPage.tsx`, `client/src/lib/api.ts`
- **Key Deliverables**:
  - **Announcements & Notifier System (`v0.6.1`)**: Added SQLite `announcements` table, public/admin REST APIs, and the **Admin Panel → Announcements** studio supporting **Event**, **Training**, **Committee Meeting**, and **Notice** items with bilingual EN/中文 content, optional event-date badges, safe action links, and `starts_at` / `expires_at` auto-scheduling.
  - **Header Bell & Urgent Top Banner (`v0.6.1`)**: Placed a space-efficient Bell notifier with crimson unread count badge (`localStorage`-tracked) right before the Header Search pill, backed by a rich bilingual popover and an optional dismissible **Top Banner** for urgent notices. Verified zero horizontal overflow from `390px` mobile to `1440px+` desktop.
  - **Public vs. Council-Only Privacy (`v0.6.1`)**: `GET /api/public/announcements` enforces `hasCouncilAccess(db, req)` so `Council Only` Committee Meetings are visible exclusively to logged-in Admins and unlocked Council Portal members (verified by automated integration test suite — 10/10 passing).
  - **Admin Ergonomics (`v0.6.0`, `v0.6.2`, `v0.6.3`)**: Standardized Registrations action verb to **Observe**, added a non-destructive amber **Session Expired** banner with **Sign In (New Tab)** on `401` so unsaved drafts are never lost, and capped `datetime-local` inputs (`max="9999-12-31T23:59"`) so Chromium/Edge auto-advances from Year to Month after 4 digits.

---

### [v0.5.0 – v0.5.9] — 2026-12-27 to 2026-12-28
**Feature Release: Full Markdown Editor, Collapsible Publishing Rail, Membership IDs & Private Repo Archival**
- **Type**: `feat` / `fix` / `chore` / `admin`
- **Scope**: `client/src/admin/TipTapEditor.tsx`, `client/src/admin/markdown.ts`, `client/src/admin/PostEditorPage.tsx`, `client/src/admin/RegistrationsAdminPage.tsx`, `client/src/admin/SecurityPage.tsx`, `client/src/pages/HomePage.tsx`, `client/src/components/Header.tsx`, `client/src/components/ContactSection.tsx`, `server/src/sanitize.ts`, `server/src/routes/auth.ts`, `server/src/routes/association.ts`, `docker-compose.yml`, `legacy_wp/`, `data/hunanweb.db`
- **Key Deliverables**:
  - **3-Mode Post & Page Editor (`v0.5.5`)**: Upgraded `TipTapEditor` with **Visual (WYSIWYG)**, **Markdown** (full GitHub-Flavored Markdown via `marked` + `turndown-plugin-gfm`, toolbar helpers, Tab indentation, Media Library insert, and toggleable **Live Split Preview**), and **HTML** source modes; updated backend `sanitizeRichHtml` for code language classes and table alignment.
  - **Collapsible Publishing Sidecar (`v0.5.6`, `v0.5.7`)**: Added an in-place right-edge collapse toggle turning the Publishing sidecar into a slim `45px × 200px` vertical rail (`0.0px` top-bar shift, doubling editor width from `494px` → `988px` at `1440px`).
  - **Membership IDs & 2018 Roster OCR Import (`v0.5.8`, `v0.5.9`)**: Added `membership_id` (`YYYYNNN` auto-incrementing ID before `Member` in UI and CSV export), sharpened and imported all 63 rows from the 2018-02-02 member sheet (35 Paid/Registered, 22 Unpaid/Pending, 6 `N/A` reserved slots), relocated the private source image to auth-gated `media/docs/drive/0_Admin/`, and tightened table widths (`-322px`) for clean desktop fit.
  - **Admin Account Management & Docker `.env` (`v0.5.0`, `v0.5.1`, `v0.5.4`)**: Enabled primary `admin` to create/delete admin-role accounts, kept `Revoke 2FA` permanently discoverable on managed rows, added `.env` loading to `docker-compose.yml`, renamed `Council` → `Council Committee`, kept the desktop Hero title on a single fluid row, fixed `390px` header and `1024px` map card overflows, transitioned the repository to **Private**, and tracked both `legacy_wp/` (with 1,404 rewritten offline links) and checkpointed `data/hunanweb.db`.

---

### [v0.4.0 – v0.4.9] — 2026-12-27
**Feature Release: Security Hardening, Contact Email Backup, Admin Docs & 18px Community Typography**
- **Type**: `feat` / `fix` / `security` / `docs`
- **Scope**: `server/src/mailer.ts`, `server/src/resetPassword.ts`, `server/src/resetMfa.ts`, `server/src/routes/auth.ts`, `client/src/admin/AdminDocsPage.tsx`, `client/src/admin/MessagesAdminPage.tsx`, `client/src/admin/InteractivePageConfigEditor.tsx`, `client/src/index.css`, `docs/ADMIN_GUIDE.md`, `.env.example`
- **Key Deliverables**:
  - **Primary Admin Security Controls & CLI Recovery (`v0.4.7`)**: Enforced primary-`admin`-only controls (`Force MFA`, `Revoke 2FA`, `Reset Password`) with backend `403` isolation, MFA enrollment lockout until enrolled, and host recovery scripts (`npm run admin:reset-password`, `npm run admin:reset-mfa`).
  - **Contact Us SQLite Inbox + Configurable Email Backup (`v0.4.5`, `v0.4.6`)**: Preserved local SQLite storage as the default Contact Us inbox while adding optional **Resend** and **Google App Mail (SMTP)** forwarding to `info@hunan.ca` with **Send Test Email** verification, automatic `.env` write-back sync, and strict secret filtering out of public/settings APIs.
  - **Internal Admin Docs & Community Font Scale (`v0.4.8`, `v0.4.9`)**: Built `/admin/docs` and offline `docs/ADMIN_GUIDE.md` covering security recovery, biennial handover, content workflows, `.env` configuration, official society identity (`5021045017`), and Docker operations; upgraded root typography to `18px` desktop / `16.5px` mobile.
  - **Editor Ergonomics (`v0.4.0`–`v0.4.4`)**: Enabled auto-extending equal-height textareas, embedded **Council Cards** inside `Pages → Council Committee`, aligned the Publishing sidecar `0.0px` flush with `View Live`, and matched Join Us ↔ Admin Registrations columns 1:1.

---

### [v0.3.0 – v0.3.9] — 2026-12-27
**Feature Release: Inline XFA/Office Document Previewer, TOTP MFA & Visual Bilingual Page Editors**
- **Type**: `feat` / `fix` / `security`
- **Scope**: `client/src/components/DocumentPreviewModal.tsx`, `client/src/components/XfaPdfViewer.tsx`, `client/src/admin/SecurityPage.tsx`, `client/src/admin/PostsListPage.tsx`, `client/src/admin/InteractivePageConfigEditor.tsx`, `client/src/lib/pageConfigs.ts`, `server/src/totp.ts`, `server/src/app.ts`
- **Key Deliverables**:
  - **Private Inline Document Previewer + Adobe XFA PDF Viewer (`v0.3.1`–`v0.3.4`)**: Built server-assisted inline previewing for **PDF**, **DOCX** (`mammoth`), **XLSX/XLS/CSV** (sheet tabs via `xlsx`), **TXT**, images, and **MP4** video—plus a lazy-loaded `pdfjs-dist` XFA renderer (`dontFlip: true`) so Service Alberta `REG3185` LiveCycle forms display right-side up in-browser with zero external cloud viewers. Added `Cache-Control: no-cache` on `index.html`.
  - **Admin Security & RFC 6238 TOTP MFA (`v0.3.5`, `v0.3.6`)**: Widened all Admin pages to `max-w-[1600px]`, moved password management to `/admin/security`, seeded `sitemgr`, and implemented QR-code TOTP 2FA with 8 single-use recovery codes and password-confirmed lost-phone revocation.
  - **Structured Visual Page Editors & Drag-and-Drop Reordering (`v0.3.7`–`v0.3.9`)**: Added inline Categories/Status column filters with live facet counts on Posts, drag-and-drop Pages sequence reordering synced to the live Header menu, purged legacy WordPress HTML from built-in Association pages, added structured bilingual visual editors (`posts.page_config_json`), and redesigned **Association Member Registrations** (`Registered` / `Pending` / `Observer` + `+ Add Member`).

---

### [v0.2.0 – v0.2.9] — 2026-12-26 to 2026-12-27
**Feature & Media Release: Association Modules, Contact Us, Native Editorial Engine & Media Standardization**
- **Type**: `feat` / `refactor` / `style`
- **Scope**: `client/src/pages/association/*`, `client/src/components/ContactSection.tsx`, `client/src/pages/GalleryPage.tsx`, `server/src/normalizeHtml.ts`, `server/src/coverGenerator.ts`, `media/`
- **Key Deliverables**:
  - **6 Interactive Association Pages (`v0.2.0`, `v0.2.1`)**: Built custom bilingual views for **Who We Are**, **Council Committee** (term cards CRUD), **Join Us** (local registration form), **Support Us**, **Partners**, and auth-gated **Council Portal** with Local / Parallel / Google Drive document archive switcher.
  - **Contact Us & HiDPI Identity (`v0.2.2`–`v0.2.4`)**: Added Landing Page Contact Us section (form + Calgary Google Map) backed by Admin Messages inbox, 3-column compact footer with dynamic copyright year, and 3×/4× HiDPI `hawc_banner.png` & `hawc_icon.png`.
  - **Native HAWC Editorial Edition & Auto Covers (`v0.2.5`–`v0.2.7`)**: Stripped all legacy WordPress/Jetpack/Swiper markup into native responsive masonry photo flows, widened story pages (`max-w-[1200px]`), swapped Newer/Older story navigation, enlarged theater video modals, and implemented automatic YouTube HD snapshots + warm editorial SVG covers for photo-less posts.
  - **Community Media Theater & Asset Deduplication (`v0.2.8`–`v0.3.0`)**: Renamed Gallery to **Community Media Theater** (`All` / `In Stories` / `Unquoted Archive` filters), standardized all 22 unique H.264 `.mp4` videos & posters into `media/video/YYYY/MM/`, renamed 505 images/docs to descriptive `snake_case`, removed 45+ exact/visual duplicate images and 2018 roster screenshots from public media.

---

### [v0.1.0 – v0.1.9] — 2026-12-26
**Initial Revival: Full-Stack Bilingual Community Portal, SQLite3 Archive Seeder & Docker Packaging**
- **Type**: `feat` / `chore`
- **Scope**: `server/`, `client/`, `Dockerfile`, `docker-compose.yml`, `raw/`
- **Key Deliverables**:
  - **Portable Full-Stack Architecture (`v0.1.0`–`v0.1.3`)**: Migrated `hunanweb.wordpress.com` into a self-contained **React 19 + TypeScript + Tailwind CSS v4 + Express + Node 24 native `node:sqlite`** portal (FTS5 bilingual search, WAL mode, zero native C++ build deps) running on port `4060`, with multi-stage `node:24-alpine` Docker packaging.
  - **Editorial Public Portal & Bilingual Switcher (`v0.1.2`, `v0.1.7`–`v0.1.9`)**: Built full-bleed bright daytime Ken Burns slideshow hero, warm sandstone Community Video Archive, persisted **EN / 中文** language toggle, `⌘K` instant search modal, and organized **Association ▾** header dropdown.
  - **CMS Admin Studio (`v0.1.0`, `v0.1.4`–`v0.1.6`)**: Built `scrypt` + `HttpOnly` cookie auth, Dashboard analytics, paginated Posts & Pages manager (preserving filters/page on editor return), TipTap editor, Media Library uploads, Categories/Tags/Comments management, and Site Settings.
