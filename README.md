# Western Canada Hunan Association (`hunanweb`)

Modern bilingual full-stack revival of **Western Canada Hunan Association (加西湖南同乡会)** — migrated from `hunanweb.wordpress.com` into a self-contained **React + TypeScript + Tailwind CSS + Express + SQLite3** community portal and CMS Admin Panel.

## Features
- **Public Community Portal (`/`)**: Built-in **EN / 中文** bilingual interface switcher (persisted in `localStorage`), full-width center-aligned Ken Burns photo slideshow hero, asymmetric latest stories grid, Community Events & Training showcases, Dark Obsidian Video Archive theater, interactive Photo & Video Gallery with Lightbox, bilingual `⌘K` instant search (SQLite FTS5 + CJK substring matching), and Association pages (`About`, `Membership`, `Org Chart`, `Partnership`, `Support`, `Council Members`).
- **CMS Admin Panel (`/admin`)**: Password-protected studio (`scrypt` + `HttpOnly` SQLite sessions) with Dashboard analytics, Posts & Pages manager, **TipTap WYSIWYG rich editor** (plus Raw HTML toggle and editable publish timestamps), **Media Library** (drag-and-drop uploads + folder sync), Categories/Tags/Comments management, and Site Settings.
- **Portable SQLite3 Database (`data/hunanweb.db`)**: Built on Node 24's native `node:sqlite` (WAL mode + FTS5) — zero native C++ build dependencies on Windows.
- **Organized Local Media**:
  - `./media/images/` — Community photos, PDFs, and official site emblem (tracked in Git; large `.mov`/`.mp4` files excluded).
  - `./media/video/` — 24 archived HD community videos & posters (excluded from Git due to size; kept locally).

## Quick Start (Requires Node.js 24+)

```bash
# 1. Install dependencies
npm run install:all

# 2. Seed SQLite3 database from raw/api/*.json and media/
npm run seed

# 3. Build server & client and start production server
npm run build
npm start
```

Open:
- **Public Website:** `http://127.0.0.1:4060/`
- **Admin Panel:** `http://127.0.0.1:4060/admin` (default credentials: `admin` / `hunan2026!` — change immediately in **Admin → Site Settings** or override with `ADMIN_PASSWORD` before seeding)

## Development & Testing

```bash
npm run dev    # Runs Express API (tsx watch) + Vite frontend concurrently
npm test       # Runs Node built-in seeder & REST API integration test suite
```

## Docker Deployment

```bash
# Build and start in background on port 4060 (mounts ./data, ./media, and ./raw)
docker compose up -d --build

# Optional: override initial admin password or host port
ADMIN_PASSWORD="your-strong-password" PORT=4060 docker compose up -d --build
```

