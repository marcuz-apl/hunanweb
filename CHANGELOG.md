# Changelog — Western Canada Hunan Association (`hunanweb`)

All notable architectural milestones, features, security hardenings, and UI refinements for the **Western Canada Hunan Association (加西湖南同乡会)** bilingual community portal and CMS Admin Studio are documented in this file.

Versioning follows plain semantic `v<Major>.<Minor>.<Patch>` (single-digit `0–9` rollover on `Minor` and `Patch`, incrementing **only** on `feat` and `fix` commits, synced 1:1 with the root [VERSION](./VERSION) file).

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
  │     ├─► v0.4.1–v0.4.2 (Feat: Council Cards in Pages & 1:1 Join Us ↔ Admin Registrations Table)
  │     ├─► v0.4.3–v0.4.4 (Feat: Contact Us SQLite Default + Resend/Gmail Backup with .env Write-Back)
  │     ├─► v0.4.5–v0.4.7 (Feat: Admin Force MFA/CLI Recovery, Admin Docs & 18px Community Scale)
  │     └─► v0.4.8–v0.4.9 (Feat: Admin Account Management, Docker .env Support & Council Committee Rebrand)
  │
  ├─► v0.5.0 (Fix: Always-Visible Revoke 2FA & Private Repo Tracking of data/hunanweb.db + legacy_wp/)
  │     │
  │     ├─► v0.5.1–v0.5.2 (Feat: Full GFM Markdown Editor + Live Preview & Collapsible Publishing Rail)
  │     ├─► v0.5.3 (Feat: YYYYNNN Membership ID, 2018 Roster OCR Import & Compact Table Layout)
  │     ├─► v0.5.4 (Feat: Announcements & Notifier System — Header Bell, Top Banner & Council Privacy)
  │     ├─► v0.5.5–v0.5.7 (Fix: Session-Expired Banner, 4-Digit Year Auto-Advance & Docker SIGTERM)
  │     ├─► v0.5.8 (Feat: Bilingual About Portal Modal, Synology Pull-Only Compose & Seed Relocation)
  │     └─► v0.5.9 (Feat: Dynamic Official Email Allocation Across Portal & 1-Click Presets)
  │
  ├─► v0.6.0 (Feat: Scoped Content Editor Role `editor` & 3-Tier Role Permissions Matrix)
  │     │
  │     ├─► v0.6.1 (Fix: Dynamic Email Sync Across Admin Docs, Join Us & Legacy Post/Page HTML)
  │     ├─► v0.6.2 (Fix: Mobile About Modal Clamp, `council` Page RBAC Guard & Media Docs Hygiene)
  │     ├─► v0.6.3 (Feat: Public Visitor Tracker & Admin Visitor Log with GeoIP, Views & 0s Cleanup)
  │     ├─► v0.6.4 (Feat: WeChat/WhatsApp Dynamic OG & Sitemap, One-Click DB Backup & Admin Audit Log)
  │     ├─► v0.6.5 (Feat: Event RSVP Sign-Up Sheet & Visitor Log Top-Locations Breakdown + CSV Export)
  │     ├─► v0.6.6 (Feat: WhatsApp ID in Event RSVP Form, Attendee Roster & CSV Export)
  │     ├─► v0.6.7 (Feat: Crimson Header `RSVP` Indicator Pill & Single-Icon `EN / 中文` Language Toggle)
  │     ├─► v0.6.8 (Fix: `1024px` Tablet Header Overflow with Active RSVP Pill & Release Docs Sync)
  │     └─► v0.6.9 (Feat: Events & Notices Rebrand, Custom Categories, Venue/GPS Map Links & Activity & Logs)
  │
  └─► v0.7.0 (Fix: Readable Sticky Admin Sidebar/Footer & Zero-Overflow Mobile Admin Responsive Polish)
        │
        ├─► v0.7.1 (Feat: Public & Council-Only Polls, 1-Click Email/WeChat/WhatsApp Ballots & Live Embedded Poll Posts with Countdown)
        ├─► v0.7.2 (Feat: Cap Multi-Choice Poll Selections at Maximum 2 Options)
        ├─► v0.7.3 (Feat: Optional "Other" Write-In Poll Option with Aggregated Results & Admin Promote-to-Option)
        ├─► v0.7.4–v0.7.9 (Feat: Poll Post Photo Attachment, CN/FR Bilingual Selector, Poll-Post Lifecycle Sync & `Events, Notices & Polls` Label)
        ├─► v0.8.0–v0.8.5 (Feat: Permanent 1/3 PNG QR Panel, Combined `EN / 中文` Poll Display, Linked Title Sync & Registered Member Personal Ballots)
        ├─► v0.8.6 (Feat: Member Self-Service 2-of-5 Update My Info, Admin 1-Click Update Links & `/page/councildir` · `/page/internalarchive` · `/page/partners` Slugs)
        ├─► v0.8.7–v0.9.0 (Feat: Port `6010`, Digital Member Card QR, Event Door Check-In QR + Live Monitor, Guests Directory, Auto Tier `1`/`2`, Rolling Backups & `eventmgr` RBAC)
        ├─► v0.9.1 (Feat: Multi-Tenant Branding De-Hardcoding, Brand Asset Pickers, Runtime `./public` Mount & `portal_*` Asset Standardization)
        ├─► v0.9.2 (Feat: Dynamic `site_location` Map, 4-Language `zh`/`fr`/`es`/`de` Public i18n & 1-Click Auto-Translate in Site Settings)
        ├─► v0.9.3 (Feat: Zero-Hardcoding Preset Isolation, Dynamic Page Config Editors, Site-Settings Email Sync & Internal Archive `./media/docs/drive/` Picker)
        ├─► v0.9.4 (Feat: Admin-Controllable Homepage Hero Slideshow, Energetic Ken Burns/Sunlight/Progress Animations, Folder-Aware Gallery Years & 2016 Archive Organization)
        ├─► v0.9.5 (Fix: UI Polish, Contact Map Centering, Door Check-In QR Reliability, Scroll-to-Top & Secondary-Language Event Content)
        ├─► v0.9.6 (Feat: Duplicate Member Merge Studio, Azure Update My Info, Reg Year & 10/Page Tables, Compact Activity KPI Bar & Cloudflare GeoIP Fix)
        └─► v0.9.7 (Feat: Payments & Renewals Ledger, Member Self-Service Portal, Segmented Newsletters, Compact Site Settings & One-Page Vivid Analytics Dashboard)
