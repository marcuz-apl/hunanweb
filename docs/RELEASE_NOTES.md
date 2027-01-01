# Release Notes — Community Association Portal (`v0.9.4`)

**Release Date:** 2027-01-01  
**Version:** `v0.9.4`  
**Repository:** `marcuz-apl/hunanweb` (**Private**)  
**Runtime:** Node.js `24+` (native `node:sqlite` + `process.loadEnvFile`) · Default Port `6010`

---

## Executive Summary

Release **`v0.9.4`** makes the **Homepage Hero Slideshow** fully admin-controllable from **Admin Panel → Site Settings** (supporting both **Dynamic / Random Pick** and **Manual Selection**), upgrades the Hero motion design with an energetic Ken Burns / sunlight glow / live progress bar choreography, adds folder-aware year filtering to the **Media Gallery**, and organizes the 2016 historical archive cleanly across `media/images/2016/<MM>/` and seed data.

---

## Highlights Included in `v0.9.4`

- **Admin-Controllable Homepage Hero Slideshow:** Configure **Dynamic / Random Pick** (`3`–`12` random photos per load, default `6`, excluding auto-generated SVG covers, posters, docs, and icons) or **Manual Selection** (add/replace photos from the Media Library, edit English & Secondary Language captions, choose crop focus `Center` / `Top` / `Bottom`, reorder slides, with graceful fallback to random picks if empty).
- **Energetic Hero Motion & Progress Bar:** Upgraded to a `4.6s` cadence, `900ms` crossfade, stronger Ken Burns zoom/pan (`1.02` → `1.14`), subtle animated warm sunlight glow, and a live bottom slide progress bar — all honoring `prefers-reduced-motion`.
- **Folder-Aware Gallery Year Filters:** `GET /api/public/gallery` now derives each photo/video's year from its `/media/(images|video)/YYYY/` folder first and returns the exact `years[]` list for the active Gallery tab, preventing cross-year duplicates and surfacing **2016** automatically.
- **2016 Archive Organization & Dynamic Year Range:** Organized 27 retrospective 2016 photos into `media/images/2016/<MM>/` subfolders, backdated their 11 retrospective posts in `server/seed-data/posts.json` and SQLite, and made the Homepage hero stats pill dynamically display the earliest archive year (`2016 – 2027`).
- **Expanded API Integration Tests:** Added end-to-end API coverage for default random hero picks, custom random counts, manual slide configuration, and empty-manual fallback.

---

## Verification Status (`v0.9.4`)
- **Automated Test Suite (`npm test`):** `21` / `21` passing across `3` suites (`0` failures).
- **Production Build (`npm run build`):** Server (`tsc`) and Client (`tsc -b && vite build`) pass with `0` errors.
