# Western Canada Hunan Association (`hunanweb`) — Local Full-Stack Revival Design Spec

**Date:** 2026-12-26  
**Project Root:** `d:\projects\hunanweb`  
**Status:** Ready for Review

---

## 1. Purpose & Goals

Revive the archived **Western Canada Hunan Association (加西湖南同乡会)** website (`hunanweb.wordpress.com`) as a self-contained, modern, bilingual full-stack web application backed by a local SQLite3 database and an integrated password-protected CMS Admin Panel.

### Core Requirements
1. **Zero Data Loss:** Migrate all 120 published posts, 5 static pages (`About`, `Membership`, `Org Chart`, `Partnership`, `Support`), 4 categories (`Events`, `Training`, `Sharing`, `Uncategorized`), 3 tags (`tax`, `Video`, `Webinar`), 1 comment, site logo/favicon, and exact original ISO-8601 publish/modified timestamps from `raw/api/*.json` into SQLite3.
2. **Clean Media Organization (No Duplication):** Rename `./media/wp-content/uploads/` to `./media/images/` and `./media/videopress/` to `./media/video/`, download the official emblem (`sun_red_white.png`) and icon (`cropped-sun_red_white-2.png`) locally into `./media/images/2017/08/`, and rewrite all content/media URLs to clean root-relative paths (`/media/images/...` and `/media/video/...`).
3. **Sleek Modern Public Portal:** Replace the dated WordPress look with a refined, bilingual editorial community portal featuring instant full-text search, a magazine/bento homepage, dedicated Events & Training showcases, a Dark Cinema Video Theater, a Photo & Video Gallery with full-screen Lightbox, and comfortable article reading pages.
4. **Decent Full CMS Admin Panel (`/admin`):** Password-protected admin studio with dashboard analytics, rich TipTap WYSIWYG editor (plus raw HTML toggle), editable publish timestamps, Media Library with drag-and-drop uploads & folder sync, Category/Tag management, Comment moderation, and Site Settings.
5. **Portable Single-Server Architecture:** Runs locally with zero external cloud dependencies or Windows C++ compiler requirements (Node 24 built-in `node:sqlite`), and can later be deployed directly to any low-cost VPS when a new domain is registered.

---

## 2. Technology Stack

| Layer | Technology | Rationale |
|---|---|---|
| **Runtime** | Node.js `v24.18.0` (already installed) | Single unified runtime; includes built-in `node:sqlite` (`DatabaseSync`) |
| **Database** | SQLite 3 via `node:sqlite` (`data/hunanweb.db`) | Zero native compilation risk on Windows, WAL mode, built-in FTS5 full-text search |
| **Backend API** | Express 5 + TypeScript (`tsx` in dev, `tsc` in prod) | Clean REST API, native HTTP `Range` media serving, `multer` file uploads |
| **Frontend** | React 19 + TypeScript + Vite + React Router 7 | Fast dev/build, code-split `/admin` bundle via `React.lazy` |
| **Styling** | Tailwind CSS v4 + `@tailwindcss/typography` | Precise design tokens, responsive layouts, clean bilingual editorial prose |
| **Rich Editor** | TipTap (`@tiptap/react`, StarterKit, Image, Link, Table, Underline, Placeholder) + custom Video node | Modern WYSIWYG with clean HTML output and instant raw HTML source toggle |
| **Icons** | `lucide-react` | Crisp, consistent iconography for both public site and Admin Panel |
| **Sanitization** | `sanitize-html` | Preserves safe rich HTML, `<video>`/`<source>`, and YouTube `<iframe>` embeds while blocking XSS |
| **Testing** | Node built-in test runner (`node --test`) + Vite/TypeScript build + live browser E2E check | Zero extra test framework bloat |

---

## 3. Repository & Directory Structure

Existing cold-archive files (`raw/`, `content/`, `archive_manifest.json`, `archive_wordpress.py`) remain preserved. Media directories are renamed in place without copying 1.6 GB of files.