```

---

## Milestone Change Log Details

### [v0.9.7] — 2027-01-02
**Payments & Renewals, Member Self-Service Portal, Segmented Newsletters, Compact Site Settings & Vivid One-Page Analytics Dashboard**
- **Type**: `feat` / `style` / `test`
- **Scope**: `server/src/payments.ts`, `server/src/routes/payments.ts`, `server/src/routes/memberPortal.ts`, `server/src/routes/adminSettings.ts`, `server/src/routes/association.ts`, `server/src/routes/public.ts`, `server/src/app.ts`, `server/src/db.ts`, `server/tests/api.test.ts`, `server/tests/association.test.ts`, `client/src/App.tsx`, `client/src/lib/api.ts`, `client/src/admin/AdminLayout.tsx`, `client/src/admin/AdminRoutes.tsx`, `client/src/admin/DashboardCharts.tsx`, `client/src/admin/DashboardPage.tsx`, `client/src/admin/PaymentsAdminPage.tsx`, `client/src/admin/NewslettersAdminPage.tsx`, `client/src/admin/AnnouncementsAdminPage.tsx`, `client/src/admin/SettingsPage.tsx`, `client/src/admin/SecurityPage.tsx`, `client/src/pages/MemberPortalPage.tsx`, `client/src/pages/RsvpPage.tsx`, `VERSION`, `README.md`, `CHANGELOG.md`, `docs/RELEASE_NOTES.md`
- **Key Deliverables**:
  - **Payments, Paid Events & Membership Renewals (`/admin/payments`, `server/src/payments.ts`, `server/src/routes/payments.ts`):** Added full Payments & Dues ledger (`payment_transactions`), optional Stripe Checkout integration with strict secret isolation (`payment_secret_stripe_key` never exposed to public or general settings), printable Heritage Crimson HTML receipts (`/api/public/receipts/:receiptNo/print`), CSV export, paid event tickets (`ticket_price_cents` / `ticket_currency`) on RSVP events, and membership renewal lifecycle (`membership_expires_at`, Expiring Members queue, and 1-click renewal + receipt).
  - **Member Self-Service Portal (`/member`) & Segmented Email Newsletters (`/admin/newsletters`):** Added dedicated Member Self-Service Portal with 2-of-5 verification, Digital Member Card + QR, payment & receipt history, RSVP history, newsletter preference toggle, and 1-click unsubscribe links; added Admin Segmented Email Newsletters (`All Opted-In`, `Active Paid`, `Expiring / Unpaid`, `Council / VIP`) with broadcast history logging.
  - **Vivid One-Page Tabbed Analytics Dashboard (`/admin`, `DashboardPage.tsx`, `DashboardCharts.tsx`, `GET /api/admin/stats`):** Redesigned the Admin Dashboard into a single-screen, zero-scroll cockpit with **`Overview & Charts`** and **`Recent Content`** tabs, slim 4-card KPI strip, and zero-dependency interactive SVG charts: **Visitor Locations** Donut + Ranked Bars (`City / Region` & `Country` toggle), **Visitor Traffic Trend** Area/Line Chart (`14d` / `30d` / `All`), **Members & Dues** Donut, **Posts by Year** Bar Chart, and **Media & Storage** Donut.
  - **Compact Site Settings & Streamlined Security Workspace (`SettingsPage.tsx`, `SecurityPage.tsx`):** Reorganized Site Settings with Secondary Language + Auto-Translate at the top, balanced 4-column & 2-column identity rows, grouped Homepage Hero & Brand Assets sub-sections, and Backup File Prefix integrated directly into the Database Backup card; arranged the Security tab's lower 3 cards (**Two-Factor Authentication**, **Change Password**, **Active Sessions**) side by side (`lg:grid-cols-3`) and removed the developer-oriented **Emergency Host Recovery Scripts** box from the UI (kept in `docs/ADMIN_GUIDE.md`).
  - **Automated Testing:** Expanded integration suites to **24 / 24** passing tests across Payments/Renewals/Receipts/Stripe isolation, Member Self-Service Portal/Newsletters/Unsubscribe, and enriched `/api/admin/stats` chart payloads.

### [v0.9.6] — 2027-01-01
**Member Governance & Admin Studio Ergonomics: Duplicate Member Merge, Azure Update My Info, 10/Page Tables, Compact Activity KPIs & Cloudflare GeoIP Fix**
- **Type**: `feat` / `fix` / `style` / `test`
- **Scope**: `server/src/db.ts`, `server/src/routes/association.ts`, `server/src/routes/adminSettings.ts`, `server/src/routes/visitors.ts`, `server/tests/association.test.ts`, `client/src/lib/api.ts`, `client/src/admin/AdminDialog.tsx`, `client/src/admin/AdminRoutes.tsx`, `client/src/admin/RegistrationsAdminPage.tsx`, `client/src/admin/ActivityLogsPage.tsx`, `client/src/admin/VisitorsAdminPage.tsx`, `client/src/admin/AuditLogPage.tsx`, `client/src/admin/AnnouncementsAdminPage.tsx`, `client/src/admin/CouncilAccessAdminPage.tsx`, `client/src/admin/CouncilAdminPage.tsx`, `client/src/admin/MediaLibraryPage.tsx`, `client/src/admin/MediaPickerModal.tsx`, `client/src/admin/MessagesAdminPage.tsx`, `client/src/admin/PollsAdminPage.tsx`, `client/src/admin/PostEditorPage.tsx`, `client/src/admin/PostsListPage.tsx`, `client/src/admin/SettingsPage.tsx`, `client/src/admin/TaxonomiesPage.tsx`, `client/src/pages/association/JoinUsView.tsx`, `client/src/pages/association/WhoWeAreView.tsx`, `client/src/pages/association/SupportUsView.tsx`, `client/src/pages/association/PartnersView.tsx`, `client/src/pages/association/CouncilPortalView.tsx`, `VERSION`, `README.md`, `CHANGELOG.md`, `docs/RELEASE_NOTES.md`
- **Key Deliverables**:
  - **Duplicate Member Merge Studio (`POST /api/admin/registrations/merge`, `RegistrationsAdminPage.tsx`):** Added atomic duplicate-member merging for `admin` / `sitemgr` accounts with a **Manual Merge (default) / Auto-Merge** slider. Honors the older **Legacy Membership ID** (`YYYYNNN`) and **Initial Registration Date**, stamps the newer duplicate's date into the new auto-migrated **`updated_at`** (`Updated`) column, applies updated contact fields while preserving any non-empty legacy field left blank on the duplicate, re-links `member_update_tokens`, deletes the duplicate row, and automatically reclaims released `YYYYNNN` sequence numbers via `generateNextMembershipId()` (plus `409 Conflict` duplicate-ID guards on add/edit).
  - **Prominent Azure "Update My Info" & Multi-Language Page Configs:** Styled the **Update My Info** tab and returning-member callout banner on **Join Us** in high-contrast **Azure / Deep Navy (`#0B4F8A`)** so existing members update their profile and retain their original Membership ID; updated all 5 Association Page views to render custom Secondary Language configs across `zh`, `fr`, `es`, and `de`.
  - **Registrations Table Ergonomics (`Reg Year`, `10/Page` & Scroll Stability):** Added `Reg Year` filter (synced 1:1 with **Batch Email Reminders** along with `Tier` & `Search`), `Updated` date column (and `Updated At` in CSV export), `10`-per-page header pagination (`< Prev Page X of Y Next >`), silent scroll-preserving row updates, and numeric Membership ID tie-break sorting.
  - **Unified Client-Side Admin Dialogs (`AdminDialog.tsx`):** Added `<AdminDialogProvider>` (`confirmDialog` & `alertDialog`) and replaced all remaining `21` native browser `confirm()` / `alert()` dialogs across the entire Admin Panel (`0` native browser prompts left in `client/src/`).
  - **Compact Activity & Logs KPI Bar + Cloudflare GeoIP Fix:** Moved **Visitor Log** and **Audit Log** summary KPI pills right-aligned onto the top `[Visitor Log] [Audit Log]` tab bar alongside a compact **Top Locations** filter dropdown, standardized both tables at `10` records per page with styled delete modals, and fixed `enrichGeoInBackground()` in `visitors.ts` so Cloudflare `CF-IPCountry` 2-letter rows (`length(country) = 2 OR region = ''`) upgrade cleanly to full **Country + State/Province + City**.

