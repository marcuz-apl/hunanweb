# Western Canada Hunan Association (`hunanweb`) Revival Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and launch a sleek, modern bilingual React + TypeScript + Express + SQLite3 full-stack revival of the Western Canada Hunan Association website with a full password-protected CMS Admin Panel, backed by all 120 archived posts, 5 pages, and 570 media files organized under `./media/images/` and `./media/video/`.

**Architecture:** Single-repository Node 24 + TypeScript full-stack app (`server/` + `client/`). Express 5 serves the REST API (`/api/*`), static media (`/media/*` with HTTP Range support), and the built Vite React SPA (`client/dist`) from one port (`http://127.0.0.1:3000`). SQLite3 runs natively via Node 24 built-in `node:sqlite` (`data/hunanweb.db`, WAL mode + FTS5 bilingual search) with zero native C++ build dependencies on Windows.

**Tech Stack:** Node.js 24 (`node:sqlite`, `node:crypto`, `node:test`), Express 5, TypeScript, Multer, `sanitize-html`, React 19, Vite, React Router 7, Tailwind CSS v4 + `@tailwindcss/typography`, TipTap WYSIWYG editor, `lucide-react`.

**Spec:** `docs/superpowers/specs/2026-12-26-hunanweb-revival-design.md`

## Global Constraints

- Runtime is Windows + Node.js `v24.18.0`; use built-in `node:sqlite` (`DatabaseSync`), never native C++ SQLite packages.
- Preserve existing `raw/` and `content/` cold-archive directories intact.
- Rename `./media/wp-content/uploads/` → `./media/images/` and `./media/videopress/` → `./media/video/` in place (do NOT duplicate 1.6 GB of files).
- Rewrite every archived post/page media reference to `/media/images/...` or `/media/video/...` and convert all 24 VideoPress embeds into native HTML5 `<video controls poster="...">` elements.
- Preserve exact ISO-8601 `published_at` and `updated_at` timestamps for all 120 posts and 5 pages, and keep `published_at` editable in Admin.
- Admin Panel (`/admin/*`) is lazy-loaded (`React.lazy`) and protected by `scrypt` password hashing + SQLite-backed `HttpOnly` session cookies (`hunan_session`).
- All media upload/delete paths must enforce strict path-traversal containment within `media/images/` or `media/video/`.

---

### Task 1: Media Folder Migration, Official Logo Download & Workspace Scaffold

**Files:**
- Move: `media/wp-content/uploads/` → `media/images/`
- Move: `media/videopress/` → `media/video/`
- Download: `media/images/2017/08/sun_red_white.png`, `media/images/2017/08/cropped-sun_red_white-2.png`
- Create: `package.json`, `.gitignore`, `server/package.json`, `server/tsconfig.json`, `client/package.json`, `client/tsconfig.json`, `client/vite.config.ts`, `client/index.html`
- Modify: `archive_wordpress.py` (update output paths to `media/images` and `media/video`)

**Interfaces:**
- Produces: Clean `media/images/` and `media/video/` directories; installed `server/` and `client/` npm packages; root scripts `dev`, `build`, `start`, `seed`, `test`.

