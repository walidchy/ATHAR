# ATHAR — Architecture Decision Document

## 1. System Architecture

ATHAR uses a **Modular Monolith** optimized for maintainability, security, and modest CPU-only hardware (16 GB RAM, no GPU required).

```mermaid
flowchart LR
  subgraph Client["Next.js Web App (EN / FR / AR RTL)"]
    UI["Pages & Design System"]
    CP["Course Player & Tutor"]
    Z2D["Zellige Studio (2D SVG)"]
    W3D["Woodworking Studio (3D R3F / 2D Fallback)"]
    KG["Knowledge Graph Viewer"]
  end

  subgraph API["FastAPI Modular Monolith (/api/v1)"]
    Auth["Identity & RBAC"]
    Sources["Source Registry & Rights Engine"]
    Worker["Async Ingestion Worker"]
    Intel["ATHAR Intelligence (RAG / Extraction / Course Gen)"]
    Learn["Learning Paths, Assessments & Mastery"]
    Sim["Deterministic Simulation Validator"]
    Admin["Review Studio, Analytics & Audit"]
  end

  subgraph Data["Persistence & Storage"]
    DB["PostgreSQL + pgvector (SQLite dev fallback)"]
    Redis["Redis (optional cache/queue in prod)"]
    Store["Local / Object Storage"]
  end

  Client -->|"HTTPS + HttpOnly Cookie"| API
  API --> DB
  API --> Store
  Worker --> DB
  Worker --> Intel
  API -.-> Redis
```

## 2. Core Entity-Relationship Diagram

```mermaid
erDiagram
  users ||--o{ user_roles : has
  roles ||--o{ user_roles : grants
  users ||--o{ sessions : owns
  crafts ||--o{ skills : contains
  crafts ||--o{ courses : organizes
  skills ||--o{ knowledge_relationships : links
  sources ||--o{ source_transcripts : provides
  source_transcripts ||--o{ transcript_segments : splits_into
  sources ||--o{ ingestion_jobs : processed_by
  courses ||--o{ course_modules : contains
  course_modules ||--o{ lessons : contains
  lessons ||--o{ lesson_sources : cites
  courses ||--o{ enrollments : tracks
  users ||--o{ enrollments : joins
  users ||--o{ lesson_progress : records
  users ||--o{ learner_skills : develops
  courses ||--o{ quizzes : assesses
  quizzes ||--o{ questions : includes
  users ||--o{ quiz_attempts : submits
  courses ||--o{ knowledge_chunks : indexes
  users ||--o{ tutor_conversations : starts
  tutor_conversations ||--o{ tutor_messages : logs
  simulations ||--o{ simulation_sessions : instantiates
  users ||--o{ workshop_projects : saves
  courses ||--o{ content_reviews : undergoes
  users ||--o{ audit_logs : triggers
```

## 3. Architecture Decision Records (ADRs)

### ADR-001: Modular Monolith over Microservices
- **Decision**: Build all backend domains inside one well-structured FastAPI application with clear service modules.
- **Rationale**: Eliminates distributed transaction overhead, reduces memory usage on local Windows hardware, and preserves clean boundaries for future extraction.

### ADR-002: Relational Knowledge Graph over Neo4j
- **Decision**: Store `knowledge_entities` and `knowledge_relationships` in PostgreSQL with indexed `(source_entity_id, relation_type, target_entity_id)`.
- **Rationale**: Zero extra database service needed for initial scale; joins and recursive CTEs cleanly serve craft dependency graphs.

### ADR-003: PostgreSQL + pgvector with Zero-Friction SQLite Dev Support
- **Decision**: Use SQLAlchemy 2.0 ORM with portable JSON-serialized vector embeddings and optional `pgvector` indexing in PostgreSQL.
- **Rationale**: Allows instant local startup and deterministic automated testing without Docker, while Docker Compose and production run PostgreSQL 16 + pgvector.

### ADR-004: HttpOnly Cookie Sessions over localStorage JWT
- **Decision**: Store hashed opaque session tokens in DB and issue `HttpOnly`, `SameSite=Lax` cookies.
- **Rationale**: Mitigates XSS token theft and enables instant server-side session revocation.

### ADR-005: Dual-Mode AI Engine (Local Extractive + OpenAI-Compatible)
- **Decision**: Provide a strict provider interface supporting both zero-cost local hybrid retrieval/extractive synthesis and configurable OpenAI-compatible APIs.
- **Rationale**: Ensures the platform is genuinely usable offline and free of vendor lock-in while remaining transparent (`mode: "local_extractive"` vs `"llm_grounded"`).

### ADR-006: Deterministic Simulation Core Separate from AI & Rendering
- **Decision**: All Zellige geometry constraints and Woodworking assembly/measurement checks execute deterministically in pure TypeScript + mirrored Python validation rules.
- **Rationale**: Guarantees accurate, reproducible feedback without hallucinated geometry checks or executing AI-generated code.

## 4. Risk Register

| Risk | Severity | Mitigation |
|---|---|---|
| Unauthorized copyrighted content ingestion | High | Explicit rights enum enforced in backend pipeline; embed-only blocks transcript/AI extraction |
| AI hallucination in craft instructions | High | Mandatory source citations, uncertainty markers, human review gate before publishing |
| Physical injury from simulated carpentry advice | Critical | Safety notices reviewed by humans; explicit disclaimer that digital practice ≠ certification |
| Prompt injection via imported transcripts | High | Untrusted data delimiters, output schema validation, zero tool/code execution from AI |
| Hardware bottleneck on CPU-only laptops | Medium | Lightweight local retrieval, procedural Three.js geometry, automatic 2D WebGL fallback |
