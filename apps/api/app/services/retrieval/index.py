"""What the tutor is allowed to read.

Only three things are ever indexed: the published snapshot of a course, published
craft pages, and the transcript of a recording whose rights and content were both
approved. Quiz questions are left out on purpose: they contain the answers.
"""

from __future__ import annotations

import logging
import time
from collections.abc import Iterable
from typing import Any

import httpx
import numpy as np
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.core.clock import utcnow
from app.core.i18n import LANGUAGES, pick, ui_language
from app.models.entities import (
    Course,
    CourseVersion,
    Craft,
    KnowledgeChunk,
    Lesson,
    PlatformSetting,
    ProcessStep,
    Source,
    SourceTranscript,
    TranscriptSegment,
)
from app.services.ai.embeddings import get_embedder
from app.services.ai.llm import record_usage

log = logging.getLogger("athar.index")
WINDOW_SECONDS = 25.0


def touch_index(db: Session) -> None:
    """Every process compares this stamp before it searches."""
    row = db.get(PlatformSetting, "index") or PlatformSetting(key="index", value={})
    row.value = {"stamp": utcnow().isoformat()}
    db.merge(row)


# ------------------------------------------------------------------- builders


def _block_text(block: dict[str, Any], lang: str) -> tuple[str, str]:
    kind = block.get("type")
    if kind in ("text", "warning"):
        return pick(block.get("heading"), lang), pick(block.get("body"), lang)
    if kind == "steps":
        return pick(block.get("heading"), lang), " ".join(pick(s, lang) for s in block.get("items", []))
    # "clip" blocks are left out: what is said in a recording is indexed from its transcript,
    # once, with the second at which it is said
    if kind == "figure":
        return "", pick(block.get("caption"), lang)
    return "", ""


def index_course(db: Session, course: Course) -> int:
    db.execute(delete(KnowledgeChunk).where(KnowledgeChunk.course_id == course.id, KnowledgeChunk.kind == "lesson"))
    touch_index(db)
    if not course.published_version or course.status != "published":
        return 0
    version = db.scalar(
        select(CourseVersion).where(
            CourseVersion.course_id == course.id, CourseVersion.version_number == course.published_version
        )
    )
    if version is None:
        return 0
    rows: list[KnowledgeChunk] = []
    snap = version.snapshot
    for lang in snap.get("languages") or ["en"]:
        lang = ui_language(lang)
        for lesson in (each for m in snap["modules"] for each in m["lessons"]):
            title = pick(lesson["title"], lang)
            pending = pick(lesson.get("summary"), lang)
            pieces: list[tuple[str, str]] = []
            for block in lesson.get("blocks", []):
                heading, body = _block_text(block, lang)
                if not body:
                    continue
                if pending or len(body) < 90:  # short captions travel with the text before them
                    if pending:
                        pieces.append((heading, f"{pending} {body}"))
                        pending = ""
                    elif pieces:
                        pieces[-1] = (pieces[-1][0], f"{pieces[-1][1]} {body}")
                    continue
                pieces.append((heading, body))
            if pending:
                pieces.append(("", pending))
            for i, (heading, body) in enumerate(pieces):
                rows.append(
                    KnowledgeChunk(
                        kind="lesson",
                        craft_id=course.craft_id,
                        course_id=course.id,
                        lesson_id=lesson["id"],
                        source_id=course.source_id,
                        language=lang,
                        chunk_index=i,
                        heading=f"{title} · {heading}" if heading else title,
                        content=body,
                    )
                )
    return _store(db, rows)


def index_craft(db: Session, craft: Craft) -> int:
    db.execute(delete(KnowledgeChunk).where(KnowledgeChunk.craft_id == craft.id, KnowledgeChunk.kind == "craft"))
    touch_index(db)
    if not craft.is_published:
        return 0
    rows = []
    for lang in LANGUAGES:
        text = " ".join([pick(craft.summary, lang), *(pick(f.get("text"), lang) for f in craft.facts)]).strip()
        if text:
            rows.append(
                KnowledgeChunk(
                    kind="craft", craft_id=craft.id, language=lang, heading=pick(craft.name, lang), content=text
                )
            )
    return _store(db, rows)