- [ ] **Step 1: Migrate media folders in place and download official site emblem/favicon**
  Move `d:\projects\hunanweb\media\wp-content\uploads` to `d:\projects\hunanweb\media\images`, remove empty `media\wp-content`, move `d:\projects\hunanweb\media\videopress` to `d:\projects\hunanweb\media\video`, and download `sun_red_white.png` and `cropped-sun_red_white-2.png` into `media\images\2017\08\`.
- [ ] **Step 2: Verify media directory counts and non-zero emblem files**
  Run PowerShell check confirming `media/images` and `media/video` exist, `media/wp-content` and `media/videopress` are gone, and both emblem PNGs exist with size > 0.
- [ ] **Step 3: Scaffold root, `server/`, and `client/` package manifests and configs**
  Create `package.json` (root scripts using `concurrently` for `dev`), `.gitignore`, `server/package.json` (`express`, `multer`, `sanitize-html`, `cookie-parser`, `tsx`, `typescript`, `@types/*`), `server/tsconfig.json`, `client/package.json` (`react`, `react-dom`, `react-router-dom`, `lucide-react`, `@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit`, `@tiptap/extension-image`, `@tiptap/extension-link`, `@tiptap/extension-underline`, `@tiptap/extension-placeholder`, `@tiptap/extension-table`, `@tiptap/extension-table-row`, `@tiptap/extension-table-cell`, `@tiptap/extension-table-header`, `tailwindcss`, `@tailwindcss/vite`, `@tailwindcss/typography`, `vite`, `@vitejs/plugin-react`, `typescript`), `client/tsconfig.json`, `client/vite.config.ts`, `client/index.html`.
- [ ] **Step 4: Install dependencies across root, `server/`, and `client/`**
  Run `npm install` in root, `server/`, and `client/` and confirm exit code 0.

---

### Task 2: SQLite3 Database Layer, HTML Sanitizer, Auth Helpers & Idempotent Seeder

**Files:**
- Create: `server/src/db.ts`
- Create: `server/src/sanitize.ts`
- Create: `server/src/auth.ts`
- Create: `server/src/seed.ts`
- Test: `server/tests/seed.test.ts`

**Interfaces:**
- Produces from `db.ts`: `openDatabase(dbPath: string): DatabaseSync`, `initSchema(db: DatabaseSync): void`, `stripHtml(html: string): string`, `estimateReadingMinutes(plainText: string): number`, `slugify(input: string, fallback: string): string`
- Produces from `sanitize.ts`: `sanitizeRichHtml(dirty: string): string`
- Produces from `auth.ts`: `hashPassword(password: string): string`, `verifyPassword(password: string, stored: string): boolean`, `createSession(db: DatabaseSync, userId: number): { token: string; expiresAt: string }`, `getSessionUser(db: DatabaseSync, token: string | undefined): AuthUser | null`, `deleteSession(db: DatabaseSync, token: string): void`, `requireAuth(db: DatabaseSync): RequestHandler`, `SESSION_COOKIE_NAME`
- Produces from `seed.ts`: `seedDatabase(options: { dbPath: string; rawDir: string; mediaDir: string; adminPassword?: string }): SeedSummary`

- [ ] **Step 1: Implement `server/src/db.ts` with full schema and FTS5 sync triggers**
  Create tables `users`, `sessions`, `posts`, `posts_fts`, `categories`, `post_categories`, `tags`, `post_tags`, `media`, `comments`, `site_settings`, plus triggers keeping `posts_fts` synced automatically on INSERT/UPDATE/DELETE.
- [ ] **Step 2: Implement `server/src/sanitize.ts` and `server/src/auth.ts`**
  Configure `sanitize-html` to allow editorial tags, images, `<video>`/`<source>`, figures, tables, and YouTube embed `<iframe>`s while stripping `<script>` and XSS attributes. Implement `scryptSync` + `timingSafeEqual` + SHA-256 session cookie helpers.
- [ ] **Step 3: Implement `server/src/seed.ts`**
  Parse `raw/api/site.json`, `posts.json`, `pages.json`, `categories.json`, `tags.json`, `comments.json`, `videopress.json`; rewrite all media URLs to `/media/images/...` and `/media/video/...`; rewrite VideoPress embeds to clean `<video controls poster="...">`; rewrite internal post/page links to `/post/:id/:slug` and `/page/:slug`; compute `cover_image`, `excerpt`, `plain_text`, `reading_minutes`; scan `media/images/` and `media/video/` to populate `media` table; create default `admin` user and `site_settings`.
- [ ] **Step 4: Write `server/tests/seed.test.ts` and run `npm run seed` + tests**
  Verify in automated test: 120 posts, 5 pages, 4 categories, 3 tags, 1 comment, zero leftover `wp-content/uploads` or `hunan.ca` media URLs in `content_html`, VideoPress `<video>` tags pointing to `/media/video/`, exact preserved timestamps (e.g. post 2263 and post 469), and populated `media` table.

---

### Task 3: Express Backend REST API (Public, Auth & Full Admin CRUD) + Integration Tests

**Files:**
- Create: `server/src/routes/public.ts`
- Create: `server/src/routes/auth.ts`
- Create: `server/src/routes/adminPosts.ts`
- Create: `server/src/routes/adminMedia.ts`
- Create: `server/src/routes/adminTaxonomies.ts`
- Create: `server/src/routes/adminSettings.ts`
- Create: `server/src/app.ts`
- Create: `server/src/index.ts`
- Test: `server/tests/api.test.ts`

**Interfaces:**
- Consumes: `db.ts`, `sanitize.ts`, `auth.ts`
- Produces: `createApp({ db, mediaDir, clientDistDir }): Express` serving `/api/public/*`, `/api/auth/*`, `/api/admin/*`, `/media/*` (with HTTP Range), and SPA fallback.

- [ ] **Step 1: Implement `server/src/routes/public.ts`**
  Routes: `GET /site`, `GET /home`, `GET /posts` (pagination + `q` bilingual FTS5/LIKE search + `category` + `tag` + `year` + `sort`), `GET /posts/:id` (with categories, tags, comments, `prev`, `next`), `GET /pages/:slug`, `GET /gallery` (`kind=video|image`, `year`, pagination, parent post linkage), `GET /search` (`q` for `⌘K` modal).
- [ ] **Step 2: Implement `server/src/routes/auth.ts`**
  Routes: `POST /login`, `POST /logout`, `GET /me`, `POST /change-password`.
- [ ] **Step 3: Implement Admin routes (`adminPosts.ts`, `adminMedia.ts`, `adminTaxonomies.ts`, `adminSettings.ts`)**
  Full CRUD for posts/pages (with `published_at`, `is_featured`, categories, tags, auto-excerpt/cover/reading_minutes), multipart media upload via `multer` into `media/images/YYYY/MM/` or `media/video/YYYY/MM/` with strict path-traversal checks, media metadata PATCH/DELETE, folder sync (`POST /sync`), categories/tags/comments CRUD, site settings GET/PUT, dashboard stats GET.
- [ ] **Step 4: Implement `server/src/app.ts` and `server/src/index.ts`**
  Wire JSON parsing, cookie parsing, all routers, `/media` static middleware with `acceptRanges: true`, error handler, and built `client/dist` SPA fallback.
- [ ] **Step 5: Write and run `server/tests/api.test.ts`**
  Run `node --import tsx --test server/tests/*.test.ts` verifying public endpoints, bilingual search, 401 auth guard, login/logout/password change, post create/edit/delete with custom `published_at`, media upload/delete, taxonomy CRUD, and site settings.

---

### Task 4: Sleek Modern Public Community Portal (React + Tailwind)

**Files:**
- Create: `client/src/index.css`
- Create: `client/src/lib/api.ts`
- Create: `client/src/components/Header.tsx`
- Create: `client/src/components/Footer.tsx`
- Create: `client/src/components/SearchModal.tsx`
- Create: `client/src/components/PostCard.tsx`
- Create: `client/src/components/Lightbox.tsx`
- Create: `client/src/components/VideoModal.tsx`
- Create: `client/src/pages/HomePage.tsx`
- Create: `client/src/pages/ArchivePage.tsx`
- Create: `client/src/pages/PostPage.tsx`
- Create: `client/src/pages/StaticPage.tsx`
- Create: `client/src/pages/GalleryPage.tsx`
- Create: `client/src/App.tsx`, `client/src/main.tsx`

**Interfaces:**
- Consumes: `/api/public/*` endpoints via typed `client/src/lib/api.ts`.
- Produces: Complete public SPA routes `/`, `/posts`, `/category/:slug`, `/tag/:slug`, `/year/:year`, `/post/:id`, `/post/:id/:slug`, `/page/:slug`, `/gallery`.

- [ ] **Step 1: Read `impeccable/reference/craft-floor.md` and create design system (`index.css`) + typed API client (`lib/api.ts`)**
- [ ] **Step 2: Build shared UI chrome & interactive overlays (`Header`, `Footer`, `SearchModal` with `⌘K`, `PostCard`, `Lightbox`, `VideoModal`)**
- [ ] **Step 3: Build `HomePage` (Editorial Split Hero + Featured Spotlight, Bento Stories Grid, Events & Training Pillars, Dark Cinema Video Reel, Year Timeline)**
- [ ] **Step 4: Build `ArchivePage`, `PostPage` (reading progress bar, Lightbox on article images, HTML5 video players, Prev/Next cards, comments), `StaticPage` (5-page switcher), and `GalleryPage` (Videos theater tab + Photos masonry tab)**

---

### Task 5: Full CMS Admin Panel (`/admin/*`, Lazy-Loaded)

**Files:**
- Create: `client/src/admin/AdminRoutes.tsx`
- Create: `client/src/admin/AdminLayout.tsx`
- Create: `client/src/admin/LoginPage.tsx`
- Create: `client/src/admin/DashboardPage.tsx`
- Create: `client/src/admin/PostsListPage.tsx`
- Create: `client/src/admin/PostEditorPage.tsx`
- Create: `client/src/admin/TipTapEditor.tsx`
- Create: `client/src/admin/MediaLibraryPage.tsx`
- Create: `client/src/admin/MediaPickerModal.tsx`
- Create: `client/src/admin/TaxonomiesPage.tsx`
- Create: `client/src/admin/SettingsPage.tsx`

**Interfaces:**
- Consumes: `/api/auth/*` and `/api/admin/*` endpoints via `client/src/lib/api.ts`.
- Produces: Lazy-loaded `/admin/*` CMS studio with rich WYSIWYG + Raw HTML toggle, media upload/picker/sync, taxonomy/comment management, and site settings + password change.

- [ ] **Step 1: Build `AdminLayout`, `LoginPage`, `AdminRoutes`, and `DashboardPage`**
- [ ] **Step 2: Build `MediaLibraryPage` and reusable `MediaPickerModal` (drag-and-drop upload, filter, alt-text edit, delete, Sync Media Folder)**
- [ ] **Step 3: Build `TipTapEditor` (WYSIWYG toolbar + custom Video node + Raw HTML toggle) + `PostsListPage` + `PostEditorPage` (editable publish timestamp, featured image, categories, tags, pin toggle)**
- [ ] **Step 4: Build `TaxonomiesPage` (Categories, Tags, Comments tabs) and `SettingsPage` (Site settings, hero copy, logo picker, Change Password)**

---

### Task 6: Production Build, Single-Server Launch & Live Browser End-to-End Verification

**Files:**
- Verify: `server/dist`, `client/dist`, `data/hunanweb.db`

- [ ] **Step 1: Run full backend test suite (`npm test`) and production build (`npm run build`)**
  Confirm 0 TypeScript errors, 0 Vite build errors, and 100% passing tests.
- [ ] **Step 2: Stop legacy Python static server and launch production Node server (`npm start` on `http://127.0.0.1:3000`)**
- [ ] **Step 3: End-to-end live browser verification (desktop & mobile)**
  Verify Home page, `⌘K` search (English & Chinese), Post Reader + Lightbox + Video playback, Gallery (Videos & Photos), Association Pages, and full Admin Panel flow (Login, Dashboard, Create/Edit/Delete test post, Media Library, Settings). Fix any visual or functional issues found in one clean pass and re-verify.
