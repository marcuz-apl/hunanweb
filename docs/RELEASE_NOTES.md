# Release Notes — Community Association Portal (`v0.9.2`)

**Release Date:** 2026-12-31  
**Version:** `v0.9.2`  
**Repository:** `marcuz-apl/hunanweb` (**Private**)  
**Runtime:** Node.js `24+` (native `node:sqlite` + `process.loadEnvFile`) · Default Port `6010`

---

## Executive Summary

Release **`v0.9.2`** completes multi-community localization and configurability: dynamic **Location / Map** settings (`site_location` / `site_location_zh`), a **4-option Secondary Language** selector (`zh`, `fr`, `es`, `de`) with full French/Spanish/German public UI dictionaries and dynamic Header toggler (`EN` ↔ `中文` / `FR` / `ES` / `DE`), **1-Click Auto-Translate** in **Admin → Site Settings**, and generalized `(Secondary Language)` Admin labels.

---

## Highlights Included in `v0.9.2`

- **4-Language Public Frontend (`zh` / `fr` / `es` / `de`):** Select the portal's secondary language in **Admin → Site Settings → Secondary Language (Public Toggler)**. Full UI dictionaries (`FR_DICT`, `ES_DICT`, `DE_DICT`) and date/category/page labels live in `client/src/lib/i18nLocales.ts`, and `isZh` prevents Chinese UI chrome from appearing when French, Spanish, or German is active.
- **1-Click Auto-Translate (`POST /api/admin/translate`):** Click **Auto-Translate** in **Site Settings** to translate your primary English brand fields (`Site Name`, `Hero Subtitle`, `Site Tagline`, `Footer Attribution`, `Location Label`) into the selected secondary language as an editable draft before saving (uses `DEEPL_API_KEY` if configured, or free public translation otherwise).
- **Dynamic Location & Map (`site_location` / `site_location_zh`):** Contact Us Google Map embed and location badge now read dynamically from Site Settings (backfilled for existing WCHA databases in `db.ts`).
- **Generalized Admin Labels:** Updated remaining `(中文)` field labels across Admin editors (`AnnouncementsAdminPage`, `InteractivePageConfigEditor`, `PollsAdminPage`, `PostEditorPage`, `TipTapEditor`) to `(Secondary Language)`.

---

## Verification Status (`v0.9.2`)
- **Automated Test Suite (`npm test`):** `20` / `20` passing across `3` suites (`0` failures).
- **Production Build (`npm run build`):** Server (`tsc`) and Client (`tsc -b && vite build`) pass with `0` errors.
