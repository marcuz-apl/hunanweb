# Release Notes — Western Canada Hunan Association (`v0.8.6`)

**Release Date:** 2026-12-30  
**Version:** `v0.8.6`  
**Repository:** `marcuz-apl/hunanweb` (**Private**)  
**Runtime:** Node.js `24+` (native `node:sqlite` + `process.loadEnvFile`) · Default Port `6010`

---

## Executive Summary

Release **`v0.8.6`** introduces **Self-Service Member Profile Updates** (`2-of-5` identity verification on **Join Us** + **Admin 1-Click Update Links** for WeChat, WhatsApp, and Email) so registered members missing their WeChat ID, Email, or Phone# can update their own details, and standardizes Association page URLs to `/page/councildir`, `/page/internalarchive`, and `/page/partners` with automatic DB migration and legacy redirects.

---

## Highlights Included in `v0.8.6`

- **Self-Service "Update My Info" (`JoinUsView.tsx`):** Added a **New Registration | Update My Info** toggle on `/page/members`. Registered members verify any **2 of 5** fields (`Name`, `Email`, `Phone#`, `WeChat ID`, `WhatsApp ID`) with digits-normalized phone matching to unlock and update their profile (`WeChat ID`, `Email`, `Phone#`, `WhatsApp ID`, `Name`, `Hometown`).
- **Admin Registrations Completeness & 1-Click Update Links (`RegistrationsAdminPage.tsx`):** Renamed the `Member` column to `Name`, added an **Incomplete / Missing Info** filter (`Missing WeChat ID`, `Missing Email`, `Missing Phone#`), and added per-member **1-Click Update Links** (14-day token) with **Copy for WeChat**, **WhatsApp ↗**, **Copy URL**, and **Send Email**.
- **Standardized Association Page Slugs:** Migrated **Council Directory** → `/page/councildir`, **Internal Archive** → `/page/internalarchive`, and **Partners** → `/page/partners` (with automatic startup DB migration and `<Navigate>` redirects from legacy `/page/orgchart`, `/page/council`, and `/page/partnership`).

---

## Pre-Production / Synology NAS Upgrade Notes
- **No DB copy required:** Existing NAS databases upgrade seamlessly with `docker-compose pull && docker-compose up -d` (`member_update_tokens` table and page slug migration run automatically on startup).
- **Build & Push Synology-Compatible Image:**
  ```bash
  docker buildx build --platform linux/amd64 --provenance=false --sbom=false \
    -t <your-registry>/hunanweb:v0.8.6 -t <your-registry>/hunanweb:latest --push .
  ```

---

## Verification Status (`v0.8.6`)
- **Automated Test Suite (`npm test`):** `18 / 18` passing across `3` suites (`0` failures), including 2-of-5 self-verification, profile patching, admin 1-click update links, and updated `/page/internalarchive` RBAC & SEO assertions.
- **Production Build (`npm run build`):** Server (`tsc`) and Client (`tsc -b && vite build`) pass with `0` errors.
