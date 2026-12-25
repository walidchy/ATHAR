from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List

from sqlalchemy.orm import Session

from app.models.entities import Craft, KnowledgeChunk, Source
from app.services.ai.providers import cosine_similarity, get_embedding_provider, get_reranker


def retrieve_chunks(
    db: Session,
    query: str,
    craft_id: str | None = None,
    course_id: str | None = None,
    top_k: int = 5,
) -> List[Dict[str, Any]]:
    embedder = get_embedding_provider()
    reranker = get_reranker()
    q_vec = embedder.embed(query)

    q = db.query(KnowledgeChunk, Source).join(Source, Source.id == KnowledgeChunk.source_id)
    # Enforce rights: never retrieve from RESTRICTED, REVIEW_REQUIRED, or EMBED_ONLY
    q = q.filter(Source.rights_status.notin_(["RESTRICTED", "REVIEW_REQUIRED", "EMBED_ONLY"]))
    if course_id:
        q = q.filter(KnowledgeChunk.course_id == course_id)
    elif craft_id:
        q = q.filter(KnowledgeChunk.craft_id == craft_id)

    rows = q.all()
    if not rows and course_id:
        # Fallback to craft-wide chunks if course-specific linking is sparse
        rows = (
            db.query(KnowledgeChunk, Source)
            .join(Source, Source.id == KnowledgeChunk.source_id)
            .filter(Source.rights_status.notin_(["RESTRICTED", "REVIEW_REQUIRED", "EMBED_ONLY"]))
            .all()
        )

    candidates: List[Dict[str, Any]] = []
    for chunk, source in rows:
        vec_score = cosine_similarity(q_vec, chunk.embedding_json or [])
        candidates.append(
            {
                "chunk_id": chunk.id,
                "source_id": source.id,
                "source_title": source.title,
                "source_creator": source.creator,
                "rights_status": source.rights_status,
                "chapter_title": chunk.chapter_title,
                "start_seconds": chunk.start_seconds,
                "end_seconds": chunk.end_seconds,
                "content": chunk.content,
                "vector_score": vec_score,
                "score": vec_score,
            }
        )
    ranked = reranker.rerank(query, candidates)
    return ranked[:top_k]


def run_eval_suite(db: Session, k: int = 3) -> Dict[str, Any]:
    """Run live retrieval evaluation against content/fixtures/eval_dataset.json."""
    dataset_path = Path(__file__).resolve().parents[5] / "content" / "fixtures" / "eval_dataset.json"
    if not dataset_path.exists():
        return {"error": f"Dataset not found at {dataset_path}"}

    data = json.loads(dataset_path.read_text(encoding="utf-8"))
    cases = data.get("cases", [])
    results = []
    hits = 0
    mrr_total = 0.0
    valid_citations = 0
    total_citations = 0

    for case in cases:
        craft = db.query(Craft).filter(Craft.slug == case["craft_slug"]).first()
        retrieved = retrieve_chunks(db, case["query"], craft_id=craft.id if craft else None, top_k=k)
        expected = [kw.lower() for kw in case["expected_keywords"]]

        first_hit_rank = None
        for idx, ch in enumerate(retrieved, start=1):
            total_citations += 1
            if ch.get("source_id") and ch.get("source_title"):
                valid_citations += 1
            text_l = ch["content"].lower()
            matched = sum(1 for kw in expected if kw in text_l)
            if first_hit_rank is None and matched >= 2:
                first_hit_rank = idx

        hit = first_hit_rank is not None
        if hit:
            hits += 1
            mrr_total += 1.0 / first_hit_rank

        results.append(
            {
                "id": case["id"],
                "query": case["query"],
                "hit": hit,
                "rank": first_hit_rank,
                "top_score": retrieved[0]["score"] if retrieved else 0.0,
                "retrieved_count": len(retrieved),
            }
        )

    n = max(len(cases), 1)
    return {
        "dataset_version": data.get("version", "1.0.0"),
        "k": k,
        "case_count": len(cases),
        "recall_at_k": round(hits / n, 4),
        "mrr": round(mrr_total / n, 4),
        "citation_validity": round(valid_citations / max(total_citations, 1), 4),
        "note": "Measured live against currently indexed authorized chunks using active embedding provider.",
        "cases": results,
    }
