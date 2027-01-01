# Western Canada Hunan Association (HAWC) — Admin Operations Handbook

> **Audience:** Authorized Site Administrators (`admin`, `sitemgr`, and any `admin`-role accounts). Content Editors (`editor` role) operate strictly on Posts, Pages, Categories & Tags, Media Library, and Public Announcements.
> **Repository Privacy:** `marcuz-apl/hunanweb` is a **private** repository. Never commit `.env`, `data/*.db*`, `media/images/`, `media/docs/`, or `media/video/` to Git.

---

## 1. Security, Portal Accounts & Emergency Recovery

### Account Hierarchy
- **`admin` (Primary Administrator):** Full CMS access **plus** exclusive control to **create/delete** additional portal accounts (`admin`, `editor`, or `eventmgr` role) and manage them (**Force MFA**, **Revoke 2FA**, **Reset Password**).
- **`sitemgr` (Site Manager · `admin` role):** Full CMS & operations access (including Site Settings, Member Registrations, Contact Messages, Council Access, Internal Archive, and Admin Docs); manages its own password, own MFA, and own sessions. Cannot modify `admin` or other accounts (`403 Forbidden`).
- **`editor` (Content Editor · `editor` role):** Scoped strictly to day-to-day content operations (Dashboard, Posts, Pages, Categories & Tags, Media Library, and Public Announcements) plus own password/MFA/sessions. Blocked (`403 Forbidden`) from Site Settings, Member Registrations, Contact Messages, Council Access, `Council Only` announcements, Internal Archive documents, and Admin Docs.
- **`eventmgr` (Event Manager · `eventmgr` role):** Scoped to **Dashboard**, **Events, Notices & Polls** (Public events, RSVPs, `Door Check-In QR`, Door Check-In, RSVP CSV export), **Media Library** (view all, upload, rename/delete **own** uploads only; `editor` & `admin` can rename/delete all), and own password/MFA/sessions. Blocked (`403 Forbidden`) from Posts, Pages, Categories & Tags, Registrations, Guests, Site Settings, Messages, Activity Logs, Council Access, and `Council Only` items.

### Role Permissions Comparison (`admin` vs `sitemgr` vs `editor` vs `eventmgr`)

| Capability / Section | `admin` (Primary Admin) | `sitemgr` (`admin` role) | `editor` (`editor` role) | `eventmgr` (`eventmgr` role) |
| :--- | :--- | :--- | :--- | :--- |
| **Dashboard (content & media stats)** | Full | Full | Full | Full |
| **Posts, Pages & Council Directory** | Full CRUD + Pin / Reorder | Full CRUD + Pin / Reorder | Full CRUD + Pin / Reorder | **Blocked (`403`)** |
| **Categories & Tags** | Full CRUD | Full CRUD | Full CRUD | **Blocked (`403`)** |
| **Media Library (images & videos)** | Full (all files) | Full (all files) | Full (all files) | View all + Upload + Own files only |
| **Events, Notices & Polls (Public)** | Full CRUD | Full CRUD | Full CRUD (no RSVP roster) | Full CRUD + **RSVPs & Door Check-In** |
| **Events, Notices & Polls (Council Only & Categories)** | Full CRUD | Full CRUD | **Blocked (`403`)** | **Blocked (`403`)** |
| **Site Settings & Email Allocation** | Full | Full | **Blocked (`403`)** | **Blocked (`403`)** |
| **Member Registrations & Guests (private PII)** | Full + Tier `1`/`2` + CSV | Full + Tier `1`/`2` + CSV | **Blocked (`403`)** | **Blocked (`403`)** |
| **Contact Messages & Email Backup** | Full + SMTP / Resend | Full + SMTP / Resend | **Blocked (`403`)** | **Blocked (`403`)** |
| **Visitor Log (IP, Country & Stay)** | Full + 0s Cleanup | Full + 0s Cleanup | **Blocked (`403`)** | **Blocked (`403`)** |
| **Audit Log & SQLite DB Backup** | Full + Rolling Snapshots | Full + Rolling Snapshots | **Blocked (`403`)** | **Blocked (`403`)** |
| **Council Access & Internal Archive🔒** | Full + Auto-Unlock | Full + Auto-Unlock | **Blocked (`403` / `401`)** | **Blocked (`403` / `401`)** |
| **Admin Docs Handbook** | Full | Full | **Hidden** | **Hidden** |
| **Own Password, 2FA & Sessions** | Full | Full (unless Force MFA) | Full (unless Force MFA) | Full (unless Force MFA) |
| **Create / Delete Accounts, Force MFA, Reset Others** | **Yes (Exclusive)** | No (`403`) | No (`403`) | No (`403`) |
| **Lockout Recovery Method** | Host CLI scripts | By `admin` in Security tab | By `admin` in Security tab | By `admin` in Security tab |

