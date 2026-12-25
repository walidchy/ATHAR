# ATHAR — Implementation Progress Ledger

Last updated: 2026-12-25
Maintainer: Walid Chyboub (`chyboubwalid@gmail.com` — https://walidchyboub.com/)

| Module | Status | Verification |
|---|---|---|
| Monorepo, Docs, Architecture, ER Diagram, ADRs | Completed | Files written under `docs/` |
| FastAPI Modular Monolith & Normalized SQLAlchemy ORM | Completed | `pytest` 7/7 passed; backend dependency audit clean |
| Auth (scrypt/Argon2id + HttpOnly cookies) & RBAC | Completed & Verified | Tested 401/403/200 flows |
| SSRF URL validation & Source Rights Enforcement | Completed & Verified | `EMBED_ONLY` & private IPs blocked |
| Async Ingestion Pipeline & Draft Course Generator | Completed & Verified | Full E2E test passed |
| Grounded AI Tutor (6 modes, citations, injection guard) | Completed & Verified | Citations & guard tested |
| Knowledge Graph API & Interactive SVG Viewer | Completed | Verified API returns nodes/edges |
| Live Retrieval Evaluation Runner (`Recall@3`, `MRR`, Citation Validity) | Completed & Verified | Executed against 6 fixture cases |
| Zellige Studio (2D SVG, symmetry, overlap validation, SVG export) | Completed | Backend validation verified |
| Woodworking Studio (3D R3F + 2D fallback, area check) | Completed | Backend validation verified |
| Next.js Frontend Design System & Landing Page (EN/FR/AR RTL, Light/Dark) | Completed & Verified | Login, registration, catalogs, learner dashboard, AI Tutor, assessments, lesson player, course and craft details, and profile/privacy are localized; loading and API/export errors are visible; enrollment and lesson-action feedback are explicit; demo credentials are development-only. Lint, typecheck, `npm audit` (0 advisories), and production build passed; homepage checked in all locales, themes, and mobile RTL |
| Installable PWA & Offline Safety | Completed & Verified | Manifest/icons and production service worker verified; offline shell works and API/private pages are excluded from caches |
| Live YouTube Data API v3 Search | Blocked (external key) | Requires `YOUTUBE_API_KEY` |
| Live Whisper Speech-to-Text | Optional / Not installed | Requires `faster-whisper` + media |
| Remote Git Push | Completed | `main` pushed to `walidchy/ATHAR`; working tree clean |
