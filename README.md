# ATHAR — أثر

> **Human knowledge should never be lost.**  
> *Preserve knowledge. Empower generations.*  
> Born in Morocco. Built for humanity.

**ATHAR (أثر)** is an AI-powered Human Knowledge Transfer and Interactive Vocational Learning Platform built to preserve, structure, and transmit practical craftsmanship and technical knowledge across generations.

Maintained by [Walid Chyboub](https://walidchyboub.com/) (`chyboubwalid@gmail.com`).

---

## Core Capabilities Implemented

- **Brand & Multilingual Editorial Experience (EN / FR / AR with RTL)**: Original geometric SVG brand identity, warm Moroccan-inspired light & dark themes, responsive layouts, and accessible controls.
- **Installable PWA & Offline Safety**: Web app manifest with platform-sized icons, a public landing-page/offline shell, and cached immutable frontend assets. API responses, account pages, and private learning resources are never cached.
- **Role-Based Authentication & Security**: Argon2id/scrypt password hashing, secure HttpOnly cookie sessions, session revocation, CSRF-aware SameSite configuration, RBAC (`visitor`, `learner`, `reviewer`, `artisan`, `admin`), rate limiting, security headers, SSRF URL validation, and prompt-injection guards.
- **Source Registry & Rights Enforcement**: Explicit rights states (`EMBED_ONLY`, `AUTHORIZED_TRANSCRIPT`, `AUTHORIZED_PROCESSING`, `AUTHORIZED_TRAINING`, `PUBLIC_DOMAIN`, `REVIEW_REQUIRED`, `RESTRICTED`) enforced by backend processing policies. Official YouTube Data API integration hook (no unauthorized scraping or downloading).
- **ATHAR Intelligence Engine**:
  - Provider abstraction (`LanguageModelProvider`, `EmbeddingProvider`, `SpeechRecognitionProvider`, `ContentExtractionProvider`, `RerankingProvider`).
  - Zero-cost transparent `local` mode (hybrid BM25/keyword + normalized vector cosine retrieval + grounded extractive synthesis) and configurable `openai_compatible` mode for cloud/local LLMs (OpenAI, Ollama, Groq, Gemini OpenAI endpoint).
  - Asynchronous background ingestion pipeline with stage tracking, retries, idempotency, and cost logging.
  - Draft course generation, structured skill/tool/material extraction, quiz generation, and human content review workflow with versioning.
  - Grounded **AI Tutor** with 6 learning modes (`explain`, `example`, `guide`, `quiz`, `review_mistake`, `find_source`) and verifiable source citations.
  - **ATHAR Knowledge Engine**: Real database-backed Knowledge Graph & Digital Skill Twin foundation with interactive visualization.
- **Interactive Learning Experience**: Craft catalog (configurable beyond Moroccan Zellige and Woodworking), learning paths, professional Course Player (reference/video viewer, chapter timeline, synchronized transcript search, notes, bookmarks, AI Tutor panel, keyboard shortcuts), multi-type assessments, skill mastery tracking, rule-based recommendations, and learner portfolio.
- **ATHAR Virtual Workshop**:
  - **Zellige Studio (2D SVG/Canvas)**: Mathematically accurate geometric pieces (square, triangle, rhombus, hexagon, octagon, 8-point star *khatam*), grid snapping, rotation, 4-fold/8-fold symmetry, overlap/gap/rotation/objective deterministic validation, undo/redo, zoom/pan, guided challenges + free creative mode, SVG/PNG export, and server-side save/resume.
  - **Woodworking Studio (3D React Three Fiber + 2D Fallback)**: Interactive procedural 3D wooden stool/table assembly (tabletop, legs, stretchers/rails), orbit controls, snap points, assembly sequence validation, exploded view, dimension overlays, interactive measurement & material estimation exercises, deterministic rule validation, and automatic 2D fallback when WebGL is unavailable.
- **Content Review Studio & Admin Dashboard**: Side-by-side source/transcript/lesson review, approve/reject/publish workflows, real database metrics (never fake charts), job monitoring, AI usage logs, and security audit trail.

---

## Architecture Overview

See [docs/architecture/ARCHITECTURE.md](docs/architecture/ARCHITECTURE.md) for system diagrams, ER diagram, ADRs, and risk register.

```text
ATHAR/
  apps/
    web/          # Next.js (App Router), React, TypeScript, Tailwind CSS, R3F
    api/          # FastAPI modular monolith, SQLAlchemy 2.0, Alembic, pgvector/SQLite
  content/
    fixtures/     # Clearly-labeled original educational fixtures (Zellige & Woodworking)
    schemas/      # JSON schemas for extensible craft definitions
  docs/
    architecture/ # System architecture, ER diagram, ADRs, risk register
    ai/           # AI pipeline, RAG vs training, evaluation methodology
    security/     # Threat model, source rights, Moroccan Law 09-08 privacy notes
    deployment/   # Windows local dev & production deployment guide
  .github/
    workflows/    # CI workflow (tests, type checks, build)
  docker-compose.yml
  Start-ATHAR.bat
  Stop-ATHAR.bat
```

---

## Quick Start (Windows)

### Prerequisites
- Python 3.11+ (tested on 3.13)
- Node.js 20.9+ (tested on 26)
- Optional: Docker Desktop (for PostgreSQL + pgvector + Redis)

### One-Click Local Start
```bat
Start-ATHAR.bat
```
And stop only ATHAR-owned processes with:
```bat
Stop-ATHAR.bat
```

### Manual Setup

1. **Copy environment template**
   ```powershell
   Copy-Item .env.example .env
   ```
2. **Backend (FastAPI)**
   ```powershell
   python -m venv .venv
   .\.venv\Scripts\python.exe -m pip install -r apps\api\requirements.txt
   Set-Location apps\api
   ..\..\.venv\Scripts\python.exe -m app.seed
   ..\..\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
   ```
   API docs available at `http://localhost:8000/docs`.
3. **Frontend (Next.js)**
   ```powershell
   Set-Location apps\web
   npm install
   npm run dev
   ```
   Web app available at `http://localhost:3000`.

### Docker Compose (PostgreSQL + pgvector + Redis)
```powershell
docker compose up --build
```

---

## Development Fixtures & Credentials Transparency

When `SEED_DEMO_ACCOUNTS=true` (development only), the idempotent seeder creates local demo accounts and clearly-labeled **original ATHAR educational fixtures** for Moroccan Zellige and Woodworking so the entire end-to-end platform can be explored and verified without requiring copyrighted transcripts or paid API keys.

| Role | Email | Password |
|---|---|---|
| Administrator | `admin@athar.example` | `AtharAdmin!2026` |
| Content Reviewer | `reviewer@athar.example` | `AtharReview!2026` |
| Learner | `learner@athar.example` | `AtharLearn!2026` |

> Disable `SEED_DEMO_ACCOUNTS=false` and change `SESSION_SECRET` before any staging or production deployment.

---

## AI Mode & Honest Limitations

- **Default `AI_LLM_PROVIDER=local`**: Uses deterministic hybrid retrieval (token + cosine vector similarity over normalized segments) and grounded extractive synthesis. Responses are transparently tagged with `mode: "local_extractive"` so users never mistake extractive synthesis for a generative cloud LLM.
- **Optional `AI_LLM_PROVIDER=openai_compatible`**: Connect any OpenAI-compatible API (`LLM_API_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`) for generative explanations while preserving strict grounding and source citations.
- **YouTube Integration**: Official YouTube Data API v3 metadata discovery hook only. ATHAR never downloads copyrighted videos or scrapes transcripts without authorization.
- **Digital Practice vs. Real-World Competence**: Virtual workshops teach geometric reasoning, spatial planning, and measurement fundamentals. They **do not** certify physical craftsmanship or hazardous machinery safety.

---

## Documentation

- [Architecture & ER Diagram](docs/architecture/ARCHITECTURE.md)
- [AI Pipeline, RAG & Evaluation](docs/ai/AI_PIPELINE.md)
- [Source Rights, Security & Privacy](docs/security/SOURCE_RIGHTS_AND_PRIVACY.md)
- [Deployment Guide](docs/deployment/DEPLOYMENT.md)
- [Roadmap](ROADMAP.md)
- [Security Policy](SECURITY.md)
- [Contributing](CONTRIBUTING.md)

---

## License

MIT License — see [LICENSE](LICENSE).
