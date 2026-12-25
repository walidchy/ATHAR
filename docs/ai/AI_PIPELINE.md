# ATHAR Intelligence — AI Pipeline, RAG & Evaluation

## 1. Provider Abstraction

Defined in `apps/api/app/services/ai/providers.py`:

- `LanguageModelProvider`: Generates grounded explanations, course drafts, and structured answers.
- `EmbeddingProvider`: Produces vector representations for semantic retrieval.
- `SpeechRecognitionProvider`: Hook for authorized media transcription (`faster-whisper` optional).
- `ContentExtractionProvider`: Extracts skills, tools, materials, concepts, measurements, and safety notices.
- `RerankingProvider`: Scores retrieved chunks against learner intent and lesson context.

## 2. Asynchronous Ingestion Pipeline

1. Source registration & SSRF check
2. Rights validation (`AUTHORIZED_TRANSCRIPT`, `AUTHORIZED_PROCESSING`, `AUTHORIZED_TRAINING`, or `PUBLIC_DOMAIN` required for AI stages)
3. Transcript normalization & timestamp preservation
4. Semantic chunking with overlap
5. Structured entity extraction (Skills, Tools, Materials, Safety Notices)
6. Vector embedding & DB indexing (`knowledge_chunks`)
7. Knowledge Graph relationship creation
8. Draft course / lesson / quiz generation
9. Human review queue (`review_required`) before `published`

## 3. RAG vs. Model Training

- **Initial Release uses RAG + Structured Knowledge + Human Review**, NOT foundation model training from scratch.
- Fine-tuning datasets may only be exported from sources carrying explicit `AUTHORIZED_TRAINING` permission.

## 4. Evaluation Framework

Located in `content/fixtures/eval_dataset.json` and runnable via `POST /api/v1/admin/evaluation/run` or pytest:

- **Recall@K** — Fraction of relevant source chunks retrieved in top K.
- **Mean Reciprocal Rank (MRR)** — Ranking position of the first relevant chunk.
- **Citation Validity** — Percentage of returned citations referencing real, authorized segments in the active course.

No benchmark numbers are fabricated; all reported results are computed live against the database.
