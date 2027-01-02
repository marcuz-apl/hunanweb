# Western Canada Hunan Association (`hunanweb`)

> **Current Release:** `v0.9.6` · **Repository:** Private · [Changelog](./CHANGELOG.md) · [Release Notes](./docs/RELEASE_NOTES.md) · [Admin Operations Handbook](./docs/ADMIN_GUIDE.md)

Modern bilingual full-stack revival of **Western Canada Hunan Association (加西湖南同乡会)** — migrated from `hunanweb.wordpress.com` into a self-contained **React + TypeScript + Tailwind CSS + Express + SQLite3** community portal and CMS Admin Panel.

## Features
- **Public Community Portal (`/`)**: Compact single-icon **EN / Secondary Language** (`中文` / `FR` / `ES` / `DE`) cycling toggle (persisted in `localStorage`), Header **Events & Notices Bell** notifier + crimson **`RSVP`** indicator pill (for active RSVP-enabled events) + optional urgent **Top Banner**, clickable **Venue & GPS Directions** (`Google Maps`, `Apple Maps`, and `geo:` GPS apps), bilingual **Event RSVP Sign-Up Sheet** (`/rsvp/:id` with WeChat & WhatsApp IDs and live capacity enforcement), responsive single-row desktop Ken Burns photo slideshow hero, asymmetric latest stories grid, Community Events & Training showcases, warm sandstone **Community Media Theater** (`/gallery`) with Photo & Video Lightbox, bilingual `⌘K` instant search (SQLite FTS5 + CJK substring matching), Contact Us form, dynamic **WeChat / WhatsApp Open Graph cards** + live **`/robots.txt` & `/sitemap.xml`**, and structured Association pages (**Who We Are**, **Join Us**, **Support Us**, **Partners**, **Council Directory**, **Internal Archive 🔒**).
- **Council Committee Portal (`/page/internalarchive`)**: Protected internal society archive gated by an admin-managed email allowlist + optional passcode, with **Local / Parallel / Google Drive** storage modes and a built-in server-side **Inline Document Previewer** supporting PDF (including Adobe LiveCycle XFA forms via lazy-loaded `pdfjs-dist`), DOCX, XLSX/XLS/CSV, TXT, images, and MP4 video.
- **CMS Admin Panel (`/admin`)**:
  - **4-Tier Role-Based Access Control (`admin` / `sitemgr` / `editor` / `eventmgr`) & MFA (`/admin/security`)**: Primary `admin` (account governance), `sitemgr` (`admin` role, full CMS + private ops), `editor` (`editor` role, strictly day-to-day Posts, Pages, Categories & Tags, Media Library, Public Announcements, and own password/2FA), and `eventmgr` (`eventmgr` role, strictly Dashboard, Public Events/RSVPs/`Door Check-In QR`, Media Library with **own-upload** rename/delete ownership, and own password/2FA — blocked `403` from Posts, Pages, Taxonomies, Registrations, Guests, Settings, and `Council Only` items). Supports `scrypt` passwords, RFC 6238 TOTP Authenticator MFA + 8 recovery codes, **Force MFA**, **Revoke 2FA**, and host CLI lockout recovery scripts.
  - **Site Settings, Hero Slideshow, Multi-Language Branding & Rolling SQLite Backups (`/admin/settings`)**: Fully centralized organization branding (`site_name`, `site_short_name`, `site_legal_name`, `cms_title`, `default_author`, `file_prefix`, `site_location`, `site_domain`), **Homepage Hero Slideshow** controls (**Dynamic / Random Pick** `3`–`12` photos vs **Manual Selection** with Media Library picker, EN/Secondary Language captions, crop focus, and reordering), **4-option Secondary Language** selector (`zh`, `fr`, `es`, `de`) with **1-Click Auto-Translate** (`POST /api/admin/translate`), **Media Library upload/pickers** for Logo, Emblem, and Join Us Banner (plus optional runtime `./public:/app/public` Docker override), dynamic Official Email Allocation, hot-safe compacted SQLite `.db` snapshot (`VACUUM INTO`), and configurable rolling snapshots (`off` / `6h` / `12h` / `daily` / `weekly`, last 7 kept in `./data/backups/`).
  - **Posts, Pages & Media (`/admin/posts`, `/admin/pages`, `/admin/media`)**: Inline pagination & filters, auto-generated covers for text/YouTube posts, drag-and-drop page ordering synced to the live **Association ▾** menu, structured bilingual visual editors for Association pages (including embedded **Council Cards**), collapsible vertical **Publishing** sidecar rail, **3-mode Visual (TipTap WYSIWYG) / Full GFM Markdown (with live split preview) / Raw HTML** editor, and 2-row paginated Media Library.
  - **Events, Notices & Polls (`/admin/events-notices`)**: Publish bilingual **Events**, **Trainings**, **Committee Meetings**, **Notices**, or **admin-defined custom categories** to the Header **Bell** notifier (with unread badge, popover panel, auto-expiry scheduling, optional urgent **Top Banner**, and **Public vs Council Only** audience privacy), attach clickable **Venue & GPS addresses** (launching Google Maps, Apple Maps, or native GPS apps), enable **Event RSVP** with guest capacity, crimson Header **`RSVP`** pill, **`Door Check-In QR`** poster + `/checkin/:id` self check-in (with live `4s` refresh, automatic arriving guest-count adjustment, and Member-bridged matching), and CSV export, and run **Public or Council-Only Polls** (top sub-tab `Polls`) with **live embedded poll posts (`[[poll:ID]]`) + ticking deadline countdown**, **1-click Email / WeChat / WhatsApp ballots**, downloadable **QR codes**, and CSV results export.
  - **Activity & Logs (`/admin/activity`)**: Merged **Visitor Log** (10/page pagination, shortened GUID, IP, Cloudflare-aware GeoIP Country & State/Province/City, single-line `Visited At`, stay duration, per-session `Views`, tab-bar **Top Locations** dropdown + right-aligned KPI pills, styled confirmation modals for **Delete 0s stay** / row delete, and **Export CSV**) and immutable **Admin Audit Log** (10/page pagination + right-aligned KPI pills) in a single tabbed workspace.
  - **Registrations, Guests & Docs (`/admin/registrations`, `/admin/messages`, `/admin/docs`)**: Association Member Registrations with `YYYYNNN` **Membership ID** (auto-reclaiming released IDs & `409` duplicate guard), `Reg Year` filter, `Updated` timestamp column, 10/page header pagination, **Merge Duplicate Member IDs** modal (**Manual Merge** default + **Auto-Merge** slider honoring legacy ID & initial registration date), automatic **Tier `1` (`Paid`/`Volunteer`) / `2` (`Unpaid`)** classification, **Incomplete Info** filters, **1-Click Digital Card & Update Links** + **Batch Email Reminders** (synced across all active filters), prominent Azure/Navy self-service **Update My Info** (`2-of-5` verification + **Digital Member Card QR** on `/page/members`), dedicated **Guests** tab with 1-click **Promote to Member**, Contact Us SQLite inbox with **Resend** / **Google App Mail** backup synced to `.env`, and a built-in **Admin Docs** operations manual (also available offline in [docs/ADMIN_GUIDE.md](./docs/ADMIN_GUIDE.md)).
