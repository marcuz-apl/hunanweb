# Western Canada Hunan Association (HAWC) — Admin Operations Handbook

> **Audience:** Authorized Site Administrators (`admin` and `sitemgr` accounts).
> **Note:** Never commit real passwords, `.env`, `data/*.db`, `media/docs/`, or `media/video/` to Git.

---

## 1. Official Society Reference

| Field | Value |
| --- | --- |
| Legal Name | `HUNAN ASSOCIATION OF WESTERN CANADA` |
| Alberta Corporate Access Number | `5021045017` |
| Incorporation Date | `2017-11-24` (Alberta Societies Act) |
| Annual Return Filing | Due after November 30 each year (Service Alberta Form `REG3185`) |
| General & Contact Email | `info@hunan.ca` |
| Finance & E-Transfer Email | `finance@hunan.ca` |
| Council Google Drive Backup Account | `HunanAsso@gmail.com` |

---

## 2. Security, Admin Accounts & Emergency Recovery

### Account Hierarchy
- **`admin` (Primary Administrator):** Full CMS access **plus** exclusive control to **create/delete** additional admin-role accounts and manage them (**Force MFA**, **Revoke 2FA**, **Reset Password**).
- **`sitemgr` (Site Manager):** Full CMS access (`admin` role) and manages their own password, own MFA, and own sessions. Cannot modify `admin`.

### TOTP Multi-Factor Authentication (MFA)
- Compatible with **Google Authenticator**, **Microsoft Authenticator**, **Apple Passwords**, and **1Password**.
- Activating MFA generates **8 single-use Recovery Codes** (download `.txt` or store in a password manager).
- **Force MFA on `sitemgr`:** In **Admin Panel → Security**, `admin` can click **Force MFA** on `sitemgr`. Until `sitemgr` enrolls an authenticator app, both the UI and `/api/admin/*` lock `sitemgr` to `/admin/security`, and `sitemgr` cannot self-disable MFA.
- **If `sitemgr` loses their phone or forgets their password:** `admin` opens **Admin Panel → Security** and clicks **Revoke 2FA** or **Reset Password** on `sitemgr`'s row (confirmed with `admin`'s password). All active `sitemgr` sessions are immediately invalidated.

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

## 3. Council Term Handover Checklist (Every 2 Years)

When a new Council Committee is elected at the AGM:
1. **Update Council Cards:** Open **Admin Panel → Pages → Council Committee** (`/admin/pages` → edit *Council Committee*) to add the new Council term card and mark it as **Current**.
2. **Update Council Portal Access:** Open **Admin Panel → Council Access** to add incoming Council member emails and disable or remove departing members (revoking access immediately terminates their sessions).
3. **Rotate Admin Credentials & MFA:** In **Admin Panel → Security**, update `admin` / `sitemgr` passwords, revoke departing officers' 2FA, and verify **Force MFA** is enabled on `sitemgr`.
4. **Update Donor Honor Roll:** Open **Admin Panel → Pages → Support Us** to add new annual contributions.
5. **Review Member Registrations:** Open **Admin Panel → Registrations** to review pending applicants, approve paid/volunteer members, or move lapsed renewals to **Observer**.
6. **Archive AGM & Annual Return Filings:** Save signed AGM minutes and Service Alberta `REG3185` filings to `./media/docs/drive/` and sync with the Google Drive backup (`HunanAsso@gmail.com`).

---

## 4. Publishing Content: Posts, Pages & Media

- **Posts (`Admin Panel → Posts`):**
  - Supports inline **Categories** and **Status** filters directly on the table headers (plus clickable category/status chips on every row).
  - Click the **Star (`★`)** icon to pin a story to the Homepage Hero spotlight.
  - Posts without an uploaded photo automatically receive a cover image (YouTube HD snapshot for video posts, or a bespoke warm editorial SVG cover).
- **Pages (`Admin Panel → Pages`):**
  - Drag rows by the **grip handle** (or `▲`/`▼` arrows) to arrange the live **Association ▾** dropdown and sidebar order.
  - Clicking **Edit** on built-in Association pages (`Who We Are`, `Join Us`, `Support Us`, `Partners`, `Council Committee`) opens structured bilingual visual editors — no raw HTML required.
  - Click **+ New Page** to create any custom rich-text page using the TipTap editor.
- **Media Library (`Admin Panel → Media Library`):**
  - Uploaded media is organized automatically into `YYYY/MM/snake_case` folders.
  - The public **Gallery (Community Media Theater)** displays both story-quoted media and unquoted archive media.

---

## 5. Council Portal & Document Storage

- **Access Control (`Admin Panel → Council Access`):** Gated by an admin-managed email allowlist plus an optional shared Council passcode. Logged-in `admin` / `sitemgr` sessions unlock the portal automatically.
- **Document Storage Switcher:** Switch anytime between:
  - **Local Only:** Serves from local `./media/docs/drive/` (behind `/media/docs/*` authentication).
  - **Parallel (Local + Google Drive):** Recommended — local inline preview + Google Drive cloud backup link.
  - **Google Drive Only:** Directs Council members straight to the Google Drive folder (`HunanAsso@gmail.com`).