```text
d:\projects\hunanweb\
├── package.json                  # Root workspace scripts: dev, build, start, seed, test
├── data/
│   └── hunanweb.db               # SQLite3 database (WAL mode, created & seeded by server/src/seed.ts)
├── media/
│   ├── images/                   # Renamed from media/wp-content/uploads/ (+ logo & Admin image/PDF uploads)
│   └── video/                    # Renamed from media/videopress/ (+ Admin video uploads)
├── server/
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── index.ts              # Express app bootstrap (API, /media static with Range, SPA fallback)
│       ├── app.ts                # Testable Express app factory createApp(db, mediaDir)
│       ├── db.ts                 # SQLite schema, migrations, FTS5 sync helpers
│       ├── auth.ts               # scrypt password hashing, HttpOnly cookie sessions, requireAuth middleware
│       ├── sanitize.ts           # Safe HTML sanitizer (allows safe prose, local video, YouTube iframe)
│       ├── seed.ts               # Idempotent importer: raw/api/*.json + media/ -> data/hunanweb.db
│       └── routes/
│           ├── public.ts         # Read-only public site endpoints (/api/public/*)
│           ├── auth.ts           # Login, logout, me, change-password (/api/auth/*)
│           ├── adminPosts.ts     # Posts & Pages CRUD + FTS sync (/api/admin/posts/*)
│           ├── adminMedia.ts     # Media list, upload, metadata update, delete, disk sync (/api/admin/media/*)
│           ├── adminTaxonomies.ts# Categories, tags, comments moderation (/api/admin/categories, /tags, /comments)
│           └── adminSettings.ts  # Site settings & dashboard stats (/api/admin/settings, /stats)
│   └── tests/
│       └── api.test.ts           # Automated integration tests on isolated temp SQLite DB
├── client/
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts            # Dev proxy /api & /media -> http://127.0.0.1:3001
│   ├── index.html
│   └── src/
│       ├── main.tsx
│       ├── App.tsx               # Public routes + lazy-loaded /admin/* routes
│       ├── lib/api.ts            # Typed fetch client + types
│       ├── components/           # Header, Footer, SearchModal (Cmd+K), PostCard, Lightbox, VideoModal
│       ├── pages/                # HomePage, ArchivePage, PostPage, StaticPage, GalleryPage
│       └── admin/                # AdminLayout, LoginPage, DashboardPage, PostsListPage, PostEditorPage,
│                                 # MediaLibraryPage, MediaPickerModal, TaxonomiesPage, SettingsPage
├── raw/                          # Untouched WordPress API JSON backup
├── docs/superpowers/specs/       # Design specs
└── archive_wordpress.py          # Updated paths for media/images & media/video
```

---

## 4. Media Folder Migration & URL Normalization

Before seeding the database:
1. Rename `./media/wp-content/uploads/` → `./media/images/` and remove the empty `./media/wp-content/` wrapper.
2. Rename `./media/videopress/` → `./media/video/`.
3. Download the association's official logo (`sun_red_white.png`) and site icon (`cropped-sun_red_white-2.png`) into `./media/images/2017/08/` so zero external WordPress.com URLs remain.
4. During `seed.ts`:
   - All `hunanweb.wordpress.com/wp-content/uploads/...`, `hunan.ca/wp-content/uploads/...`, `hunanweb.files.wordpress.com/...`, and `i0.wp.com/.../wp-content/uploads/...` references in post/page HTML, featured images, and attachments are rewritten to `/media/images/...`.
   - All 24 VideoPress embeds (`video.wordpress.com/embed/<GUID>` and `videos.files.wordpress.com/<GUID>/...`) are rewritten to clean HTML5 `<video controls preload="metadata" poster="/media/video/<GUID>/<poster>"><source src="/media/video/<GUID>/<video>.mp4" type="video/mp4"></video>` tags.
   - Internal links pointing to `hunanweb.wordpress.com/...` or `hunan.ca/...` posts/pages are rewritten to `/post/:id/:slug` or `/page/:slug`.
   - Every file under `./media/images/` and `./media/video/` is scanned and registered in the SQLite `media` table (storing file path, size, MIME type, media kind, poster link for videos, and file mtime as `uploaded_at`).

---

## 5. SQLite3 Database Schema (`data/hunanweb.db`)

SQLite is opened with `PRAGMA journal_mode = WAL;` and `PRAGMA foreign_keys = ON;`.

