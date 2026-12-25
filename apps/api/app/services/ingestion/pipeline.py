from __future__ import annotations

import hashlib
import re
import threading
from typing import Any, List, Optional

from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.core.security import sanitize_untrusted_text, utcnow
from app.models.entities import (
    Course,
    CourseModule,
    Craft,
    IngestionJob,
    IngestionJobStep,
    KnowledgeChunk,
    KnowledgeEntity,
    KnowledgeRelationship,
    Lesson,
    LessonSource,
    Source,
    SourceTranscript,
    TranscriptSegment,
)
from app.services.ai.providers import get_embedding_provider, get_extractor

PROCESSING_ALLOWED_RIGHTS = {
    "AUTHORIZED_TRANSCRIPT",
    "AUTHORIZED_PROCESSING",
    "AUTHORIZED_TRAINING",
    "PUBLIC_DOMAIN",
}

FULL_AI_ALLOWED_RIGHTS = {
    "AUTHORIZED_PROCESSING",
    "AUTHORIZED_TRAINING",
    "PUBLIC_DOMAIN",
}

PIPELINE_STAGES = [
    "validate_rights",
    "normalize_transcript",
    "segment_content",
    "extract_knowledge",
    "build_embeddings",
    "update_knowledge_graph",
]


def can_process_source(source: Source) -> tuple[bool, str]:
    if source.rights_status in ("RESTRICTED", "REVIEW_REQUIRED"):
        return False, f"Source rights status '{source.rights_status}' blocks automated processing."
    if source.rights_status == "EMBED_ONLY":
        return False, "EMBED_ONLY sources may only be embedded for viewing; transcript & AI processing are blocked."
    if source.rights_status not in PROCESSING_ALLOWED_RIGHTS:
        return False, f"Rights status '{source.rights_status}' is not eligible for processing."
    if not source.allow_processing and source.rights_status != "PUBLIC_DOMAIN":
        return False, "Source flag allow_processing is false; grant explicit processing permission first."
    return True, "ok"


def segment_transcript_text(text: str, total_duration: int = 300) -> List[dict[str, Any]]:
    cleaned = sanitize_untrusted_text(text, max_length=120000).strip()
    if not cleaned:
        return []
    paragraphs = [p.strip() for p in re.split(r"\n\s*\n+", cleaned) if p.strip()]
    if len(paragraphs) == 1:
        # Split long single block into ~450 char sentence chunks
        sentences = re.split(r"(?<=[.!?])\s+", paragraphs[0])
        grouped: List[str] = []
        buf = ""
        for s in sentences:
            if len(buf) + len(s) > 450 and buf:
                grouped.append(buf.strip())
                buf = s
            else:
                buf = f"{buf} {s}".strip()
        if buf:
            grouped.append(buf)
        paragraphs = grouped

    step_dur = max(total_duration / max(len(paragraphs), 1), 20.0)
    segments: List[dict[str, Any]] = []
    for idx, para in enumerate(paragraphs):
        first_line = para.splitlines()[0]
        chapter = first_line[:60] if len(first_line) <= 72 and ":" in first_line[:40] else f"Section {idx + 1}"
        segments.append(
            {
                "segment_index": idx,
                "start_seconds": round(idx * step_dur, 1),
                "end_seconds": round((idx + 1) * step_dur, 1),
                "chapter_title": chapter,
                "text": para,
            }
        )
    return segments