### [v0.9.5] — 2027-01-01
**Polish & Reliability Bundle: Footer Cleanup, Contact Map Centering, Door Check-In QR Reliability, Scroll-to-Top & Multi-Language Fixes**
- **Type**: `fix` / `refactor` / `test`
- **Scope**: `client/src/App.tsx`, `client/src/components/Footer.tsx`, `client/src/admin/AdminLayout.tsx`, `client/src/components/AboutPortalModal.tsx` (removed), `client/src/components/ContactSection.tsx`, `client/src/pages/HomePage.tsx`, `client/src/components/DocumentPreviewModal.tsx`, `client/src/admin/CouncilAccessAdminPage.tsx`, `client/src/components/AnnouncementBell.tsx`, `client/src/pages/RsvpPage.tsx`, `client/src/pages/CheckInPage.tsx`, `client/src/admin/AnnouncementsAdminPage.tsx`, `server/src/routes/association.ts`, `server/tests/association.test.ts`, `VERSION`, `README.md`, `CHANGELOG.md`, `docs/RELEASE_NOTES.md`
- **Key Deliverables**:
  - **Scroll-to-Top on Route Change (`App.tsx`):** Automatically resets `window.scrollTo(0, 0)` on non-hash client-side navigation so clicking **Gallery**, **Training**, **Events**, **Stories**, or **Home** after visiting **Contact (`/#contact`)** always starts cleanly at the top of the page.
  - **Venue Door Check-In QR Reliability (`association.ts`, `AnnouncementsAdminPage.tsx`):** Allowed authenticated CMS sessions (`admin`, `sitemgr`, `editor`, `eventmgr`) to preview and download `/api/public/events-notices/:id/checkin-qr.png` even while an event is **Inactive / Draft** (unauthenticated public requests remain `404` until active), switched `Cache-Control` to `private, no-cache`, added a per-open cache-busting nonce + React `key`, added `shrink-0` to the QR container, and added an amber Inactive status reminder + regression test.
  - **Contact Map Centering & PDF Preview Reliability:** Deferred mounting the Contact Google Maps `<iframe>` until `/api/public/site` resolves with `key={locationQuery}` and `iwloc=B` so `Calgary, AB, Canada` centers reliably; keyed `DocumentPreviewModal` PDF `<iframe>` by `data.downloadUrl` to prevent stale document frames.
  - **Cleaner Footers & Multi-Language Event Content:** Removed the redundant developer-oriented `ⓘ About` button and `AboutPortalModal.tsx` from both public and Admin footers (keeping the lightweight `v0.9.5` badge), updated user-authored secondary-language event/location fields to support all 4 secondary languages (`zh`, `fr`, `es`, `de`), and fixed the stale `/page/council` hint in `CouncilAccessAdminPage.tsx` to `/page/internalarchive`.

### [v0.9.4] — 2027-01-01
**Hero Slideshow Studio, Energetic Motion Upgrade & 2016 Archive Organization**
- **Type**: `feat` / `fix` / `style` / `test`
- **Scope**: `server/src/routes/adminSettings.ts`, `server/src/routes/public.ts`, `server/tests/api.test.ts`, `server/seed-data/image_manifest.json`, `server/seed-data/posts.json`, `client/src/lib/api.ts`, `client/src/admin/SettingsPage.tsx`, `client/src/pages/HomePage.tsx`, `client/src/pages/GalleryPage.tsx`, `client/src/index.css`, `VERSION`, `README.md`, `CHANGELOG.md`, `docs/RELEASE_NOTES.md`
- **Key Deliverables**:
  - **Admin-Controllable Homepage Hero Slideshow (`Site Settings`):** Added `hero_slides_mode`, `hero_random_count`, and `hero_slides_json` in `site_settings` and exposed resolved `heroSlides` + `heroSlidesMode` from `GET /api/public/home`. Admins can switch between **Dynamic / Random Pick** (`3`–`12` random photos per load, default `6`, automatically excluding SVG covers, posters, docs, and icons) and **Manual Selection** (Media Library photo picker, English & Secondary Language captions, crop focus `Center`/`Top`/`Bottom`, reorder Up/Down, and graceful fallback to random picks if empty).
  - **Energetic Hero Slideshow Animations:** Upgraded `HomePage.tsx` and `index.css` to a `4.6s` cadence, `900ms` crossfade, stronger Ken Burns zoom/pan (`1.02` → `1.14`), subtle animated warm sunlight glow overlay (`.hero-sun-glow`), and a live bottom slide progress bar (`.hero-progress-bar`), all respecting `@media (prefers-reduced-motion: reduce)`.
  - **Folder-Aware Gallery Year Filters & 2016 Archive Reorganization:** Updated `GET /api/public/gallery` and `GalleryPage.tsx` to resolve each media item's year from `/media/(images|video)/YYYY/` first (returning `years[]` per active tab/scope), moved 27 retrospective 2016 photos into `media/images/2016/<MM>/` subfolders, backdated their 11 retrospective posts in `posts.json` and SQLite, and replaced the hardcoded `2017` hero stat year with the dynamic earliest archive year (`2016 – 2027`).
  - **Automated Testing:** Added `supports dynamic random and manual hero slideshow modes via site_settings` in `server/tests/api.test.ts` (**21 / 21** tests passing).

### [v0.9.3] — 2027-01-01
**Polish & Configurability Milestone: Zero-Hardcoding Cleanup, Dynamic Association Page Editors & Internal Archive File/Folder Picker**
- **Type**: `feat` / `refactor` / `style` / `fix`
- **Scope**: `server/src/seedPresets.ts`, `server/src/db.ts`, `server/src/seed.ts`, `server/src/routes/public.ts`, `server/src/routes/polls.ts`, `client/src/lib/orgPresets.ts`, `client/src/lib/emails.ts`, `client/src/lib/pageConfigs.ts`, `client/src/lib/maps.ts`, `client/src/admin/InteractivePageConfigEditor.tsx`, `client/src/admin/CouncilDocPickerModal.tsx`, `client/src/admin/PostEditorPage.tsx`, `client/src/admin/AdminDocsPage.tsx`, `client/src/admin/interactivePages.ts`, `client/src/pages/StaticPage.tsx`, `client/src/pages/association/WhoWeAreView.tsx`, `client/src/pages/association/SupportUsView.tsx`, `client/src/pages/association/PartnersView.tsx`, `client/src/pages/association/CouncilPortalView.tsx`, `VERSION`, `README.md`, `CHANGELOG.md`, `docs/RELEASE_NOTES.md`, `docs/ADMIN_GUIDE.md`
- **Key Deliverables**:
  - **Zero-Match Hardcoding Cleanup:** Moved all remaining legacy hooks and jurisdiction filing guides into neutral `server/src/seedPresets.ts` and `client/src/lib/orgPresets.ts` modules, achieving `0` hardcoded org/location matches across all non-preset application files.
  - **Who We Are — Dynamic Acronym & Visibility Toggle:** Added **+ Add Letter / Value**, per-row delete, live dynamic acronym heading (`H-U-N-A-N` / `H-U-B-E-I` / etc.), and a **Show on public page** checkbox (`showValues`).
  - **Join Us — Dynamic Membership Fee Tiers:** Added **+ Add Option** and per-row delete icons to **Membership Fee Tiers**, matching **Registration Form & Payment Options**.
  - **Support Us & Partners — Site Settings Email Sync + Override:** Defaulted Support Us (`etransferEmail` / `inquiryEmail`) and Partners (`ctaEmail`) to live **Site Settings → Official Email Allocation** values, unlocked only when the opt-in **Override emails from Site Settings** checkbox is checked.
  - **Internal Archive Visual Card Editor & `./media/docs/drive/` Picker:** Added full visual editing + **Show on public page** toggles for every Internal Archive card (**Header**, **Roster**, **Registration Docs**, **Annual Returns**, **Filing Guides**), removed legacy `/page/council` redirect, added `CouncilDocPickerModal` click-to-browse picker, and replaced Annual Returns path boxes with an `80px` **File / Folder** slider + full-width `./media/docs/drive/` path box.
  - **Editor Layout & Council Drive Backfill:** Aligned the right **Publishing** sidecar flush with the **Delete** button in `PostEditorPage.tsx`, aligned Annual Returns row 1/row 2 columns, and backfilled `council_drive_url` & `council_drive_account` for existing WCHA databases.

