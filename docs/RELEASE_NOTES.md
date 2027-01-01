# Release Notes — Community Association Portal (`v0.9.5`)

**Release Date:** 2027-01-01  
**Version:** `v0.9.5`  
**Repository:** `marcuz-apl/hunanweb` (**Private**)  
**Runtime:** Node.js `24+` (native `node:sqlite` + `process.loadEnvFile`) · Default Port `6010`

---

## Executive Summary

Release **`v0.9.5`** consolidates a full round of UI polish and reliability fixes following `v0.9.4`: automatic scroll-to-top on navigation, reliable **Venue Door Check-In QR** rendering (including inactive/draft preview and cache-busting), **Contact Us** Google Maps centering, fresh PDF preview frames, secondary-language (`zh`/`fr`/`es`/`de`) event content display, and cleaner public/admin footers.

---

## Highlights Included in `v0.9.5`

- **Scroll-to-Top on Navigation (`App.tsx`):** Navigating from **Contact (`/#contact`)** back to **Gallery**, **Training**, **Events**, **Stories**, or **Home** now smoothly resets the viewport to the top of the page while preserving `#contact` hash scrolling.
- **Venue Door Check-In QR Poster Reliability:** Authenticated CMS staff (`admin`, `sitemgr`, `editor`, `eventmgr`) can preview and download `/api/public/events-notices/:id/checkin-qr.png` even while an event is **Inactive / Draft** (public requests remain `404` until active), with `Cache-Control: private, no-cache`, per-open cache-busting, `shrink-0` modal layout protection, an amber Inactive status reminder, and automated regression tests.
- **Contact Map Centering & PDF Preview Fixes:** Deferred the Contact Google Maps `<iframe>` until `/api/public/site` resolves with `key={locationQuery}` and `iwloc=B` so the configured location centers reliably; keyed `DocumentPreviewModal` PDF iframes by `data.downloadUrl`.
- **Cleaner Footers & Multi-Language Fixes:** Removed the redundant `ⓘ About` button and `AboutPortalModal.tsx` from both public and Admin footers (keeping the lightweight `v0.9.5` badge), updated secondary-language event/location content to support all 4 secondary languages (`zh`, `fr`, `es`, `de`), and updated the stale `/page/council` hint in `CouncilAccessAdminPage.tsx` to `/page/internalarchive`.

---

## Verification Status (`v0.9.5`)
- **Automated Test Suite (`npm test`):** `21` / `21` passing across `3` suites (`0` failures).
- **Production Build (`npm run build`):** Server (`tsc`) and Client (`tsc -b && vite build`) pass with `0` errors.