def run_ingestion_job_sync(job_id: str, db: Optional[Session] = None) -> IngestionJob:
    owns_db = db is None
    session = db or SessionLocal()
    try:
        job = session.query(IngestionJob).filter(IngestionJob.id == job_id).first()
        if not job:
            raise ValueError(f"Job {job_id} not found")
        source = session.query(Source).filter(Source.id == job.source_id).first()
        if not source:
            job.status = "failed"
            job.error_message = "Source not found."
            session.commit()
            return job

        job.status = "running"
        job.attempts += 1
        job.logs = list(job.logs or []) + [{"ts": utcnow().isoformat(), "msg": "Pipeline started"}]
        source.processing_status = "processing"
        session.commit()

        def _mark_step(stage: str, st: str, msg: str, pct: int) -> None:
            step = (
                session.query(IngestionJobStep)
                .filter(IngestionJobStep.job_id == job.id, IngestionJobStep.stage_name == stage)
                .first()
            )
            if not step:
                step = IngestionJobStep(job_id=job.id, stage_name=stage)
                session.add(step)
            step.status = st
            step.message = msg
            if st == "running":
                step.started_at = utcnow()
            elif st in ("completed", "failed"):
                step.finished_at = utcnow()
            job.current_stage = stage
            job.progress_percent = pct
            job.logs = list(job.logs or []) + [{"ts": utcnow().isoformat(), "stage": stage, "msg": msg}]
            session.commit()

        # Stage 1: Rights validation
        _mark_step("validate_rights", "running", "Validating source rights and permissions", 10)
        allowed, reason = can_process_source(source)
        if not allowed:
            _mark_step("validate_rights", "failed", reason, 10)
            job.status = "failed"
            job.error_message = reason
            source.processing_status = "blocked_by_rights"
            session.commit()
            return job
        _mark_step("validate_rights", "completed", "Rights verified for processing", 20)

        # Stage 2: Transcript acquisition & normalization
        _mark_step("normalize_transcript", "running", "Loading authorized transcript", 30)
        transcript = (
            session.query(SourceTranscript)
            .filter(SourceTranscript.source_id == source.id)
            .order_by(SourceTranscript.updated_at.desc())
            .first()
        )
        if not transcript:
            msg = "No authorized transcript attached. Upload a transcript before running AI ingestion."
            _mark_step("normalize_transcript", "failed", msg, 30)
            job.status = "failed"
            job.error_message = msg
            source.processing_status = "needs_transcript"
            session.commit()
            return job

        active_text = sanitize_untrusted_text(transcript.corrected_text or transcript.raw_text, 120000)
        source.content_hash = hashlib.sha256(active_text.encode("utf-8")).hexdigest()
        _mark_step("normalize_transcript", "completed", f"Normalized {len(active_text)} chars", 40)

        # Stage 3: Semantic segmentation
        _mark_step("segment_content", "running", "Segmenting transcript with timestamps", 55)
        session.query(TranscriptSegment).filter(TranscriptSegment.transcript_id == transcript.id).delete()
        raw_segments = segment_transcript_text(active_text, source.duration_seconds or 300)
        for seg in raw_segments:
            session.add(
                TranscriptSegment(
                    transcript_id=transcript.id,
                    source_id=source.id,
                    segment_index=seg["segment_index"],
                    start_seconds=seg["start_seconds"],
                    end_seconds=seg["end_seconds"],
                    chapter_title=seg["chapter_title"],
                    text=seg["text"],
                )
            )
        session.commit()
        _mark_step("segment_content", "completed", f"Created {len(raw_segments)} timestamped segments", 60)

        # Stage 4: Structured extraction
        _mark_step("extract_knowledge", "running", "Extracting tools, materials, concepts, safety notes", 72)
        craft = session.query(Craft).filter(Craft.id == source.craft_id).first() if source.craft_id else None
        craft_name = craft.name_en if craft else "General Craft"
        extractor = get_extractor()
        extracted = extractor.extract_entities(active_text, craft_name)
        _mark_step("extract_knowledge", "completed", f"Extracted {sum(len(v) for v in extracted.values())} items", 78)

        # Stage 5: Embeddings & RAG index
        _mark_step("build_embeddings", "running", "Generating vector embeddings for hybrid retrieval", 86)
        embedder = get_embedding_provider()
        session.query(KnowledgeChunk).filter(KnowledgeChunk.source_id == source.id).delete()
        for seg in raw_segments:
            vec = embedder.embed(seg["text"])
            session.add(
                KnowledgeChunk(
                    source_id=source.id,
                    craft_id=source.craft_id,
                    chunk_index=seg["segment_index"],
                    start_seconds=seg["start_seconds"],
                    end_seconds=seg["end_seconds"],
                    chapter_title=seg["chapter_title"],
                    content=seg["text"],
                    embedding_json=vec,
                    embedding_model=embedder.model,
                    token_count=len(seg["text"].split()),
                )
            )
        session.commit()
        _mark_step("build_embeddings", "completed", f"Indexed {len(raw_segments)} chunks ({embedder.model})", 92)

        # Stage 6: Knowledge graph update
        _mark_step("update_knowledge_graph", "running", "Updating craft knowledge graph nodes", 96)
        edges_added = 0
        if craft:
            root_slug = f"source-{source.id[:8]}"
            root_entity = (
                session.query(KnowledgeEntity)
                .filter(
                    KnowledgeEntity.craft_id == craft.id,
                    KnowledgeEntity.entity_type == "source",
                    KnowledgeEntity.slug == root_slug,
                )
                .first()
            )
            if not root_entity:
                root_entity = KnowledgeEntity(
                    craft_id=craft.id,
                    entity_type="source",
                    slug=root_slug,
                    label=source.title[:120],
                    description=source.description[:300],
                )
                session.add(root_entity)
                session.flush()

            for e_type, key in (("tool", "tools"), ("material", "materials"), ("concept", "concepts")):
                for label in extracted.get(key, []):
                    slug = re.sub(r"[^a-z0-9]+", "-", label.lower()).strip("-")[:80]
                    if not slug:
                        continue
                    ent = (
                        session.query(KnowledgeEntity)
                        .filter(
                            KnowledgeEntity.craft_id == craft.id,
                            KnowledgeEntity.entity_type == e_type,
                            KnowledgeEntity.slug == slug,
                        )
                        .first()
                    )
                    if not ent:
                        ent = KnowledgeEntity(craft_id=craft.id, entity_type=e_type, slug=slug, label=label)
                        session.add(ent)
                        session.flush()
                    exists = (
                        session.query(KnowledgeRelationship)
                        .filter(
                            KnowledgeRelationship.source_entity_id == root_entity.id,
                            KnowledgeRelationship.target_entity_id == ent.id,
                            KnowledgeRelationship.relation_type == "SUPPORTS",
                        )
                        .first()
                    )
                    if not exists:
                        session.add(
                            KnowledgeRelationship(
                                craft_id=craft.id,
                                source_entity_id=root_entity.id,
                                relation_type="SUPPORTS",
                                target_entity_id=ent.id,
                                evidence_note=f"Extracted from {source.title[:80]}",
                            )
                        )
                        edges_added += 1
            session.commit()
        _mark_step("update_knowledge_graph", "completed", f"Added {edges_added} knowledge edges", 100)

        job.status = "completed"
        job.progress_percent = 100
        job.result_summary = {
            "segments": len(raw_segments),
            "chunks_indexed": len(raw_segments),
            "extracted": extracted,
            "graph_edges_added": edges_added,
        }
        source.processing_status = "processed"
        session.commit()
        return job
    except Exception as exc:
        session.rollback()
        job = session.query(IngestionJob).filter(IngestionJob.id == job_id).first()
        if job:
            job.status = "failed"
            job.error_message = str(exc)[:1000]
            session.commit()
        raise
    finally:
        if owns_db:
            session.close()