### [v0.9.2] — 2026-12-31
**Feature Milestone: Dynamic Location Map, 4-Language Public i18n (`zh` / `fr` / `es` / `de`) & 1-Click Auto-Translate**
- **Type**: `feat` / `fix` / `docs`
- **Scope**: `server/src/brand.ts`, `server/src/db.ts`, `server/src/wchaSeedData.ts`, `server/src/routes/adminSettings.ts`, `client/src/App.tsx`, `client/src/lib/api.ts`, `client/src/lib/brand.ts`, `client/src/lib/i18n.tsx`, `client/src/lib/i18nLocales.ts`, `client/src/components/Header.tsx`, `client/src/components/Footer.tsx`, `client/src/components/ContactSection.tsx`, `client/src/admin/SettingsPage.tsx`, `client/src/admin/*.tsx`, `client/src/pages/*.tsx`, `VERSION`, `README.md`, `CHANGELOG.md`, `docs/RELEASE_NOTES.md`, `docs/ADMIN_GUIDE.md`
- **Key Deliverables**:
  - **Dynamic Location & Map (`site_location`, `site_location_zh`):** Parameterized the Contact Us Google Map query and location badge via Site Settings, replacing remaining `Calgary` strings across UI chrome and Admin placeholders.
  - **4-Option Secondary Language (`zh` / `fr` / `es` / `de`):** Added `secondary_lang` selector in **Site Settings**, full `FR_DICT` / `ES_DICT` / `DE_DICT` translations in `i18nLocales.ts`, dynamic Header language toggler (`EN` ↔ `中文` / `FR` / `ES` / `DE`), and `isZh` guarding across public components so Chinese UI chrome never leaks into French/Spanish/German portals.
  - **1-Click Auto-Translate (`POST /api/admin/translate`):** Added an Admin-only translation helper in **Site Settings** to translate primary English brand fields into the selected secondary language as an editable draft before saving.
  - **Generalized Admin Labels:** Replaced remaining hardcoded `(中文)` field labels in Admin editors with `(Secondary Language)`.

### [v0.9.1] — 2026-12-31
**Architecture & Multi-Community Portability: De-Hardcoded Branding, Brand Asset Pickers, Runtime `./public` Mount & `portal_*` Defaults**
- **Type**: `feat` / `refactor` / `fix`
- **Scope**: `server/src/brand.ts`, `server/src/wchaSeedData.ts`, `server/src/db.ts`, `server/src/app.ts`, `server/src/index.ts`, `server/src/auth.ts`, `server/src/backup.ts`, `server/src/coverGenerator.ts`, `server/src/mailer.ts`, `server/src/seo.ts`, `server/src/totp.ts`, `server/src/seed.ts`, `server/src/routes/*`, `client/index.html`, `client/src/lib/brand.ts`, `client/src/lib/wchaPresets.ts`, `client/src/lib/pageConfigs.ts`, `client/src/admin/SettingsPage.tsx`, `client/src/admin/InteractivePageConfigEditor.tsx`, `client/src/pages/*`, `public/portal_*`, `Dockerfile`, `docker-compose*.yml`, `.env.example`, `VERSION`, `CHANGELOG.md`, `docs/RELEASE_NOTES.md`
- **Key Deliverables**:
  - **Centralized Branding (`site_settings` + `brand.ts`):** Extended `site_settings` with `site_short_name`, `site_legal_name`, `default_author`, `cms_title`, `join_banner_path`, `site_established_year`, `portal_about_en`, `portal_about_zh`, `file_prefix`, and `site_domain`; replaced hardcoded organization strings across server routes/services and client UI with dynamic `getBrandConfig(db)` / `getClientBrand(settings)` lookups and neutral defaults.
  - **WCHA Seed & Preset Isolation (`wchaSeedData.ts`, `wchaPresets.ts`):** Moved WCHA-specific `site_settings`, `council_terms`, `page_config_json` (`about`, `members`, `support`, `partners`), and Council filing manifests into dedicated seed/preset modules while preserving zero-friction upgrades for existing WCHA SQLite databases via `ensureDefaultBannerLogoPath`.
  - **Self-Service Brand Assets & Runtime `./public` Mount:** Added Media Library upload/pickers in **Admin → Site Settings** for **Official Banner / Logo**, **Organization Emblem / Icon**, and **Join Us Default Banner**; added `express.static(publicDir)` and `- ./public:/app/public` in Docker Compose; standardized built-in assets to `portal_logo.png`, `portal_icon.png`, and `portal_join_banner.jpg` with automatic `/hawc_*` → `/portal_*` DB migration.
  - **Flexible Database Path (`resolveDbPath`):** Parameterized `DB_PATH` in `.env` / `.env.example`, falling back to `data/portal.db`, then legacy `data/hunanweb.db` if present.

### [v0.8.7 – v0.9.0] — 2026-12-31
**Feature Milestone: Event Door Check-In QR, Non-Member Guests Directory, Digital Member Card, Auto Tier `1`/`2`, Rolling DB Backups & `eventmgr` RBAC**
- **Type**: `feat` / `refactor` / `docs`
- **Scope**: `server/src/auth.ts`, `server/src/backup.ts`, `server/src/db.ts`, `server/src/index.ts`, `server/src/app.ts`, `server/src/routes/auth.ts`, `server/src/routes/adminMedia.ts`, `server/src/routes/adminPosts.ts`, `server/src/routes/adminTaxonomies.ts`, `server/src/routes/adminSettings.ts`, `server/src/routes/association.ts`, `server/tests/association.test.ts`, `client/src/App.tsx`, `client/src/lib/api.ts`, `client/src/pages/CheckInPage.tsx`, `client/src/pages/RsvpPage.tsx`, `client/src/pages/association/JoinUsView.tsx`, `client/src/admin/AdminLayout.tsx`, `client/src/admin/AdminRoutes.tsx`, `client/src/admin/AnnouncementsAdminPage.tsx`, `client/src/admin/EventsNoticesWorkspace.tsx`, `client/src/admin/MediaLibraryPage.tsx`, `client/src/admin/RegistrationsAdminPage.tsx`, `client/src/admin/SecurityPage.tsx`, `client/src/admin/SettingsPage.tsx`, `client/src/admin/AdminDocsPage.tsx`, `VERSION`, `CHANGELOG.md`, `docs/RELEASE_NOTES.md`, `README.md`, `docs/ADMIN_GUIDE.md`
- **Key Deliverables**:
  - **`eventmgr` Role & Media File Ownership (`v0.9.0`)**: Added `eventmgr` (**Event Manager**) RBAC role (create multiple accounts in **Admin → Security**), granting access to **Dashboard**, **Events, Notices & Polls** (Public events, RSVPs, `Door Check-In QR`, Door Check-In, RSVP CSV), **Media Library** (view all, upload, rename/delete **own** uploads only via `uploaded_by` / `uploaded_by_username`, while `editor` & `admin` can rename/delete all), and own **Security**; strictly blocks `403` on Posts, Pages, Categories/Tags, Registrations, Guests, Settings, Messages, Activity Logs, and `Council Only` content.
  - **Automatic Member Tier `1` / `2` (`v0.9.0`)**: Added `tier` column to `member_registrations` (`paid` or `volunteer` → `1`, unpaid `pending` → `2`), auto-updated on creation/fee change, displayed as compact `1` / `2` badges with `?tier=1|2` filter and CSV export.
  - **Venue Door Check-In QR & Live Monitor (`v0.8.9`)**: Added printable `600×600` PNG **Door Check-In QR** (`/checkin/:id`), guest self check-in with automatic guest-count adjustment (`previousGuests -> finalGuests`) and `member_registrations` cross-ID bridging, persistent `X`-only modal with 4s `Live` auto-refresh, newest-check-ins-first sorting, and compact single-row table.
  - **Non-Member Guests Directory (`v0.8.9`)**: Added `guests` table with one-time `event_rsvps` backfill (`backfillGuestsFromEventRsvps`), **Admin → Registrations → Guests** tab, and 1-click **Promote to Member** (`YYYYNNN` ID assignment).
  - **Digital Member Card QR, Batch Email Reminders & Rolling Backups (`v0.8.7`–`v0.8.8`)**: Added **HAWC Digital Member Card** + PNG QR on `/page/members`, **Send Batch Email** in Registrations, configurable **Rolling SQLite Backups** (`off` / `6h` / `12h` / `daily` / `weekly`, last 7 kept in `./data/backups/`, clickable download & delete), emergency restore docs, and default port **`6010`** + unified `public/hawc_banner.png?v=2`.

