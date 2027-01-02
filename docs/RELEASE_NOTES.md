# Release Notes — Community Association Portal (`v0.9.6`)

**Release Date:** 2027-01-01  
**Version:** `v0.9.6`  
**Repository:** `marcuz-apl/hunanweb` (**Private**)  
**Runtime:** Node.js `24+` (native `node:sqlite` + `process.loadEnvFile`) · Default Port `6010`

---

## Executive Summary

Release **`v0.9.6`** introduces the **Duplicate Member Merge Studio** (honoring legacy Membership IDs and initial registration dates while applying updated profile info and reclaiming released IDs), makes **Update My Info** unmistakable on the **Join Us** page in Azure/Deep Navy, adds `Reg Year` filtering + `10`-per-page pagination + scroll-preserving actions + styled confirmation modals to **Admin Registrations** and **Activity & Logs**, compacts the Visitor/Audit KPI dashboards onto the top tab row, and fixes **Cloudflare GeoIP** State/Province/City enrichment.

---

## Highlights Included in `v0.9.6`

- **Duplicate Member Merge Studio (`Manual Merge` default + `Auto-Merge` slider):** Admins and Site Managers can merge re-registered members into their legacy `YYYYNNN` Membership ID in one atomic transaction — preserving the original Membership ID and initial `registered_at` date, recording the newer registration date in the new `Updated` (`updated_at`) column, keeping legacy fields wherever the newer entry is blank, and releasing the duplicate's `YYYYNNN` ID for the next new registration.
- **High-Contrast Azure "Update My Info" on Join Us:** Highlighted the **Update My Info** switcher and returning-member banner in Azure/Deep Navy (`#0B4F8A`) so existing members immediately spot self-service profile updates & Digital Member Cards instead of re-registering.
- **Registrations Table Upgrades:** Added **`Reg Year`** dropdown filter, **`Updated`** date column (synced to CSV export, stamped only on actual profile edits/merges), **`10`-per-page** header pagination (`< Prev Page X of Y Next >`), `409` duplicate Membership ID protection, full 6-filter sync in **Batch Email Reminders**, and scroll-preserving silent refreshes.
- **100% Client-Side Admin Confirmation & Alert Modals (`AdminDialogProvider`):** Replaced every remaining native browser `confirm()` and `alert()` dialog across all Admin modules (`0` native browser bars left in `client/src/`) with styled in-app client-side modals.
- **Compact Activity & Logs Workspace:** Standardized **Visitor Log** and **Audit Log** to `10` rows per page, moved both tabs' 4 KPI summary pills right-aligned onto the top tab switcher row with a compact **Top Locations** dropdown in front, and upgraded Visitor Log delete prompts to styled confirmation modals.
- **Cloudflare GeoIP Region/City Backfill Fix:** Fixed `enrichGeoInBackground()` in `server/src/routes/visitors.ts` so visits initially stamped with a 2-letter Cloudflare `CF-IPCountry` code (`CA`, `US`, `CN`, etc.) properly update with full Country, State/Province, and City once GeoIP resolves.
- **Multi-Language Association Page Views:** All 5 interactive Association Page views (`Who We Are`, `Join Us`, `Support Us`, `Partners`, `Internal Archive`) now display custom Secondary Language page configs across `zh`, `fr`, `es`, and `de`.

---

## Verification Status (`v0.9.6`)
- **Automated Test Suite (`npm test`):** `22` / `22` passing across `3` suites (`0` failures).
- **Production Build (`npm run build`):** Server (`tsc`) and Client (`tsc -b && vite build`) pass with `0` errors.