### TOTP Multi-Factor Authentication (MFA)
- Compatible with **Google Authenticator**, **Microsoft Authenticator**, **Apple Passwords**, and **1Password**.
- Activating MFA generates **8 single-use Recovery Codes** (download `.txt` or store in a password manager).
- **Force MFA:** In **Admin Panel → Security**, `admin` can click **Force MFA** on `sitemgr` or any managed admin account. Until they enroll an authenticator app, both the UI and `/api/admin/*` lock them to `/admin/security`, and they cannot self-disable MFA.
- **Lost Phone / Forgotten Password:** On every managed admin row in **Admin Panel → Security**, **`Revoke 2FA`** (active once enrolled) and **`Reset Password`** let `admin` restore access immediately (confirmed with `admin`'s password, invalidating all active target sessions).

### Emergency Host Recovery Scripts (for `admin`)
If **`admin`** ever forgets their password or loses both their phone and recovery codes, run these commands directly on the server host from the project root:

```powershell
# Reset admin password (clears all active admin sessions)
npm run admin:reset-password -- YourNewPassword123!

# Revoke admin 2FA / lost phone (clears all active admin sessions)
npm run admin:reset-mfa

# Optional: target sitemgr from CLI as well
npm run admin:reset-password -- sitemgr TheirNewPassword123!
npm run admin:reset-mfa -- sitemgr
```

---

## 2. Council Term Handover Checklist (Every 2 Years)

When a new Council Committee is elected at the AGM:
1. **Update Council Directory:** Open **Admin Panel → Pages → Council Directory** (`/admin/pages` → edit *Council Directory*) to add the new Council term card and mark it as **Current**.
2. **Update Council Portal Access:** Open **Admin Panel → Council Access** to add incoming Council member emails and disable or remove departing members (revoking access immediately terminates their sessions).
3. **Rotate Admin Credentials & MFA:** In **Admin Panel → Security**, update `admin` / `sitemgr` passwords, revoke departing officers' 2FA, and verify **Force MFA** is enabled on managed accounts.
4. **Update Donor Honor Roll:** Open **Admin Panel → Pages → Support Us** to add new annual contributions.
5. **Review Member Registrations:** Open **Admin Panel → Registrations** to review pending applicants, approve paid/volunteer members, or move lapsed renewals to **Observer**.
6. **Archive AGM & Annual Return Filings:** Save signed AGM minutes and Service Alberta `REG3185` filings to `./media/docs/drive/` and sync with the Google Drive backup (`HunanAsso@gmail.com`).

---

## 3. Publishing Content: Posts, Pages & Media

- **Posts (`Admin Panel → Posts`):**
  - Supports inline **Categories** and **Status** filters directly in the table headers (plus clickable category/status chips on every row).
  - **3-Mode Post & Page Editor:** Switch freely between **Visual (TipTap WYSIWYG)**, **Markdown** (full GitHub-Flavored Markdown with toolbar, live split preview, tables, fenced code blocks, task lists, and Media Library image/video insert), and **Raw HTML**. Click **`›`** on the **Publishing** card to collapse it into a slim vertical right-edge rail for double-width writing space.
  - Click the **Star (`★`)** icon to pin a story to the Homepage Hero spotlight.
  - Posts without an uploaded photo automatically receive a cover image (YouTube HD snapshot for video posts, or a bespoke warm editorial SVG cover).
- **Pages (`Admin Panel → Pages`):**
  - Drag rows by the **grip handle** (or `▲`/`▼` arrows) to arrange the live **Association ▾** dropdown and sidebar order.
  - Clicking **Edit** on built-in Association pages (`Who We Are`, `Join Us`, `Support Us`, `Partners`, `Council Directory`) opens structured bilingual visual editors — no raw HTML required.
  - Click **+ New Page** to create any custom page using the Visual / Markdown / HTML editor.
- **Events, Notices & Polls (`Admin Panel → Events, Notices & Polls`):**
  - Publish bilingual **Events**, **Trainings**, **Committee Meetings**, **Notices**, or **custom categories** (added by `admin`/`sitemgr` via **Manage Categories** or inline **+ Add Category**) directly to the Header **Bell** icon with unread count badge, clickable popover, optional auto-expiry schedule, and optional **Highlight as Top Banner** toggle.
  - Set **Audience** to **Public** (all visitors) or **Council Only** (private Committee Meetings visible only to logged-in Admins and unlocked Council Portal members).
  - Add a **Venue Name** and **GPS Address or Coordinates (`lat, lng`)** on Events, Trainings, Committee Meetings, or custom Venue-enabled categories — clicking the venue opens **Apple Maps** on iOS, **Google Maps** on Android/Desktop, or any native **`geo:` GPS app**.
  - Toggle **Enable Event RSVP** (and optional guest capacity) on any public event to activate a dedicated bilingual `/rsvp/:id` sign-up sheet (capturing Name, Party Size, WeChat ID, WhatsApp ID, Email, Phone, and Notes), display a crimson **`RSVP`** (`报名`) indicator pill before the Header Bell until expiry, and manage or CSV-export attendees directly from **Events & Notices**.
- **Community & Council-Only Polls (`Admin Panel → Events, Notices & Polls → Polls`):**
  - Run bilingual **Public Polls** (single-choice or multi-choice max 2, optional **"Other" write-in** with aggregated public bar & 1-click **Promote to option**, plus 1-click **Create Post** with optional uploaded/library photo & **Pin as #1 Featured** embedding `[[poll:ID]]` with live updating results and a 1-second **deadline countdown**) or private **Council-Only Polls** (1 vote per Council Access email, optional **Anonymous Ballot** mode).
  - Share or distribute ballots across 3 channels: **WeChat / WhatsApp Group Share + downloadable 600px PNG QR Code** (also displayed permanently in the 1/3 right column of every Public Poll), **WeChat / WhatsApp Personal 1-Click Ballots** for both **Registered Members** and **Council Members** (no SMTP required, tracks Voted ✓ / Pending status), or **1-Click Batch Email Ballots** via Resend / Google App Mail. Export tallies anytime as CSV.
- **Media Library (`Admin Panel → Media Library`):**
  - Uploaded media is organized automatically into `YYYY/MM/snake_case` folders.
  - The public **Gallery (Community Media Theater)** displays both story-quoted media and unquoted archive media.

---

## 4. Council Portal & Document Storage

- **Access Control (`Admin Panel → Council Access`):** Gated by an admin-managed email allowlist plus an optional shared Council passcode. Logged-in `admin` / `sitemgr` sessions unlock the portal automatically.
- **Document Storage Switcher:** Switch anytime between:
  - **Local Only:** Serves from local `./media/docs/drive/` (behind `/media/docs/*` authentication).
  - **Parallel (Local + Google Drive):** Recommended — local inline preview + Google Drive cloud backup link.
  - **Google Drive Only:** Directs Council members straight to the Google Drive folder (`HunanAsso@gmail.com`).
- **Inline Document Previewer:** Clicking files inside the Council Portal previews **PDF** (including **Adobe LiveCycle XFA** forms like Alberta `REG3185` via lazy-loaded `pdfjs-dist`), **DOCX**, **XLSX / XLS / CSV** (with sheet tabs), **TXT**, images, and **MP4** video directly in the browser without downloading. Unsupported formats (`.pptx`, `.doc`, `.psd`) show a clean Download fallback.

---

## 5. Member Registrations & Contact Messages

### Association Member Registrations (`Admin Panel → Registrations`)
- Table columns mirror the public **Join Us** form plus a unique `YYYYNNN` **ID**:
  `ID` · `Member` · `Email` · `Phone#` · `WeChat` · `WhatsApp` · `Hometown` · `Fee` · `Status` · `Date` · `Actions`
- **Fee:** `Paid`, `Unpaid`, or `Volunteer` (2+ hrs community service).
- **Membership Status:**
  - `Pending` — Newly submitted via `/page/members`, awaiting verification. Click **Approve** to promote to `Registered`.
  - `Registered` — Active full member. Click **Observe** if renewal lapses.
  - `Observer` — Non-voting / lapsed contact kept for directory reference. Click **Reinstate** to return to `Registered`.
- Use **+ Add Member** for offline/walk-in event sign-ups and **Export CSV** for spreadsheets.

### Contact Messages & Optional Email Backup (`Admin Panel → Messages`)
- **Primary Inbox:** Every Landing Page **Contact Us** submission is always saved into local SQLite (`Admin Panel → Messages`).
- **Optional Email Forwarding Backup (Contact Us Only):** Expand **Message Delivery & Email Forwarding Backup** to switch between:
  - `SQLite Only (Default)`
  - `SQLite + Resend Backup` (forwards to `info@hunan.ca` with `Reply-To` set to the sender)
  - `SQLite + Google App Mail` (16-char Google App Password over SMTP)
- Saving settings in the Admin Panel updates both SQLite and the gitignored project root `.env` file automatically. Use **Send Test Email** to verify credentials.

---

## 6. Environment Configuration (`.env.example` & `.env`)

- **`.env.example`** (tracked in Git) documents all supported server and email variables.
- **`.env`** (gitignored in the project root) holds real local/host secrets and is auto-loaded on server startup via Node 24's native `process.loadEnvFile()`.
- When you save **Resend** or **Google App Mail** settings in **Admin Panel → Messages**, the server automatically writes those `MAIL_*`, `RESEND_API_KEY`, and `GMAIL_*` values back into `.env` while keeping your other `.env` lines intact.

```powershell
# First-time setup on a new server
Copy-Item .env.example .env
```

| Variable | Default / Allowed Values | Purpose |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Bind address (`0.0.0.0` behind reverse proxy if needed) |
| `PORT` | `6010` | HTTP server port |
| `DB_PATH` | `./data/portal.db` *(or legacy `hunanweb.db`)* | Optional custom SQLite database file path |
| `DEEPL_API_KEY` | *(optional)* | Optional DeepL key for Site Settings **Auto-Translate** (falls back to free endpoint when unset) |
| `ADMIN_PASSWORD` | *(initial seed only)* | Initial password for `admin` on fresh DB creation |
| `SITEMGR_PASSWORD` | *(initial seed only)* | Initial password for `sitemgr` on fresh DB creation |
| `EDITOR_PASSWORD` | *(initial seed only)* | Initial password for `editor` on fresh DB creation |
| `MAIL_PROVIDER` | `none` \| `resend` \| `gmail` | Contact Us backup forwarding mode (`none` = SQLite only) |
| `MAIL_TO` | `info@hunan.ca` | Destination inbox for forwarded Contact Us copies |
| `MAIL_FROM` | `Western Canada Hunan Association <noreply@hunan.ca>` | Sender header for forwarded emails |
| `RESEND_API_KEY` | *(secret)* | Resend API key when `MAIL_PROVIDER=resend` |
| `GMAIL_USER` | *(e.g. `HunanAsso@gmail.com`)* | Google account used when `MAIL_PROVIDER=gmail` |
| `GMAIL_APP_PASSWORD` | *(16-char secret)* | Google Account 16-char App Password for SMTP |

---

## 7. Official Society Identity

| Field | Value |
| --- | --- |
| Legal Name | `HUNAN ASSOCIATION OF WESTERN CANADA` |
| Alberta Corporate Access Number | `5021045017` |
| Incorporation Date | `2017-11-24` (Alberta Societies Act) |
| Annual Return Filing | Due after November 30 each year (Service Alberta Form `REG3185`) |
| General & Contact Email | Configured in **Site Settings → Official Email Allocation** (e.g. `hunanasso@gmail.com` or `info@hunan.ca`) |
| Finance & E-Transfer Email | Configured in **Site Settings → Official Email Allocation** (e.g. `hunanasso@gmail.com` or `finance@hunan.ca`) |
| Council Google Drive Backup Account | `HunanAsso@gmail.com` |

---

## 8. Hosting, Docker & Backups

### Activity & Logs + One-Click DB Backup (`admin` / `sitemgr` only)
- **Activity & Logs (`Admin Panel → Activity & Logs`, `/admin/activity`):** Unified workspace with two top sub-tabs:
  - **Visitor Log:** Tracks public portal sessions (shortened GUID, IP address, GeoIP Country & State/Province, single-line `Visited At`, stay duration, and per-session `Views`) with clickable **Top Locations** breakdown pills, Search, **Delete records of 0s stay**, and **Export CSV**.
  - **Audit Log:** Immutable activity trail recording admin sign-ins, account/MFA edits, content mutations, category/RSVP changes, visitor cleanups, and database backup downloads.
- **One-Click SQLite DB Backup (`Admin Panel → Site Settings → Database Backup`):** Downloads a compacted, hot-safe `.db` snapshot created via SQLite `VACUUM INTO` without restarting the container.
- **Dynamic WeChat/WhatsApp OG Cards & SEO:** Every public post, page, and RSVP URL serves dynamic Open Graph preview tags, `/robots.txt`, and `/sitemap.xml` derived automatically from the live request `Host` (excluding `/admin` and `/page/council`).

### Private Repository & Host Backups
- **Tracked in Private GitHub Repo (`marcuz-apl/hunanweb`):**
  - `legacy_wp/` — Historical WordPress offline archiver (`index.html`, `content/`, `archive_wordpress.py`, `archive_manifest.json`; excluded from Docker images).
- **Host-Only Data (Gitignored — Back Up Regularly!):**
  - `data/hunanweb.db` — Live SQLite database (member registrations, RSVPs, messages, visitor logs, credentials, and MFA secrets). Download compacted snapshots anytime via **Admin Panel → Site Settings → Database Backup**.
  - `.env` — Server port and optional Resend / Google App Mail credentials (template tracked in `.env.example`).
  - `media/images/` — Community photos, uploads, and auto-generated covers.
  - `media/docs/` — Private Council Portal archives (`./media/docs/drive/`).
  - `media/video/` — Local H.264 `.mp4` videos and `.poster.jpg` thumbnails.

### Standard Local Build, Test & Run Commands
```powershell
# Install dependencies (root, server, client)
npm run install:all

# Build server (TypeScript) and client (Vite)
npm run build

# Run full automated test suite
npm test

# Start production server (default http://127.0.0.1:6010)
npm start
```

### Docker Deployment (`Dockerfile`, `docker-compose.yml` & `docker-compose.synology.yml`)
- Base image: **`node:24-alpine`** (multi-stage build; uses built-in `node:sqlite`, zero native C++ build deps).
- Health check: polls `http://127.0.0.1:6010/api/public/site` every 30 seconds.
- Mapped host volumes: `./data:/app/data` (SQLite DB), `./media:/app/media` (images, videos, Council Portal `docs/drive/`), and optional `./public:/app/public` (override `portal_logo.png`, `portal_icon.png`, `portal_join_banner.jpg` without rebuilding). Loads host `.env` automatically via `env_file`.
- **Synology NAS Pull-Only Template:** Use `docker-compose.synology.yml` (copied to the NAS as `docker-compose.yml` alongside `.env`, `data/`, and `media/` — no source code or `Dockerfile` needed on the NAS).

```bash
# Build & push from WSL for Synology NAS (avoids BuildKit attestation manifest issues)
docker buildx build --platform linux/amd64 --provenance=false --sbom=false \
  -t <your-registry>/hunanweb:v0.9.2 -t <your-registry>/hunanweb:latest --push .

# Deploy or upgrade on Synology NAS via SSH
docker-compose pull && docker-compose up -d
```

```powershell
# Build image and start container in background (port 6010)
docker compose up -d --build

# View live container logs
docker compose logs -f hunanweb

# Restart or stop container
docker compose restart hunanweb
docker compose down

# Emergency admin recovery inside Docker container (compiled JS — no tsx needed)
docker compose exec hunanweb node server/dist/resetPassword.js YourNewPassword123!
docker compose exec hunanweb node server/dist/resetMfa.js
```

### Database Backup & Emergency Restore (If `hunanweb.db` Corrupts / Portal Unreachable)
Both **Download SQLite Backup** (`hunanweb-backup-YYYY-MM-DD.db`) and **Automatic Rolling Backups** (`./data/backups/hunanweb-auto-*.db`, configurable frequency `off` / `6h` / `12h` / `daily` / `weekly`, last 7 kept) produce single, self-contained SQLite `.db` files via `VACUUM INTO`.

If `data/hunanweb.db` ever becomes corrupted and the Portal / Admin Panel cannot be accessed:

1. **Docker / Synology NAS:**
   ```bash
   # 1. Stop the container (or stop it in Synology Container Manager)
   docker compose down

   # 2. Move the corrupt DB aside and remove stale WAL/SHM files
   mv data/hunanweb.db data/hunanweb.db.corrupt
   rm -f data/hunanweb.db-wal data/hunanweb.db-shm

   # 3. Copy your chosen snapshot into place (example using latest rolling backup)
   cp data/backups/hunanweb-auto-YYYY-MM-DD.db data/hunanweb.db

   # 4. Start the container again
   docker compose up -d
   ```
2. **Local Node.js (`npm start` / `npm run dev`):**
   - Stop the Node.js process, delete any `data/hunanweb.db-wal` / `data/hunanweb.db-shm` files, copy your backup `.db` over `data/hunanweb.db`, and start the server again.

### Repository Versioning Convention
- Root `VERSION` file and every commit prefix use plain `v<m.n.p>` (no build number), single-digit `0–9` rollover for `n` and `p`, incrementing `p` on `feat` and `fix` commits only.