---

### [v0.8.6] — 2026-12-30
**Feature Release: Member Self-Service Profile Updates (2-of-5 Verification), Admin 1-Click Update Links & Standardized Association Page Slugs**
- **Type**: `feat` / `refactor` / `docs`
- **Scope**: `server/src/db.ts`, `server/src/routes/association.ts`, `server/src/routes/adminPosts.ts`, `server/src/routes/public.ts`, `server/src/seed.ts`, `server/src/seo.ts`, `server/tests/association.test.ts`, `server/tests/seed.test.ts`, `client/src/lib/api.ts`, `client/src/lib/i18n.tsx`, `client/src/pages/StaticPage.tsx`, `client/src/pages/association/JoinUsView.tsx`, `client/src/components/Header.tsx`, `client/src/components/PollWidget.tsx`, `client/src/admin/RegistrationsAdminPage.tsx`, `client/src/admin/interactivePages.ts`, `client/src/admin/InteractivePageConfigEditor.tsx`, `client/src/admin/AdminDocsPage.tsx`, `client/src/admin/CouncilAccessAdminPage.tsx`, `client/src/admin/CouncilAdminPage.tsx`, `VERSION`, `CHANGELOG.md`, `docs/RELEASE_NOTES.md`, `README.md`
- **Key Deliverables**:
  - **Self-Service "Update My Info" (`JoinUsView.tsx`)**: Added a **New Registration | Update My Info** toggle allowing registered members to verify any **2 of 5** identity fields (`Name`, `Email`, `Phone#`, `WeChat ID`, `WhatsApp ID`) with digits-normalized phone matching (`POST /api/public/registrations/verify-self`), then edit & save their `Name`, `Email`, `Phone#`, `WeChat ID`, `WhatsApp ID`, and `Hometown` (`GET` / `PATCH /api/public/registrations/self-update`), or open `/page/members?update_token=...` directly.
  - **Admin Registrations Completeness & 1-Click Update Links (`RegistrationsAdminPage.tsx`)**: Renamed the `Member` column header to `Name`, added an **Incomplete / Missing Info** filter (`Missing WeChat ID`, `Missing Email`, `Missing Phone#`), and added per-member **1-Click Profile Update Links** (`POST /api/admin/registrations/:id/update-link`) with **Copy URL**, **Copy for WeChat**, **WhatsApp ↗**, and **Send Email**.
  - **Standardized Association Page Slugs & Legacy Redirects**: Migrated **Council Directory** to `/page/councildir` (from `orgchart`), **Internal Archive** to `/page/internalarchive` (from `council`), and **Partners** to `/page/partners` (from `partnership`) via automatic DB migration (`migrateAssociationPageSlugs`), updated `robots.txt` / `sitemap.xml` / RBAC guards, and added seamless `<Navigate>` redirects for legacy URLs.

---

### [v0.7.4 – v0.8.5] — 2026-12-30
**Feature & UX Release: Poll Post Photo Attachment, Permanent 1/3 PNG QR Panel, Bilingual Display & Registered Member Personal Ballots**
- **Type**: `feat` / `fix` / `style` / `docs`
- **Scope**: `server/src/routes/polls.ts`, `server/tests/association.test.ts`, `client/src/lib/api.ts`, `client/src/components/PollWidget.tsx`, `client/src/admin/PollsAdminPage.tsx`, `client/src/admin/AdminLayout.tsx`, `client/src/admin/AdminDocsPage.tsx`, `public/hawc_banner.png`, `public/hawc_icon.png`, `public/hawc_banner_orig.png`, `VERSION`, `CHANGELOG.md`, `docs/RELEASE_NOTES.md`, `README.md`, `docs/ADMIN_GUIDE.md`, `.env.example`
- **Key Deliverables**:
  - **Permanent 1/3 Scannable PNG QR Code & Share Actions (`v0.8.0`–`v0.8.2`)**: Added a permanent 1/3 right-hand QR panel on every Public Poll card (`PollWidget.tsx`) serving high-res `600×600` PNG QR codes (`/api/public/polls/:id/qr.png`, iPhone "Save to Photos" & WeChat compatible) alongside **Save QR**, **Copy WeChat Text**, **WhatsApp**, and **Link** buttons.
  - **Combined EN / 中文 Poll Display & Sync (`v0.7.5`–`v0.7.9`, `v0.8.3`–`v0.8.4`)**: Upgraded `PollWidget.tsx` to display both English and Chinese (`Yes / 必须的`) together whenever both fields are populated; added opt-in **Include bilingual title & intro** (`CN · 中文` / `FR · Français`) + photo upload/library picker + Featured pinning when publishing a Poll as a Post; wired **Disable/Enable** (auto-archiving/restoring linked posts), **Delete** (auto-deleting linked posts), and **Title Sync** (`PATCH /api/admin/polls/:id`).
  - **Registered Members Personal Ballots (`v0.8.5`)**: Extended **Share / Ballots → WeChat / WhatsApp Personal Ballots** (`GET /api/admin/polls/:id/council-ballots?group=members`, `POST /api/admin/polls/:id/ballot-link`) with a **Registered Members | Council Members** switcher, live search, WeChat/WhatsApp ID badges, and direct `wa.me/<digits>` deep links.
  - **Brand & Navigation Polish (`v0.7.4`, `v0.7.8`)**: Recolored `hawc_banner.png` and `hawc_icon.png` from `#FF0000` to matching crimson `#C42026` (preserving `hawc_banner_orig.png`) and renamed the Admin sidebar tab to **`Events, Notices & Polls`**.

---

### [v0.7.4] — 2026-12-30
**Feature Release: Attach Photo & Pin-as-Featured When Publishing a Poll as a Community Post**
- **Type**: `feat` / `docs`
- **Scope**: `server/src/routes/polls.ts`, `server/tests/association.test.ts`, `client/src/lib/api.ts`, `client/src/admin/PollsAdminPage.tsx`, `VERSION`, `CHANGELOG.md`, `docs/RELEASE_NOTES.md`, `README.md`, `docs/ADMIN_GUIDE.md`, `.env.example`
- **Key Deliverables**:
  - **Publish Poll as Community Post Modal (`PollsAdminPage.tsx`, `polls.ts`)**: Upgraded **Create Post** into a quick publishing modal where admins can customize the post title and intro, attach an optional **Featured Picture** (via direct **Upload Photo** or **Choose from Library**), and toggle **Pin as #1 Featured Story on Landing Page** (`is_featured`, checked by default) so new Poll Posts jump straight to the Landing Page spotlight.
  - **Direct `Edit Post` Shortcut**: Polls with an existing linked post now show **Edit Post** beside **Live Post** so admins can swap or add photos in the full post editor anytime.

---

