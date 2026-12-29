# Release Notes — Western Canada Hunan Association (`v0.7.3`)

**Release Date:** 2026-12-29  
**Version:** `v0.7.3`  
**Repository:** `marcuz-apl/hunanweb` (**Private**)  
**Runtime:** Node.js `24+` (native `node:sqlite` + `process.loadEnvFile`) · Default Port `4060`

---

## Executive Summary

Release **`v0.7.3`** refines the Community & Council Polls module with a **maximum-2 selection cap on multi-choice polls (`v0.7.2`)** and an optional, off-by-default **"Other (please specify)" write-in option (`v0.7.3`)** that keeps poll lists compact, protects public result pages from unmoderated text, and lets admins promote popular suggestions into official options in one click.

---

## Highlights Included in `v0.7.3` (including `v0.7.2`)

### Optional "Other" Write-In Poll Option (`v0.7.3`)
- **Clean Single-Row UI:** When enabled via **"Allow an 'Other' write-in"** on a poll, voters see only one extra **Other (please specify)** row with an inline 80-character input that expands when selected — never cluttering the poll with an endlessly growing list.
- **Public Result Privacy:** Public visitors see only a single aggregated **Other** percentage bar (plus their own submitted entry) so spam or off-topic text never appears on public pages or WeChat share previews.
- **Admin Review & 1-Click Promote to Option:** Admins inspect grouped write-in counts inside a collapsible **Write-in responses** panel (respecting **Anonymous Council Ballot** settings) and can click **Promote to option** to turn a popular write-in into an official option and migrate its votes automatically.

### Max-2 Multi-Choice Selection Cap (`v0.7.2`)
- Multi-choice polls now enforce a **maximum of 2 selections** (including any "Other" write-in) on both the backend API and `PollWidget` UI.

---

## Pre-Production / Synology NAS Upgrade Notes
- **No DB copy required:** On startup, `server/src/db.ts` adds `polls.allow_other` and creates `poll_other_votes` automatically in place with zero impact on existing NAS data.
- **Build & Push Synology-Compatible Image:**
  ```bash
  docker buildx build --platform linux/amd64 --provenance=false --sbom=false \
    -t <your-registry>/hunanweb:v0.7.3 -t <your-registry>/hunanweb:latest --push .
  ```
- **Deploy on NAS:**
  ```bash
  docker-compose pull && docker-compose up -d
  ```

---

## Verification Status (`v0.7.3`)
- **Automated Test Suite (`npm test`):** `17 / 17` passing across `api.test.ts`, `association.test.ts`, and `seed.test.ts` (covering max-2 selection enforcement, `allow_other` validation, public write-in privacy, admin grouped review, and `promote-other` vote migration).
- **Production Build (`npm run build`):** Server TypeScript (`tsc`) and Client Vite (`tsc -b && vite build`) pass with `0` errors.
- **Live Browser Verification (Edge):** Verified "Other" write-in voting, aggregated public bar, Admin "Promote to option", and `0` console/overflow issues.