```sql
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL CHECK(type IN ('post', 'page')) DEFAULT 'post',
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  excerpt TEXT NOT NULL DEFAULT '',
  content_html TEXT NOT NULL DEFAULT '',
  plain_text TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK(status IN ('published', 'draft', 'archived')) DEFAULT 'published',
  featured_image TEXT NOT NULL DEFAULT '',
  cover_image TEXT NOT NULL DEFAULT '',
  author_name TEXT NOT NULL DEFAULT 'Western Canada Hunan Association',
  published_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  original_url TEXT NOT NULL DEFAULT '',
  is_featured INTEGER NOT NULL DEFAULT 0,
  reading_minutes INTEGER NOT NULL DEFAULT 1,
  UNIQUE(type, slug)
);

CREATE INDEX IF NOT EXISTS idx_posts_type_status_date ON posts(type, status, published_at DESC);

CREATE VIRTUAL TABLE IF NOT EXISTS posts_fts USING fts5(
  title,
  excerpt,
  plain_text,
  content='posts',
  content_rowid='id',
  tokenize='unicode61'
);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS post_categories (
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  PRIMARY KEY (post_id, category_id)
);

CREATE TABLE IF NOT EXISTS tags (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS post_tags (
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (post_id, tag_id)
);

CREATE TABLE IF NOT EXISTS media (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  file_path TEXT NOT NULL UNIQUE,
  filename TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  media_kind TEXT NOT NULL CHECK(media_kind IN ('image', 'video', 'document')),
  size_bytes INTEGER NOT NULL DEFAULT 0,
  poster_path TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL DEFAULT '',
  alt_text TEXT NOT NULL DEFAULT '',
  post_id INTEGER REFERENCES posts(id) ON DELETE SET NULL,
  uploaded_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_media_kind_date ON media(media_kind, uploaded_at DESC);

CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  content_html TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('approved', 'pending', 'spam')) DEFAULT 'approved',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS site_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
```

### FTS5 Synchronization & CJK Search
- Whenever a post/page is inserted, updated, or deleted via `seed.ts` or Admin routes, `plain_text` is extracted by stripping HTML tags and `posts_fts` is kept synchronized via SQLite triggers (`AFTER INSERT`, `AFTER UPDATE`, `AFTER DELETE`).
- Because Chinese phrases without spaces do not always split into whitespace tokens under `unicode61`, public search queries combine `posts_fts MATCH` with a fallback `LIKE '%query%'` on `title` / `plain_text` so both English and Chinese substrings match reliably and instantly across all 125 items.

---

## 6. Public Community Portal UX & Visual Design

### Design Tokens
- **Canvas:** `#FAF8F5` (warm alabaster)
- **Elevated Surface:** `#FFFFFF` with hairline `1px solid #E7E2DA`
- **Dark Showcase Bands (Hero Accent & Video Theater):** `#141312` (deep obsidian) with `#F5F2EC` text
- **Signature Brand Accent:** `#C42026` (Hunan Crimson, hover `#9E181D`), soft tint `#FDF2F2`
- **Primary Ink / Secondary Ink:** `#181715` / `#625D56`
- **Typography:**
  - Display / Headings: `"Noto Serif SC", "Georgia", "Songti SC", serif`
  - Body / UI: `"Inter", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`

### Public Routes & Features
1. **Global Chrome:**
   - **Glassmorphic Sticky Header (`backdrop-blur-md`):** Official emblem (`/media/images/2017/08/sun_red_white.png`), site title, clean links (**Home**, **Stories**, **Events**, **Training**, **Gallery**, **About**, and **Organization ▾** dropdown containing *Membership*, *Org Chart*, *Partnership*, *Support*), plus a **`⌘K` Search trigger** button.
   - **Instant Search Modal (`⌘K` / `Ctrl+K`):** Queries `/api/public/search?q=...` live, returning matching posts, pages, and videos with keyboard navigation (`↑`/`↓`/`Enter`/`Esc`).
   - **Footer:** Association branding, quick links, yearly archive links, copyright/editable footer text, and a discreet **Admin Panel** link (`/admin`).
2. **`/` — Home Page:**
   - **Editorial Split Hero:** Bilingual masthead (*Western Canada Hunan Association · 加西湖南同乡会*), editable subtitle, quick CTAs (*Explore Stories*, *Watch Videos*, *Membership*), paired with a large **Featured Spotlight** card (Admin-pinned post or latest post with a cover image).
   - **Bento / Editorial Stories Grid:** Asymmetric lead story card + sleek 3-column grid of recent stories (consistent 16:10 covers, category pills, exact publish date, reading-time estimate, subtle hover lift) + link to browse all 120 stories.
   - **Community Pillars (Events & Training):** Dual showcase panels for **Events** (15 celebrations & galas) and **Training** (50 seminars, Python & tax webinars) with live latest items and counts.
   - **Dark Cinema Video Reel:** Full-width deep obsidian band showcasing playable cards from the 24 archived HD videos with poster frames and an instant **Theater Video Modal** player, plus link to `/gallery?tab=video`.
   - **Interactive Year Timeline (`2017`–`2024`):** Horizontal pill strip showing post count per year, linking into `/year/:year`.