### [v0.7.2 – v0.7.3] — 2026-12-29
**Feature Release: Max-2 Multi-Choice Poll Cap & Optional "Other" Write-In Option with Admin Promotion**
- **Type**: `feat` / `docs`
- **Scope**: `server/src/db.ts`, `server/src/routes/polls.ts`, `server/tests/association.test.ts`, `client/src/lib/api.ts`, `client/src/components/PollWidget.tsx`, `client/src/admin/PollsAdminPage.tsx`, `VERSION`, `CHANGELOG.md`, `docs/RELEASE_NOTES.md`, `README.md`, `docs/ADMIN_GUIDE.md`, `.env.example`
- **Key Deliverables**:
  - **Max-2 Multi-Choice Cap (`v0.7.2`)**: Enforced a maximum of 2 choices on multi-choice polls in both `POST /api/public/polls/:id/vote` and `PollWidget.tsx` (disabling unselected options once 2 are picked).
  - **Single-Row "Other" Write-In Option (`v0.7.3`)**: Added `polls.allow_other` and `poll_other_votes` table (`server/src/db.ts`) with an off-by-default `"Allow an 'Other' write-in"` toggle per poll. Voters see one clean **Other (please specify)** row (max 80 chars, counting toward the max-2 limit) instead of a growing list.
  - **Public Privacy & Admin Promote-to-Option**: Public poll results display only an aggregated **Other** percentage bar (keeping typed entries private from public pages and WeChat screenshots). Admins review grouped responses inside a collapsible **Write-in responses** panel and can click **Promote to option** (`POST /api/admin/polls/:id/promote-other`) to convert a popular suggestion into an official option and migrate its votes seamlessly.

---

### [v0.7.1] — 2026-12-29
**Feature Release: Community & Council-Only Polls, 1-Click Email/WeChat/WhatsApp Ballots & Live Embedded Poll Posts with Countdown**
- **Type**: `feat` / `docs`
- **Scope**: `server/src/db.ts`, `server/src/mailer.ts`, `server/src/routes/polls.ts`, `server/src/app.ts`, `server/src/seo.ts`, `server/tests/association.test.ts`, `client/src/lib/api.ts`, `client/src/components/PollWidget.tsx`, `client/src/components/AnnouncementBell.tsx`, `client/src/pages/PollPage.tsx`, `client/src/pages/PostPage.tsx`, `client/src/App.tsx`, `client/src/admin/PollsAdminPage.tsx`, `client/src/admin/EventsNoticesWorkspace.tsx`, `client/src/admin/AdminRoutes.tsx`
- **Key Deliverables**:
  - **Public & Council-Only Polls (`polls`, `poll_options`, `poll_votes`, `poll_ballots`)**: Added bilingual single-choice and multi-choice polling with **`Public`** vs **`Council Only`** audience privacy (`editor` blocked `403` from Council polls), optional **Anonymous Council Ballot** mode, live results toggle, auto-expiry scheduling, and CSV results export (`/api/admin/polls/:id/results.csv`). Added **`Polls`** as a second top sub-tab inside **`Events & Notices`** (`/admin/events-notices?tab=polls`) so the compact above-the-fold Admin sidebar stays unchanged.
  - **Live Embedded Poll Posts (`[[poll:ID]]`) + Ticking Deadline Countdown**: Built reusable `PollWidget.tsx` supporting standalone `/poll/:id` pages AND inline embedding inside any Post via `[[poll:ID]]` (`PostPage.tsx`), complete with a **1-second live ticking deadline countdown**, **15-second live result auto-refresh**, and a **1-click "Create Post"** button in Admin that publishes a bilingual story with an auto-generated cover and the live poll embedded.
  - **1-Click Email, WeChat & WhatsApp Ballots + QR Codes**: Extended `server/src/mailer.ts` (`to?` override) to send scanner-safe 1-click HTML Email Ballots (clickable option buttons pre-selecting `?ballot=<token>&pick=<optionId>` for 1-tap confirmation) to Council members, Registered Members, or custom email lists; added **WeChat / WhatsApp Personal Ballots** (`/api/admin/polls/:id/ballot-link`, works even with no SMTP configured) with live **Voted ✓ / Pending** participation tracking; and added **Group Share cards + downloadable SVG QR Codes** (`/api/public/polls/:id/qr.svg`) plus dynamic `/poll/:id` Open Graph tags in `server/src/seo.ts`.

---

### [v0.7.0] — 2026-12-29
**Production Polish & Responsive Hardening: Sticky Admin Sidebar/Footer, `text-sm` Readability & `390px` Mobile Admin Fix**
- **Type**: `fix` / `style` / `docs`
- **Scope**: `client/src/admin/AdminLayout.tsx`, `client/src/admin/AnnouncementsAdminPage.tsx`, `client/src/admin/AdminDocsPage.tsx`, `VERSION`, `CHANGELOG.md`, `docs/RELEASE_NOTES.md`, `README.md`, `docs/ADMIN_GUIDE.md`, `.env.example`
- **Key Deliverables**:
  - **Sticky Admin Footer & Readable Sidebar (`AdminLayout.tsx`)**: Restored full `text-sm` (`15.75px`) sidebar readability while keeping compact row padding so all 13 nav items plus the side-by-side **Live Site** / **Sign Out** row fit comfortably above the fold (`Sign Out` at `y = 654px` on a `768px` screen, zero sidebar scrolling). Pinned the 1-line Admin footer (`sticky bottom-0 z-20`) flush at the bottom of the viewport with the desktop sidebar aligned right above it (`lg:h-[calc(100vh-41px)]`).
  - **Zero-Overflow Mobile Admin (`390px`)**: Eliminated `194px` mobile horizontal overflow in `Events & Notices` (`AnnouncementsAdminPage.tsx`: replaced `shrink-0` with `max-w-full` on quick-action button rows and added `break-all` on URL chips) and `320px` overflow in `Admin Docs` (`AdminDocsPage.tsx` + `AdminLayout.tsx`: added `min-w-0` constraints on `CopyCommand`, CSS grid tracks, and the main flex shell). Updated the in-app **Admin Docs** role permissions table to match `Activity & Logs` and `One-Click SQLite DB Backup`.

---

### [v0.6.9] — 2026-12-29
**Feature & Ergonomics Release: `Events & Notices` Rebrand, Custom Categories, Venue/GPS Navigation & Compact Admin Sidebar**
- **Type**: `feat` / `refactor` / `style` / `docs`
- **Scope**: `server/src/db.ts`, `server/src/routes/association.ts`, `server/src/seo.ts`, `server/tests/association.test.ts`, `client/src/lib/maps.ts`, `client/src/lib/api.ts`, `client/src/components/VenueMapLink.tsx`, `client/src/components/AnnouncementBell.tsx`, `client/src/pages/RsvpPage.tsx`, `client/src/admin/AnnouncementsAdminPage.tsx`, `client/src/admin/ActivityLogsPage.tsx`, `client/src/admin/AdminLayout.tsx`, `client/src/admin/AdminRoutes.tsx`, `client/src/admin/AdminDocsPage.tsx`, `docs/ADMIN_GUIDE.md`
- **Key Deliverables**:
  - **Custom Events & Notices Categories**: Added `announcement_categories` table (pre-seeding `event`, `training`, `meeting`, `notice` with automatic legacy `CHECK` constraint migration in `server/src/db.ts`), `admin`-only category CRUD (`/api/admin/events-notices/categories`), a **Manage Categories** modal, and an inline **Quick Add Category** form inside the New/Edit modal supporting bilingual names, badge colors, and per-category Venue/GPS toggles.
  - **Venue & GPS Navigation (`Google Maps`, `Apple Maps`, Native `GPS App`)**: Added `venue` and `venue_address` columns to `announcements` with a dedicated **Venue & GPS Navigation** box for `Event`, `Training`, `Committee Meeting`, and any custom category with Venue enabled (accepting street addresses or `lat, lng` coordinates). Built `client/src/lib/maps.ts` and `VenueMapLink.tsx` so clicking a venue launches Apple Maps on iOS/iPadOS or Google Maps on Android/Desktop, alongside 1-tap `Google Maps`, `Apple Maps`, and `geo:` GPS app triggers across the Header Bell popover, Top Banner, `/rsvp/:id` Event RSVP page (including Open Graph description), and Admin cards.
  - **`Events & Notices` Rebrand & Route Sync**: Renamed `Announcements` → **`Events & Notices`** (`活动与公告`) across UI, Admin sidebar, Bell popover, docs, and internal URLs/APIs (`/admin/events-notices`, `/api/public/events-notices`, `/api/admin/events-notices`, with automatic redirect from `/admin/announcements`).
  - **Compact Admin Sidebar & Merged `Activity & Logs`**: Merged **Visitor Log** and **Audit Log** into a single **`Activity & Logs`** tab (`/admin/activity` with `Visitor Log | Audit Log` top sub-tabs and backwards-compatible redirects), tightened sidebar item density, and placed **`Live Site ↗`** and **`Sign Out`** side-by-side so the entire sidebar and footer fit cleanly above the fold on standard laptop screens.