def enqueue_ingestion_job(job_id: str) -> None:
    """Run ingestion job in a lightweight daemon background thread."""
    t = threading.Thread(target=run_ingestion_job_sync, args=(job_id,), daemon=True)
    t.start()


def generate_draft_course_from_source(
    db: Session,
    source: Source,
    craft: Craft,
    title: Optional[str] = None,
    difficulty: str = "beginner",
    language: str = "en",
) -> Course:
    allowed, reason = can_process_source(source)
    if not allowed:
        raise PermissionError(reason)

    segments = (
        db.query(TranscriptSegment)
        .filter(TranscriptSegment.source_id == source.id)
        .order_by(TranscriptSegment.segment_index)
        .all()
    )
    if not segments:
        raise ValueError("Source must be processed with transcript segments before generating a course.")

    extractor = get_extractor()
    full_text = "\n\n".join(s.text for s in segments)
    extracted = extractor.extract_entities(full_text, craft.name_en)

    base_slug = re.sub(r"[^a-z0-9]+", "-", (title or source.title).lower()).strip("-")[:60]
    slug = f"{base_slug}-{source.id[:6]}"
    course = Course(
        craft_id=craft.id,
        slug=slug,
        title=title or f"{source.title} — Structured Draft",
        description=f"Draft course generated from authorized source '{source.title}'. Requires human review before publication.",
        difficulty=difficulty,
        language=language,
        estimated_minutes=max(15, len(segments) * 6),
        learning_objectives=[
            f"Explain the core concepts covered in {source.title}.",
            f"Identify key tools and materials for {craft.name_en}.",
            "Verify safety guidelines before any real-world practice.",
        ],
        tools=extracted.get("tools", []),
        materials=extracted.get("materials", []),
        safety_notice=" ".join(extracted.get("safety_notices", []))
        or "Human safety review required prior to publication.",
        workshop_slug=craft.workshop_slug,
        status="review_required",
        generated_from_source_id=source.id,
    )
    db.add(course)
    db.flush()

    module = CourseModule(
        course_id=course.id,
        title="Module 1: Core Foundations",
        description="Automatically segmented from authorized transcript; review and refine before publishing.",
        order_index=0,
    )
    db.add(module)
    db.flush()

    for idx, seg in enumerate(segments[:8]):
        lesson = Lesson(
            module_id=module.id,
            course_id=course.id,
            title=seg.chapter_title or f"Lesson {idx + 1}",
            summary=seg.text[:180],
            content_markdown=f"### {seg.chapter_title or f'Lesson {idx + 1}'}\n\n{seg.text}\n\n*Source citation: {source.title} ({int(seg.start_seconds)}s–{int(seg.end_seconds)}s)*",
            order_index=idx,
            duration_seconds=max(60, int(seg.end_seconds - seg.start_seconds)),
            objectives=[f"Understand key principles from {seg.chapter_title or f'Section {idx + 1}'}"],
            key_concepts=extracted.get("concepts", [])[:4],
            tools=extracted.get("tools", [])[:4],
            materials=extracted.get("materials", [])[:4],
            chapters=[{"title": seg.chapter_title or f"Section {idx + 1}", "start_seconds": seg.start_seconds}],
        )
        db.add(lesson)
        db.flush()
        db.add(
            LessonSource(
                lesson_id=lesson.id,
                source_id=source.id,
                start_seconds=seg.start_seconds,
                end_seconds=seg.end_seconds,
                excerpt=seg.text[:300],
            )
        )

    # Link existing knowledge chunks to this draft course so AI Tutor works immediately during review
    db.query(KnowledgeChunk).filter(
        KnowledgeChunk.source_id == source.id,
        KnowledgeChunk.course_id.is_(None),
    ).update({"course_id": course.id})

    db.commit()
    db.refresh(course)
    return course