- **Inline Document Previewer:** Clicking files inside the Council Portal previews **PDF** (including **Adobe LiveCycle XFA** forms like Alberta `REG3185` via lazy-loaded `pdfjs-dist`), **DOCX**, **XLSX / XLS / CSV** (with sheet tabs), **TXT**, images, and **MP4** video directly in the browser without downloading. Unsupported formats (`.pptx`, `.doc`, `.psd`) show a clean Download fallback.

---

## 6. Member Registrations & Contact Messages

### Association Member Registrations (`Admin Panel → Registrations`)
- Table columns mirror the public **Join Us** form 1-for-1:
  `Member` · `Email` · `Phone#` · `WeChat` · `WhatsApp` · `Hometown` · `Fee` · `Status` · `Date` · `Actions`
- **Fee:** `Paid`, `Unpaid`, or `Volunteer` (2+ hrs community service).
- **Membership Status:**
  - `Pending` — Newly submitted via `/page/members`, awaiting verification. Click **Approve** to promote to `Registered`.
  - `Registered` — Active full member. Click **Observer** if renewal lapses.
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

## 7. Environment Configuration (`.env.example` & `.env`)

- **`.env.example`** (tracked in Git) documents all supported server and email variables.
- **`.env`** (gitignored in the project root) holds real local/host secrets and is auto-loaded on server startup via Node 22's native `process.loadEnvFile()`.
- When you save **Resend** or **Google App Mail** settings in **Admin Panel → Messages**, the server automatically writes those `MAIL_*`, `RESEND_API_KEY`, and `GMAIL_*` values back into `.env` while keeping your other `.env` lines intact.

```powershell
# First-time setup on a new server
Copy-Item .env.example .env
```

| Variable | Default / Allowed Values | Purpose |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Bind address (`0.0.0.0` behind reverse proxy if needed) |
| `PORT` | `4060` | HTTP server port |
| `DB_PATH` | `./data/hunanweb.db` | Optional custom SQLite database file path |
| `ADMIN_PASSWORD` | *(initial seed only)* | Initial password for `admin` on fresh DB creation |
| `SITEMGR_PASSWORD` | *(initial seed only)* | Initial password for `sitemgr` on fresh DB creation |
| `MAIL_PROVIDER` | `none` \| `resend` \| `gmail` | Contact Us backup email mode (`none` = SQLite only) |
| `MAIL_TO` | `info@hunan.ca` | Destination inbox for forwarded Contact Us copies |
| `MAIL_FROM` | `Western Canada Hunan Association <noreply@hunan.ca>` | Sender header for forwarded emails |
| `RESEND_API_KEY` | *(secret)* | Resend API key when `MAIL_PROVIDER=resend` |
| `GMAIL_USER` | *(e.g. `HunanAsso@gmail.com`)* | Google account used when `MAIL_PROVIDER=gmail` |
| `GMAIL_APP_PASSWORD` | *(16-char secret)* | Google Account 16-char App Password for SMTP |

---

## 8. Server Operations, Backups & Deployment

### Private Host Data (Gitignored — Back Up Regularly!)
These paths are **NOT** stored in GitHub and must be backed up before server migrations or upgrades:
- `data/hunanweb.db` — All posts, pages, page configs, Council cards, member registrations, contact messages, admin users, MFA secrets, and access lists.
- `.env` — Server port and optional Resend / Google App Mail credentials (template tracked in `.env.example`).
- `media/docs/` — Private Council Portal archives (`./media/docs/drive/`).
- `media/video/` — Local H.264 `.mp4` videos and `.poster.jpg` thumbnails.

### Standard Local Build, Test & Run Commands
```powershell
# Install dependencies (root, server, client)
npm run install:all

# Build server (TypeScript) and client (Vite)
npm run build

# Run full integration test suite
npm test

# Start production server (default http://127.0.0.1:4060)
npm start
```

### Docker Deployment (`Dockerfile` & `docker-compose.yml`)
- Base image: **`node:24-alpine`** (multi-stage build; uses built-in `node:sqlite`, zero native C++ build deps).
- Health check: polls `http://127.0.0.1:4060/api/public/site` every 30 seconds.
- Mapped host volumes: `./data:/app/data` (SQLite DB), `./media:/app/media` (images, videos, Council Portal `docs/drive/`), `./raw:/app/raw:ro` (seed archive). Loads host `.env` automatically via `env_file`.

```powershell
# Build image and start container in background (port 4060)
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

### Repository Versioning Convention
- Root `VERSION` file and every commit prefix use plain `v<m.n.p>` (no build number), single-digit `0–9` rollover for `n` and `p`, incrementing `p` on `feat` and `fix` commits only.