---

### [v0.6.3 – v0.6.8] — 2026-12-29
**Feature & Production Hardening Release: Visitor Analytics, Dynamic WeChat/SEO Cards, One-Click DB Backup, Admin Audit Log, Event RSVP & Header Polish**
- **Type**: `feat` / `fix` / `style` / `docs`
- **Scope**: `server/src/db.ts`, `server/src/seo.ts`, `server/src/audit.ts`, `server/src/app.ts`, `server/src/routes/visitors.ts`, `server/src/routes/adminBackup.ts`, `server/src/routes/adminAudit.ts`, `server/src/routes/association.ts`, `client/src/lib/visitorTracker.ts`, `client/src/pages/RsvpPage.tsx`, `client/src/components/Header.tsx`, `client/src/components/AnnouncementBell.tsx`, `client/src/admin/VisitorsAdminPage.tsx`, `client/src/admin/AuditLogPage.tsx`, `client/src/admin/SettingsPage.tsx`, `client/src/admin/AnnouncementsAdminPage.tsx`, `client/src/admin/AdminDocsPage.tsx`, `docs/ADMIN_GUIDE.md`
- **Key Deliverables**:
  - **Visitor Log, GeoIP Reach & CSV Export (`v0.6.3`, `v0.6.5`)**: Added `visitor_logs` and 30-day `ip_geo_cache` SQLite tables, reverse-proxy-aware IP extraction (`CF-Connecting-IP` → `X-Forwarded-For` → `X-Real-IP` → socket), non-blocking `ipwho.is`/`ip-api.com` country/province resolution, and a lightweight `PublicShell`-only tracker (`sessionStorage` + `15s` heartbeat + `navigator.sendBeacon`). Built **Admin Panel → Visitor Log** (`/admin/visitors`, `admin`-only) featuring inline `← Prev Page X of Y Next →`, **Delete records of 0s stay**, **Export CSV** (`/api/admin/visitors/export.csv`), Search on the title row, 4-card reach KPIs, clickable **Top Locations** breakdown pills, and a 10-row paginated table with single-line `Visited At` and a dedicated `Views` column.
  - **Dynamic WeChat / WhatsApp Open Graph Cards, `/robots.txt` & `/sitemap.xml` (`v0.6.4`)**: Added `server/src/seo.ts` to inject live per-post, per-page, and per-RSVP Open Graph + Twitter Card metadata (`og:title`, `og:description`, `og:image`, `og:url`) directly into `index.html` using the request's live `Host` and `X-Forwarded-Proto` (auto-adapting across `hunan.alfazen.org`, `hunan.ca`, or any future domain). Added dynamic `/robots.txt` and `/sitemap.xml` excluding `/page/council` and marking `/admin` + `/page/council` as `noindex`.
  - **One-Click SQLite DB Backup & Admin Audit Log (`v0.6.4`)**: Added `GET /api/admin/backup/db` (`admin`-only) using SQLite `VACUUM INTO` to stream a clean, compacted, hot-safe `.db` snapshot from **Site Settings → Database Backup**. Added `audit_logs` + `server/src/audit.ts` recording all admin mutations (auth, account changes, posts/pages, settings, registrations, announcements, RSVP, DB backups, visitor cleanup) with filterable **Admin Panel → Audit Log** (`/admin/audit-log`).
  - **Event RSVP Sign-Up Sheet + WhatsApp ID + Header Crimson `RSVP` Pill (`v0.6.5`–`v0.6.7`)**: Extended `announcements` with `rsvp_enabled` and `rsvp_capacity` plus an `event_rsvps` table (including `whatsapp_id`). Built bilingual `/rsvp/:id` (`RsvpPage.tsx`, `max-w-3xl`, 2×2 WeChat/WhatsApp/Email/Phone contact grid, live headcount & `409` capacity guard), Admin RSVP attendee drawer + CSV export in `AnnouncementsAdminPage.tsx`, and a prominent crimson **`RSVP`** (`报名`) indicator pill immediately before the Header Bell whenever an active public RSVP event is open.
  - **Compact Header Language Toggle & `1024px` Tablet Fix (`v0.6.7`, `v0.6.8`)**: Replaced the two-button `EN | 中文` segment in `Header.tsx` with a single compact `🌐 EN / 中文` cycling button, made **Admin Docs** cards 7 & 8 full page width, and tightened `lg:` (`1024px`) desktop header spacing so active RSVP pills render with `0px` horizontal overflow across `390px`, `1024px`, and `1440px` viewports.

---

### [v0.5.8 – v0.6.2] — 2026-12-28
**Feature, RBAC & Production Release: Scoped `editor` Role, Official Email Allocation, About Portal Popup & Synology NAS Deployment**
- **Type**: `feat` / `fix` / `style` / `chore` / `docs`
- **Scope**: `server/src/auth.ts`, `server/src/index.ts`, `server/src/seed.ts`, `server/src/routes/auth.ts`, `server/src/routes/adminPosts.ts`, `server/src/routes/adminMedia.ts`, `server/src/routes/adminSettings.ts`, `server/src/routes/association.ts`, `server/src/routes/public.ts`, `client/src/lib/emails.ts`, `client/src/components/AboutPortalModal.tsx`, `client/src/admin/AdminLayout.tsx`, `client/src/admin/AdminRoutes.tsx`, `client/src/admin/SettingsPage.tsx`, `client/src/admin/SecurityPage.tsx`, `client/src/admin/PostsListPage.tsx`, `client/src/admin/MediaLibraryPage.tsx`, `client/src/admin/MessagesAdminPage.tsx`, `client/src/admin/AnnouncementsAdminPage.tsx`, `client/src/admin/AdminDocsPage.tsx`, `docker-compose.synology.yml`, `docs/ADMIN_GUIDE.md`
- **Key Deliverables**:
  - **Scoped Content Editor Role (`v0.6.0`, `v0.6.2`)**: Added 3-tier RBAC (`admin`, `sitemgr`, `editor`) with auto-seeded `editor` account (`Content Editor`), role selector in **Security → Add Portal Account**, and strict API + UI enforcement blocking `editor` (`403`/`401`) from Site Settings, Member Registrations, Contact Messages, Council Access, `Council Only` announcements, the `council` page, Internal Archive documents (`/media/docs/*`), and Admin Docs. Added a full 3-role comparison matrix to both **Admin Docs** and [docs/ADMIN_GUIDE.md](./docs/ADMIN_GUIDE.md).
  - **Dynamic Official Email Allocation (`v0.5.9`, `v0.6.1`)**: Added **Site Settings → Official Email Allocation** (under the **General** card) with 1-click presets (`hunanasso@gmail.com` / `@hunan.ca`), dynamically wired across Footer, Contact Us, About Portal, Join Us (including post-submission confirmations), Support Us, Partners, Admin Docs, and legacy post/page HTML bodies.
  - **About Portal Popup & Navigation Clarity (`v0.5.8`, `v0.6.1`, `v0.6.2`)**: Built the bilingual **About Portal** modal (`ⓘ About` in Footer + clickable version badge in the full-width 1-line Admin footer) with live `VERSION` and archive metrics, `0.0px` flush title/subtitle alignment on desktop (`564px`), and responsive mobile clamping (`0px` overflow at `390px`). Renamed Association pages to **Council Directory** (`理事会名录`) and **Internal Archive 🔒** (`内部档案`).
  - **Admin Studio Ergonomics & Media Hygiene (`v0.5.9`–`v0.6.2`)**: Reorganized the Admin sidebar with a content/operations divider and kept **View Live Site** / **Sign Out** anchored right below **Admin Docs**; moved Posts & Media Library pagination inline right before Search; tuned Media Library to 2 rows (`12` items/page); expanded **Message Delivery & Email Forwarding Backup** by default; widened **Emergency Host Recovery Scripts** full-width below 2FA; removed 11 stale `/media/docs/` rows from `media` table (and guarded `/api/admin/media` against `/media/docs/*`); deleted orphaned `post-598.svg`; embedded `2018_summer_gathering_at_bowness_park.mp4` into Post `#1042` (**22/22** videos quoted in posts, original 2018 timestamps preserved).
  - **Synology NAS & Docker Readiness (`v0.5.8`)**: Moved `raw/api/` → `server/seed-data/`, added pull-only `docker-compose.synology.yml` with classic `env_file: - .env`, gitignored/dockerignored `media/images/`, and re-encoded the two >100 MB 2018 videos to <100 MB at full 1080p with original timestamps preserved.