def index_source(db: Session, source: Source) -> int:
    db.execute(delete(KnowledgeChunk).where(KnowledgeChunk.source_id == source.id, KnowledgeChunk.kind == "transcript"))
    touch_index(db)
    if source.review_status != "approved" or not (source.allow_processing and source.allow_publication):
        return 0
    transcript = db.scalar(select(SourceTranscript).where(SourceTranscript.source_id == source.id))
    if transcript is None:
        return 0
    # One passage per reviewed step, so an answer can point at the second where it is said.
    course = db.scalar(select(Course).where(Course.source_id == source.id, Course.status == "published"))
    lesson = (
        db.scalar(select(Lesson).where(Lesson.course_id == course.id).order_by(Lesson.order_index)) if course else None
    )
    steps = db.scalars(
        select(ProcessStep).where(ProcessStep.source_id == source.id).order_by(ProcessStep.order_index)
    ).all()
    segments = list(transcript.segments)
    spans: list[tuple[float, float, str, str]] = []
    for step in steps:
        said = " ".join(
            s.text.strip() for s in segments if step.start_seconds - 0.01 <= s.start_seconds < step.end_seconds
        ).strip()
        spans.append((step.start_seconds, step.end_seconds, f"{source.title} · {step.title}", said or step.detail))
    if not spans:
        window: list[TranscriptSegment] = []
        for seg in [*segments, None]:
            if window and (seg is None or seg.end_seconds - window[0].start_seconds > WINDOW_SECONDS):
                spans.append(
                    (
                        window[0].start_seconds,
                        window[-1].end_seconds,
                        source.title,
                        " ".join(s.text.strip() for s in window),
                    )
                )
                window = []
            if seg is not None:
                window.append(seg)
    rows = [
        KnowledgeChunk(
            kind="transcript",
            source_id=source.id,
            craft_id=source.craft_id,
            course_id=course.id if course else None,
            lesson_id=lesson.id if lesson else None,
            language=ui_language(transcript.language),
            chunk_index=i,
            start_seconds=start,
            end_seconds=end,
            heading=heading,
            content=text.strip(),
        )
        for i, (start, end, heading, text) in enumerate(spans)
        if text.strip()
    ]
    return _store(db, rows)


def forget_source(db: Session, source_id: str) -> None:
    db.execute(delete(KnowledgeChunk).where(KnowledgeChunk.source_id == source_id))
    touch_index(db)


# ----------------------------------------------------------------- embeddings


def _store(db: Session, rows: list[KnowledgeChunk]) -> int:
    """Words are searchable at once. A model vector may take seconds each on a
    laptop, so those are filled in by the worker (see ``refresh_embeddings``)."""
    db.add_all(rows)
    db.flush()
    if get_embedder().name.startswith("local"):
        embed_chunks(db, rows)
    return len(rows)


def embed_chunks(db: Session, rows: Iterable[KnowledgeChunk], batch: int = 12) -> int:
    rows = list(rows)
    embedder = get_embedder()
    done = 0
    for i in range(0, len(rows), batch):
        part = rows[i : i + batch]
        started = time.perf_counter()
        try:
            vectors = embedder.embed([f"{r.heading}\n{r.content}" for r in part])
        except (httpx.HTTPError, KeyError, ValueError) as exc:
            # lexical search still works; the worker retries later
            log.warning("embedding failed (%s); %d chunks left without vectors", type(exc).__name__, len(rows) - i)
            record_usage(db, embedder.name.split(":")[0], embedder.name, "embed", started, ok=False)
            break
        # a short answer leaves the last rows without a vector; the next pass takes them
        for row, vector in zip(part, vectors, strict=False):
            row.embedding = np.asarray(vector, dtype=np.float32).tobytes()
            row.embedding_model = embedder.name
        done += len(part)
        if not embedder.name.startswith("local"):
            record_usage(db, embedder.name.split(":")[0], embedder.name, "embed", started)
    return done


def refresh_embeddings(db: Session, limit: int = 12) -> int:
    """Give a vector to chunks that miss one or were made by another model."""
    name = get_embedder().name
    rows = db.scalars(select(KnowledgeChunk).where(KnowledgeChunk.embedding_model != name).limit(limit)).all()
    if not rows:
        return 0
    done = embed_chunks(db, rows)
    if done:
        touch_index(db)
    return done


def index_status(db: Session) -> dict[str, Any]:
    name = get_embedder().name
    total = db.scalar(select(func.count()).select_from(KnowledgeChunk)) or 0
    ready = (
        db.scalar(select(func.count()).select_from(KnowledgeChunk).where(KnowledgeChunk.embedding_model == name)) or 0
    )
    kinds = dict(db.execute(select(KnowledgeChunk.kind, func.count()).group_by(KnowledgeChunk.kind)).all())
    return {"embedder": name, "chunks": total, "embedded": ready, "by_kind": kinds}


def reindex_all(db: Session) -> int:
    total = 0
    for craft in db.scalars(select(Craft)):
        total += index_craft(db, craft)
    for course in db.scalars(select(Course)):
        total += index_course(db, course)
    for source in db.scalars(select(Source).where(Source.kind.in_(("video", "audio", "transcript")))):
        total += index_source(db, source)
    return total
