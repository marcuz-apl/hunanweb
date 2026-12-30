# Release Notes — Western Canada Hunan Association (`v0.8.5`)

**Release Date:** 2026-12-30  
**Version:** `v0.8.5`  
**Repository:** `marcuz-apl/hunanweb` (**Private**)  
**Runtime:** Node.js `24+` (native `node:sqlite` + `process.loadEnvFile`) · Default Port `4060`

---

## Executive Summary

Release **`v0.8.5`** rounds out the **Events, Notices & Polls** studio with **Registered Members Personal WeChat/WhatsApp Ballots** (`v0.8.5`), **permanent 1/3 scannable PNG QR codes** on every Public Poll (`v0.8.1`–`v0.8.2`, iPhone Save-to-Photos ready), **combined `EN / 中文` poll display** (`v0.8.4`), **Poll-to-Post photo attachment + bilingual selector + lifecycle sync** (`v0.7.4`–`v0.8.3`), and matching **`#C42026` brand banner & icon**.

---

## Highlights Included in `v0.8.5` (`v0.7.4`–`v0.8.5`)

- **Permanent 1/3 PNG QR Code Panel on Public Polls:** Every Public Poll card displays a large `600×600` PNG QR code (`/api/public/polls/:id/qr.png`) right beside the voting options, with **Save QR**, **Copy WeChat Text**, **WhatsApp**, and **Link** buttons (iPhone long-press "Save to Photos" compatible).
- **Registered Members Personal Ballots (`Share / Ballots`):** Public polls now include a **Registered Members | Council Members** switcher with search, WeChat/WhatsApp ID badges, `Voted ✓ / Pending` tracking, and direct `wa.me/<digits>` 1-click ballot links — even for registered members without an email on file.
- **Combined Bilingual Poll Display:** Whenever both English and Chinese fields are filled on a Poll, `PollWidget` displays them together (`Yes / 必须的`) automatically without requiring visitors to switch language.
- **Poll Post Photo Attachment, Lifecycle Sync & Title Sync:** Publishing a Poll as a Post lets you attach/upload a photo, optionally include `CN · 中文` or `FR · Français` intro text, and pin as Featured. Editing the Poll title syncs the linked Post title, disabling the Poll hides the Post, and deleting the Poll deletes the Post.
- **Consistent `#C42026` Brand Assets:** Updated `hawc_banner.png` and `hawc_icon.png` to `#C42026` matching the Admin Panel and renamed the sidebar tab to **`Events, Notices & Polls`**.

---

## Pre-Production / Synology NAS Upgrade Notes
- **No DB copy required:** Existing NAS databases upgrade seamlessly with `docker-compose pull && docker-compose up -d`.
- **Build & Push Synology-Compatible Image:**
  ```bash
  docker buildx build --platform linux/amd64 --provenance=false --sbom=false \
    -t <your-registry>/hunanweb:v0.8.5 -t <your-registry>/hunanweb:latest --push .
  ```

---

## Verification Status (`v0.8.5`)
- **Automated Test Suite (`npm test`):** `17 / 17` passing (including `/qr.png`, Poll-to-Post title/disable/delete lifecycle sync, and Registered Members `group=members` personal ballots).
- **Production Build (`npm run build`):** Server (`tsc`) and Client (`tsc -b && vite build`) pass with `0` errors.
- **Live Browser Verification (Edge):** Verified permanent 1/3 QR panel, combined `Yes / 必须的` display, Registered Members switcher in `Share / Ballots`, and `0px` horizontal overflow across desktop & mobile.
