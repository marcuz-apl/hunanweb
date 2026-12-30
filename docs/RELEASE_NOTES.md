# Release Notes — Western Canada Hunan Association (`v0.7.4`)

**Release Date:** 2026-12-30  
**Version:** `v0.7.4`  
**Repository:** `marcuz-apl/hunanweb` (**Private**)  
**Runtime:** Node.js `24+` (native `node:sqlite` + `process.loadEnvFile`) · Default Port `4060`

---

## Executive Summary

Release **`v0.7.4`** enhances the **Publish Poll as Community Post** workflow in **Admin Panel → Events & Notices → Polls** so admins can attach a photo (upload or pick from Media Library), customize the title/intro, and pin the new Poll Post as the **#1 Featured Story** on the landing page in one step.

---

## Highlights Included in `v0.7.4`

- **Publish Poll as Community Post Modal:** Clicking **Create Post** on a public poll opens a clean modal to set a custom title/intro, **Upload Photo** or **Choose from Library** (or auto-generate an editorial cover), and **Pin as #1 Featured Story** (`is_featured = 1` by default).
- **Direct `Edit Post` Link:** Polls that already have a linked post display **Edit Post** right beside **Live Post** for quick photo or text updates in the Post Editor.

---

## Pre-Production / Synology NAS Upgrade Notes
- **No DB copy required:** Existing NAS databases upgrade seamlessly with `docker-compose pull && docker-compose up -d`.
- **Build & Push Synology-Compatible Image:**
  ```bash
  docker buildx build --platform linux/amd64 --provenance=false --sbom=false \
    -t <your-registry>/hunanweb:v0.7.4 -t <your-registry>/hunanweb:latest --push .
  ```

---

## Verification Status (`v0.7.4`)
- **Automated Test Suite (`npm test`):** `17 / 17` passing (including `featured_image` & `is_featured` on `POST /api/admin/polls/:id/create-post`).
- **Production Build (`npm run build`):** Server (`tsc`) and Client (`tsc -b && vite build`) pass with `0` errors.
- **Live Browser Verification (Edge):** Verified **Publish Poll as Community Post** modal (title, photo upload/library picker, Featured toggle) and `0` console errors.