3. **`/posts`, `/category/:slug`, `/tag/:slug`, `/year/:year` — Stories Archive:**
   - Live search box, category filter pills, year selector, sort (`Newest` / `Oldest`), paginated 3-column grid.
4. **`/post/:id/:slug` (and `/post/:id`) — Article Reader:**
   - Top scroll reading-progress bar, editorial title header, exact publish & modified dates, author, category/tag pills, copy-link button, clean typographic prose, click-to-zoom **Full-Screen Photo Lightbox** (`←`/`→`/`Esc`), native HTML5 video players, thumbnail Previous/Next post cards, and approved comments list.
5. **`/page/:slug` — Association Pages:**
   - Renders `About`, `Membership`, `Org Chart`, `Partnership`, `Support` (and any newly created pages) with an interactive sidebar switcher across all published pages.
6. **`/gallery` — Photo & Video Gallery:**
   - **Videos tab:** Dark-accented theater grid of all archived HD videos (playable inline or in Theater Modal, with direct link to each video's parent post).
   - **Photos tab:** Responsive masonry grid of community photos filterable by year (`2017`–`2024`) with full-screen Lightbox navigation and pagination/load-more.

---

## 7. Admin Panel (`/admin/*`)

Lazy-loaded (`React.lazy`) so public visitors download zero admin/editor JS.

### Authentication & Sessions
- Default admin created on seed: username `admin`, password from `ADMIN_PASSWORD` env var (defaults locally to `hunan2026!`, clearly logged during seed and changeable in Admin Settings).
- Password storage: `crypto.scryptSync` with 16-byte random salt, verified via `crypto.timingSafeEqual`.
- Session tokens: 32 random bytes, SHA-256 hashed in SQLite `sessions` table, delivered as `HttpOnly`, `SameSite=Lax` cookie (`hunan_session`, 7-day expiry).
- Unauthenticated visits to `/admin/*` redirect to `/admin/login`; unauthenticated calls to `/api/admin/*` return `401 Unauthorized`.

### Admin Views
1. **`/admin` — Dashboard:** Summary KPIs (Published Posts, Drafts, Pages, Total Media Files & Storage MB/GB, Videos), quick actions (**+ New Post**, **+ New Page**, **Upload Media**), and 10 most recent posts with direct Edit links.
2. **`/admin/posts` & `/admin/pages` — Content Managers:** Searchable table with status tabs (`All`, `Published`, `Draft`, `Archived`), category filter, Featured star toggle, status badge, publish date, quick Edit / View / Delete actions.
3. **`/admin/posts/new`, `/admin/posts/:id/edit`, `/admin/pages/new`, `/admin/pages/:id/edit` — Rich Editor:**
   - **TipTap WYSIWYG Editor** with formatting toolbar (H2/H3, Bold, Italic, Underline, Bullet/Ordered List, Blockquote, Link, Table, Insert Image, Insert Video via **Media Picker Modal**) + **Visual / Raw HTML** mode toggle.
   - **Right Inspector Sidebar:** Status selector, **Editable Publish Date & Time** (`datetime-local`), Slug field (auto-slugify button), Featured Image preview + Media Picker, Pin to Homepage toggle, Categories checkboxes, Tags selector, Excerpt textarea, Save / Preview / Delete buttons.
4. **`/admin/media` — Media Library:**
   - Drag-and-drop multi-file uploader (`POST /api/admin/media/upload`, up to 250 MB per file; images & documents saved to `media/images/YYYY/MM/`, videos saved to `media/video/YYYY/MM/`).
   - Filter tabs (`All`, `Images`, `Videos`, `Documents`), filename search, pagination, detail drawer (edit title/alt text, copy `/media/...` URL, delete file + DB record), and **Sync Media Folder** button (`POST /api/admin/media/sync`) to index files dropped directly into `media/`.
5. **`/admin/taxonomies` — Categories, Tags & Comments:** Inline create/edit/delete for categories and tags (with live post counts) + comment approval/deletion tab.
6. **`/admin/settings` — Site Settings & Security:** Edit `site_name`, `site_tagline`, `hero_title`, `hero_subtitle`, `footer_text`, `contact_email`, pick `logo_path` from Media Library, and **Change Admin Password** form.

---

## 8. REST API Contract

### Public Endpoints (`/api/public`)
- `GET /api/public/site` — Site settings, nav pages, categories (with counts), tags, yearly counts, and summary stats.
- `GET /api/public/home` — Featured post, latest 9 posts, latest Events (4), latest Training (4), featured Videos (6), yearly counts.
- `GET /api/public/posts` — Query params: `q`, `category`, `tag`, `year`, `sort` (`newest`|`oldest`), `page`, `limit`.
- `GET /api/public/posts/:id` — Single published post (with categories, tags, approved comments, `prev`, `next`).
- `GET /api/public/pages/:slug` — Single published page + list of all published pages.
- `GET /api/public/gallery` — Query params: `kind` (`video`|`image`), `year`, `page`, `limit`.
- `GET /api/public/search` — Query param: `q` (returns top matching posts, pages, and videos for `⌘K` modal).

### Auth Endpoints (`/api/auth`)
- `POST /api/auth/login` — `{ username, password }` → sets session cookie, returns user profile.
- `POST /api/auth/logout` — Deletes session from SQLite and clears cookie.
- `GET /api/auth/me` — Returns current authenticated admin user or `401`.
- `POST /api/auth/change-password` — `{ currentPassword, newPassword }` (requires auth).

### Admin Endpoints (`/api/admin`, all protected by `requireAuth`)
- `GET /api/admin/stats` — Dashboard KPIs and recent posts.
- `GET /api/admin/posts` — Filterable by `type`, `status`, `category`, `q`, `page`, `limit`.
- `GET /api/admin/posts/:id` — Full post/page record for editor.
- `POST /api/admin/posts` — Create post or page.
- `PUT /api/admin/posts/:id` — Update post or page (including `published_at`, `is_featured`, categories, tags).
- `DELETE /api/admin/posts/:id` — Delete post or page.
- `GET /api/admin/media` — Filterable by `kind`, `q`, `page`, `limit`.
- `POST /api/admin/media/upload` — Multipart upload (`files[]`) to `media/images/YYYY/MM/` or `media/video/YYYY/MM/`.
- `PATCH /api/admin/media/:id` — Update `title` and `alt_text`.
- `DELETE /api/admin/media/:id` — Delete DB record and file safely within `media/`.
- `POST /api/admin/media/sync` — Scan `media/images/` and `media/video/` to register any manually added files.
- `GET/POST/PUT/DELETE /api/admin/categories`, `/api/admin/tags`
- `GET/PATCH/DELETE /api/admin/comments`
- `GET/PUT /api/admin/settings`

---

## 9. Error Handling, Security & Testing Plan

- **Path Traversal Guard:** Every media delete/upload validates `path.resolve(...)` strictly inside `media/images` or `media/video`.
- **HTML Sanitization:** `sanitize-html` strips `<script>`, inline `on*` event handlers, and `javascript:` URLs while explicitly allowing `<video>`, `<source>`, `<img>`, `<figure>`, `<figcaption>`, tables, and `https://www.youtube.com/embed/...` iframes.
- **Automated Backend Tests (`server/tests/api.test.ts`):**
  1. Seeder test: verifies all 120 posts, 5 pages, exact timestamps, zero `wp-content/uploads` or `hunan.ca` URLs remaining in `content_html`, and media table indexing.
  2. Public API test: pagination, category/year filtering, bilingual English & Chinese search, single post prev/next, gallery endpoints.
  3. Auth test: rejects unauthenticated `/api/admin/*` (`401`), login success/failure, session cookie verification, logout invalidation, password change.
  4. Admin CRUD test: create/edit/publish/delete post with custom `published_at`, media upload + delete on temp media dir, category CRUD, site settings update.
- **Production Build & Browser Verification:**
  1. `npm run build` compiles server TypeScript and client Vite production bundle cleanly with zero errors.
  2. Single production server (`npm start` on `http://127.0.0.1:3000`) verified live in browser across Home, `⌘K` search, Post Reader + Lightbox, Video playback, Gallery, Association Pages, and full Admin Panel flow (login, dashboard, post editor, media library, settings).
