# Release Notes — Community Association Portal (`v0.9.1`)

**Release Date:** 2026-12-31  
**Version:** `v0.9.1`  
**Repository:** `marcuz-apl/hunanweb` (**Private**)  
**Runtime:** Node.js `24+` (native `node:sqlite` + `process.loadEnvFile`) · Default Port `6010`

---

## Executive Summary

Release **`v0.9.1`** decouples all organization-specific branding (`Hunan`, `HAWC`, `hunanweb`, `hunan.ca`) from application logic and UI components into dynamic `site_settings` and seed/preset modules (`wchaSeedData.ts`, `wchaPresets.ts`), while keeping **Western Canada Hunan Association** working identically via configuration and automatic DB migration.

---

## Highlights Included in `v0.9.1`

- **Centralized Branding (`server/src/brand.ts` & `client/src/lib/brand.ts`):** Extended `site_settings` with `site_short_name`, `site_legal_name`, `default_author`, `cms_title`, `join_banner_path`, `site_established_year`, `portal_about_en`, `portal_about_zh`, `file_prefix`, and `site_domain`. All server emails, SEO/OG tags, TOTP MFA issuer, backup/CSV filenames, and client headers/footers/modals now read branding dynamically with neutral fallbacks.
- **Admin Brand Image Upload & Pickers (`Admin → Site Settings`):** Added **Choose / Upload** (Media Library) and **Clear** controls for **Official Banner / Logo**, **Organization Emblem / Icon**, and **Join Us Default Banner** so any community can rebrand without touching `./public/`.
- **Runtime `./public:/app/public` Override & Standardized `portal_*` Assets:** Express now serves host-mounted `./public` before `client/dist/`, and built-in `public/` assets are standardized to `portal_logo.png`, `portal_icon.png`, and `portal_join_banner.jpg` (with automatic `/hawc_*` → `/portal_*` migration in `db.ts` for existing WCHA databases).
- **WCHA Seed/Preset Separation & `resolveDbPath`:** Isolated WCHA `site_settings`, `council_terms`, `page_config_json`, and filing manifests into `wchaSeedData.ts` / `wchaPresets.ts`; added `DB_PATH` to `.env` / `.env.example` with `data/portal.db` default and `data/hunanweb.db` legacy fallback.

---

## Verification Status (`v0.9.1`)
- **Automated Test Suite (`npm test`):** `20` / `20` passing across `3` suites (`0` failures).
- **Production Build (`npm run build`):** Server (`tsc`) and Client (`tsc -b && vite build`) pass with `0` errors.
