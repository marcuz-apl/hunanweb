# Release Notes — Community Association Portal (`v0.9.3`)

**Release Date:** 2027-01-01  
**Version:** `v0.9.3`  
**Repository:** `marcuz-apl/hunanweb` (**Private**)  
**Runtime:** Node.js `24+` (native `node:sqlite` + `process.loadEnvFile`) · Default Port `6010`

---

## Executive Summary

Release **`v0.9.3`** completes full zero-hardcoding preset isolation across the entire codebase and upgrades every interactive Association Page editor in **Admin Panel → Pages**: dynamic **Who We Are** acronym cards with visibility toggle, add/delete **Join Us** fee tiers, **Site Settings** email inheritance with opt-in override on **Support Us** & **Partners**, a complete visual card editor for **Internal Archive** with a live `./media/docs/drive/` file/folder picker and `80px` **File / Folder** slider, and cleaner editor column alignment.

---

## Highlights Included in `v0.9.3`

- **Zero Hardcoded Branding or Location Matches:** Consolidated all legacy DB/media/email migration hooks and jurisdiction filing guides into neutral `server/src/seedPresets.ts` and `client/src/lib/orgPresets.ts` modules (`0` matches across all non-preset source files).
- **Who We Are — Dynamic Core Values & Show/Hide Toggle:** Add/delete any number of acronym letters (`H-U-N-A-N`, `H-U-B-E-I`, `L-I-A-O-N-I-N-G`, etc.) with a live acronym heading and a **Show on public page** checkbox.
- **Join Us — Add/Delete Membership Fee Tiers:** Added **+ Add Option** in the card header and per-row delete icons matching **Registration Form & Payment Options**.
- **Support Us & Partners — Live Site Settings Email Sync:** **E-transfer Finance Email**, **General Inquiry Email**, and **CTA Contact Email** automatically inherit from **Admin → Site Settings → Official Email Allocation** unless the opt-in **Override** checkbox is enabled.
- **Internal Archive Visual Card Editor & `./media/docs/drive/` Picker:** Configure, add/delete, or show/hide every Internal Archive card (**Header**, **Roster**, **Registration Docs**, **Annual Returns**, **Filing Guides**) in-place with zero redirects, click any path field to browse `./media/docs/drive/` via `CouncilDocPickerModal`, and use the `80px` **File / Folder** toggle slider + full-width `./media/docs/drive/` path input on **Society Annual Returns**.
- **Editor Polish & Council Drive Backfill:** Aligned the right **Publishing** sidecar flush with the **Delete** button, aligned Annual Returns sub-card grids, and backfilled `council_drive_url` & `council_drive_account` for existing WCHA databases.

---

## Verification Status (`v0.9.3`)
- **Automated Test Suite (`npm test`):** `20` / `20` passing across `3` suites (`0` failures).
- **Production Build (`npm run build`):** Server (`tsc`) and Client (`tsc -b && vite build`) pass with `0` errors.