- **Portable SQLite3 Database (`data/portal.db`, with `data/hunanweb.db` legacy fallback)**: Built on Node 24's native `node:sqlite` (WAL mode + FTS5) — zero native C++ build dependencies on Windows. Excluded from Git (`data/*.db`) and Docker images so live member data, credentials, and visitor logs stay strictly on your host; back up anytime via **Admin Panel → Site Settings → Database Backup**.
- **Organized Local Media & Legacy Archive**:
  - `./media/images/` — Curated, deduplicated, descriptive-named community photos & auto-generated covers (excluded from Git & Docker images; mounted locally via `./media`).
  - `./media/video/` — 22 standardized `YYYY/MM/` HD community videos & posters (excluded from Git due to size; kept locally).
  - `./media/docs/` — Private Council Portal archives (`./media/docs/drive/`, auth-gated and excluded from Git).
  - `./server/seed-data/` — Initial WordPress JSON API dump and media rename manifests used by `npm run seed` and `npm test`.
  - `./legacy_wp/` — Tracked historical WordPress offline archive (`archive_wordpress.py`, `archive_manifest.json`, `index.html`, and `content/` with updated local media links; excluded from Docker images).

## Quick Start (Requires Node.js 24+)

```bash
# 1. Install dependencies
npm run install:all

# 2. (Optional) Create local .env from template for port/email/credentials
cp .env.example .env

# 3. Seed SQLite3 database from server/seed-data/*.json and media/ (only needed if data/portal.db or data/hunanweb.db is absent)
npm run seed

# 4. Build server & client and start production server
npm run build
npm start
```

Open:
- **Public Website:** `http://127.0.0.1:6010/`
- **Admin Panel:** `http://127.0.0.1:6010/admin` (change default passwords and enable 2FA immediately in **Admin → Security**)

## Development, Testing & Recovery

```bash
npm run dev                                        # Express API (tsx watch) + Vite frontend concurrently
npm test                                           # Node built-in seeder, association & REST API test suite
npm run admin:reset-password -- NewStrongPass123!  # Emergency server-side password reset for admin
npm run admin:reset-mfa                            # Emergency server-side 2FA revoke for admin
```

## Docker Deployment

```bash
# Local dev/build (mounts ./data and ./media; requires .env)
docker compose up -d --build

# Build & push from WSL for Synology NAS (classic manifest, Synology-compatible)
docker buildx build --platform linux/amd64 --provenance=false --sbom=false \
  -t <your-registry>/hunanweb:v0.9.3 -t <your-registry>/hunanweb:latest --push .

# On Synology NAS: copy docker-compose.synology.yml -> docker-compose.yml, .env, data/, media/
docker-compose pull && docker-compose up -d

# Run emergency admin recovery inside the running container
docker compose exec hunanweb node server/dist/resetPassword.js NewStrongPass123!
docker compose exec hunanweb node server/dist/resetMfa.js
```

## License

Copyright © 2026 Western Canada Hunan Association (加西湖南同乡会).

Licensed under the **Apache License, Version 2.0** (the "License"); you may not use this software except in compliance with the License. You may obtain a copy of the License at:

https://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software distributed under the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied. See the License for the specific language governing permissions and limitations under the License.
