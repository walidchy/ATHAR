# ATHAR — أثر | Implementation Roadmap

Status legend: `[x]` Completed & Verified | `[~]` In Progress | `[ ]` Planned | `[!]` External Dependency / Credential Required

## Phase 0 — Discovery & Architecture
- [x] Product specification & capability boundaries
- [x] Modular monolith architecture & ADRs
- [x] Normalized database schema & ER diagram
- [x] Source permission policy & risk register
- [x] Monorepo repository structure

## Phase 1 — Foundation
- [x] FastAPI modular monolith with SQLAlchemy 2.0 + Alembic migrations
- [x] PostgreSQL + pgvector production config & zero-friction SQLite local dev support
- [x] Secure HttpOnly cookie auth, Argon2id/scrypt hashing, RBAC, audit logging
- [x] Next.js App Router frontend with design tokens (Light & Dark themes)
- [x] Original SVG brand identity (primary, Arabic/English wordmarks, icon, favicon, manifest)
- [x] Multilingual i18n (English, French, Arabic with RTL layout support)
- [x] Landing page, public catalog, auth pages, learner dashboard, admin shell

## Phase 2 — Knowledge Acquisition
- [x] Source registry with strict rights states (`EMBED_ONLY` .. `RESTRICTED`)
- [x] Backend SSRF-safe URL validation & processing policy enforcement
- [x] Authorized transcript ingestion & manual transcript correction editor
- [x] Background ingestion worker with stage tracking, retries, idempotency, logs
- [!] Live YouTube Data API v3 search requires `YOUTUBE_API_KEY`
- [!] Live speech-to-text requires optional `faster-whisper` + authorized audio media

## Phase 3 — ATHAR Intelligence
- [x] Provider abstraction (`LLM`, `Embedding`, `STT`, `Extraction`, `Reranking`)
- [x] Local grounded hybrid retrieval (BM25 + vector cosine) & extractive synthesis
- [x] Configurable OpenAI-compatible LLM & embedding provider
- [x] Structured knowledge extraction & draft course/quiz generation
- [x] Grounded AI Tutor with 6 learning modes, source citations, prompt-injection guards
- [x] Knowledge Graph & Digital Skill Twin foundation (database-backed interactive UI)
- [x] Content Review Studio with versioning & publication approval workflow
- [x] Evaluation dataset & metric runner (`Recall@K`, `MRR`, citation validity)

## Phase 4 — Learning Experience
- [x] Configurable Craft catalog (Moroccan Zellige & Woodworking + extensible schema)
- [x] Learning paths, enrollments, course player (chapters, transcript search, notes, bookmarks)
- [x] Multi-type assessments (MCQ, multi-answer, true/false, ordering, numeric)
- [x] Skill mastery tracking, rule-based recommendations, learner portfolio

## Phase 5 — Zellige Virtual Workshop
- [x] Deterministic reusable simulation core
- [x] Interactive 2D geometric canvas (squares, triangles, rhombuses, hexagons, octagons, 8-point star)
- [x] Grid snapping, rotation, 4-fold/8-fold symmetry, undo/redo, zoom/pan
- [x] Deterministic overlap, gap, rotation, symmetry & challenge validation
- [x] Guided challenges + free creative mode + SVG/PNG export + server save/resume

## Phase 6 — Woodworking Virtual Workshop
- [x] Lightweight procedural 3D viewport (React Three Fiber) + automatic 2D fallback
- [x] Stool/table assembly with snap points, sequence checks, exploded view, dimensions
- [x] Interactive measurement & material estimation exercises
- [x] Deterministic server-side scoring & progress integration

## Phase 7 — Hardening & Beta Preparation
- [x] Automated backend unit/integration/security tests (pytest)
- [x] Frontend lint, typecheck, dependency audit & production build
- [x] Installable PWA manifest, platform-sized icons, production service worker & public-only offline shell
- [x] CI workflow (`.github/workflows/ci.yml`)
- [x] Windows `Start-ATHAR.bat` / `Stop-ATHAR.bat` and `docker-compose.yml`
- [ ] External security audit & legal review of Moroccan Law 09-08 compliance
- [ ] Production hosting provisioning & live TLS deployment

## Phase 8 — Future Expansion (Documented, Not Prematurely Built)
- [ ] Level 3: Computer Vision practical coaching (hand/object tracking)
- [ ] Level 4: Artisan Studio, mentorship, apprenticeships, revenue sharing
- [ ] Level 5: Global vocational knowledge network, Darija/Tamazight/Hassaniya datasets