---

### [v0.5.0 – v0.5.7] — 2026-12-27 to 2026-12-28
**Feature & Production Hardening Release: Full Markdown Editor, Membership IDs, Announcements Notifier & Docker Polish**
- **Type**: `feat` / `fix` / `style` / `chore` / `docs`
- **Scope**: `client/src/admin/TipTapEditor.tsx`, `client/src/admin/markdown.ts`, `client/src/admin/PostEditorPage.tsx`, `client/src/admin/RegistrationsAdminPage.tsx`, `client/src/admin/AnnouncementsAdminPage.tsx`, `client/src/admin/AdminLayout.tsx`, `client/src/admin/SecurityPage.tsx`, `client/src/components/AnnouncementBell.tsx`, `client/src/components/Header.tsx`, `client/src/components/ContactSection.tsx`, `server/src/db.ts`, `server/src/index.ts`, `server/src/sanitize.ts`, `server/src/routes/association.ts`, `docker-compose.yml`, `.dockerignore`, `legacy_wp/`, `data/hunanweb.db`
- **Key Deliverables**:
  - **Announcements & Notifier System (`v0.5.4`)**: Added SQLite `announcements` table, public/admin REST APIs, **Admin Panel → Announcements** studio (**Event**, **Training**, **Committee Meeting**, **Notice**), Header **Bell** with crimson unread badge (`localStorage`), bilingual popover, auto-expiry schedules, optional dismissible **Top Banner**, and strict **`Public` vs. `Council Only`** audience privacy (`hasCouncilAccess`).
  - **3-Mode Post & Page Editor + Collapsible Rail (`v0.5.1`, `v0.5.2`)**: Upgraded `TipTapEditor` with **Visual (WYSIWYG)**, **Markdown** (full GFM via `marked` + `turndown-plugin-gfm`, toolbar helpers, Tab indentation, Media Library insert, and live Split Preview), and **HTML** modes, plus an in-place collapsible vertical **Publishing** rail (`45px × 200px`, doubling editor width `494px → 988px` with `0.0px` top-bar shift). Fixed `390px` header and `1024px` Contact Us map overflows.
  - **Membership IDs & 2018 Roster OCR Import (`v0.5.3`)**: Added `membership_id` (`YYYYNNN` auto-incrementing ID before `Member` in UI and CSV export), sharpened and imported all 63 rows from the 2018-02-02 member sheet (35 Paid/Registered, 22 Unpaid/Pending, 6 `N/A` reserved slots), relocated the private source image to auth-gated `media/docs/drive/0_Admin/`, tightened table widths (`-322px`), and standardized action verb to **Observe**.
  - **Admin Recovery, Date UX & Docker Readiness (`v0.5.0`, `v0.5.5`–`v0.5.7`)**: Kept `Revoke 2FA` permanently visible on managed admin rows, transitioned the repo to **Private** tracking `legacy_wp/` (with 1,404 rewritten offline links) and checkpointed `data/hunanweb.db`, added a non-destructive amber **Session Expired** banner with **Sign In (New Tab)** on `401`, capped `datetime-local` year to 4 digits (`max="9999-12-31T23:59"`), added graceful **`SIGTERM`** shutdown in `server/src/index.ts`, hardened `.dockerignore` and `docker-compose.yml`, and added the Apache 2.0 License section.

---

### [v0.4.0 – v0.4.9] — 2026-12-27
**Feature Release: Security Hardening, Contact Email Backup, Admin Docs, 18px Typography & Docker `.env`**
- **Type**: `feat` / `style` / `chore` / `docs`
- **Scope**: `server/src/mailer.ts`, `server/src/resetPassword.ts`, `server/src/resetMfa.ts`, `server/src/routes/auth.ts`, `client/src/admin/AdminDocsPage.tsx`, `client/src/admin/MessagesAdminPage.tsx`, `client/src/admin/InteractivePageConfigEditor.tsx`, `client/src/pages/HomePage.tsx`, `client/src/index.css`, `docs/ADMIN_GUIDE.md`, `docker-compose.yml`, `.env.example`
- **Key Deliverables**:
  - **Editor Ergonomics & Embedded Council Cards (`v0.4.0`–`v0.4.2`)**: Enabled auto-extending equal-height textareas, moved **Council Cards** inside `Pages → Council Committee`, aligned the Publishing sidecar `0.0px` flush with `View Live`, and matched Join Us ↔ Admin Registrations columns 1:1 (adding `Email` before `Phone#`).
  - **Contact Us SQLite Inbox + Configurable Email Backup (`v0.4.3`, `v0.4.4`)**: Preserved local SQLite storage as the default Contact Us inbox while adding optional **Resend** and **Google App Mail (SMTP)** forwarding to `info@hunan.ca` with **Send Test Email** verification, automatic `.env` write-back sync, and strict secret filtering out of public/settings APIs.
  - **Primary Admin Security Controls, Account CRUD & CLI Recovery (`v0.4.5`, `v0.4.8`)**: Enforced primary-`admin`-only controls (`Force MFA`, `Revoke 2FA`, `Reset Password`, create/delete admin-role accounts) with `403` isolation, MFA enrollment lockout until enrolled, and host CLI recovery scripts (`npm run admin:reset-password`, `npm run admin:reset-mfa`).
  - **Admin Docs, 18px Community Scale & Docker `.env` (`v0.4.6`, `v0.4.7`, `v0.4.9`)**: Built `/admin/docs` and offline `docs/ADMIN_GUIDE.md` covering security, handover, `.env` config, society identity (`5021045017`), and Docker operations; upgraded root typography to `18px` desktop / `16.5px` mobile; added `.env` support in `docker-compose.yml`; renamed `Council` → `Council Committee` and kept the desktop Hero title on a single fluid row.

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
