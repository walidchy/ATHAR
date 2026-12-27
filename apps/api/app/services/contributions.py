"""Recordings sent by the people who hold the knowledge.

The contributor stays in charge: nothing is processed without their statement,
nothing is published without a reviewer, and one click takes it all back.
"""

from __future__ import annotations

import shutil
from datetime import timedelta
from pathlib import Path
from typing import Any

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.clock import aware, utcnow
from app.core.config import get_settings
from app.core.security import clean_text
from app.models.entities import (
    ContentReview,
    Course,
    Craft,
    CraftNomination,
    IngestionJob,
    MediaAsset,
    ProcessStep,
    Question,
    Quiz,
    RightsDeclaration,
    SimulationDefinition,
    Skill,
    Source,
    SourceTranscript,
    TranscriptSegment,
    Upload,
    User,
)
from app.services.ingestion import drafts, pipeline
from app.services.ingestion.extract import Seg, find_terms, parse_transcript
from app.services.media.probe import NotMedia, probe, sha256_of
from app.services.publishing import readiness
from app.services.retrieval.index import forget_source, index_course

STATEMENT_VERSION = "2026-12"
LICENSE = "ATHAR-LEARN-1"
MAX_STEPS, MAX_SEGMENTS = 60, 1200
UPLOAD_KEPT = timedelta(hours=24)


def upload_file(upload_id: str) -> Path:
    folder = get_settings().storage_path / "uploads"
    folder.mkdir(parents=True, exist_ok=True)
    return folder / f"{upload_id}.part"


def drop_upload(db: Session, upload: Upload) -> None:
    """Forget an upload and the bytes it holds."""
    upload_file(upload.id).unlink(missing_ok=True)
    db.delete(upload)


def drop_stale_uploads(db: Session) -> None:
    """An upload untouched for a day is dropped, whoever opened it.

    Without this a phone that was lost half-way kept one of its owner's three places for ever,
    and its bytes stayed on the disk.
    """
    for upload in db.scalars(select(Upload).where(Upload.updated_at < utcnow() - UPLOAD_KEPT)):
        drop_upload(db, upload)
    db.flush()  # the caller counts what is left


def source_folder(source_id: str) -> Path:
    return get_settings().storage_path / "sources" / source_id


def new_craft(db: Session, user: User, name: str, place: str, language: str, family: str) -> Craft:
    """A craft the atlas does not know yet. It stays hidden until a reviewer accepts it."""
    base = "".join(ch if ch.isascii() and ch.isalnum() else "-" for ch in name.lower()).strip("-")[:40] or "craft"
    slug, n = f"community-{base}", 1
    while db.scalar(select(Craft.id).where(Craft.slug == slug)):
        n += 1
        slug = f"community-{base}-{n}"
    craft = Craft(
        slug=slug,
        family=family,
        name={language: name},
        summary={},
        place={language: place} if place else {},
        risk="at_risk",
        origin="community",
        is_published=False,
        display_order=900,
    )
    db.add(craft)
    db.flush()
    db.add(
        CraftNomination(
            name=name,
            place=place,
            description="Sent together with a recording.",
            relation="practitioner",
            language=language,
            craft_id=craft.id,
            submitted_by_id=user.id,
        )
    )
    return craft


def create_recording(db: Session, user: User, craft: Craft, data: dict[str, Any], upload: Upload | None) -> Source:
    rights = (
        "AUTHORIZED_TRAINING"
        if data["allow_training"]
        else "AUTHORIZED_PROCESSING"
        if data["allow_processing"]
        else "REVIEW_REQUIRED"
    )
    source = Source(
        craft_id=craft.id,
        kind="transcript",
        title=clean_text(data["title"], 200),
        creator=clean_text(data["creator"], 160),
        description=clean_text(data.get("description", ""), 1200),
        language=data["language"],
        rights_status=rights,
        license_info=LICENSE,
        allow_processing=data["allow_processing"],
        allow_publication=data["allow_publication"],
        allow_training=data["allow_training"],
        review_status="pending",
        created_by_id=user.id,
        # what a demonstration account sends is a sample: it is labelled as one wherever it is shown,
        # so it can never pass for a practitioner's recording
        is_fixture=bool(user.is_demo),
    )
    source.attribution_text = f"{source.creator}, “{source.title}”"
    db.add(source)
    db.flush()
    db.add(
        RightsDeclaration(
            source_id=source.id,
            declared_by_id=user.id,
            holder_name=clean_text(data["holder_name"], 160),
            holder_is_declarant=data["holder_is_declarant"],
            people_consented=data["people_consented"],
            license_code=LICENSE,
            allow_processing=data["allow_processing"],
            allow_publication=data["allow_publication"],
            allow_training=data["allow_training"],
            statement_version=STATEMENT_VERSION,
        )
    )
    duration = 0.0
    if upload is not None:
        part = upload_file(upload.id)
        info = probe(part)  # raises NotMedia: the caller answers 422 and nothing is kept
        folder = source_folder(source.id)
        folder.mkdir(parents=True, exist_ok=True)
        target = folder / f"original{info.extension}"
        shutil.move(str(part), target)
        upload.status = "consumed"
        source.kind, source.duration_seconds = ("video" if info.has_video else "audio"), info.duration
        digest = sha256_of(target)
        source.content_hash = digest
        duration = info.duration
        db.add(
            MediaAsset(
                source_id=source.id,
                kind="original",
                path=target.relative_to(get_settings().storage_path).as_posix(),
                mime="application/octet-stream",
                size_bytes=target.stat().st_size,
                sha256=digest,
                width=info.width,
                height=info.height,
            )
        )
    if data.get("transcript_text"):
        segments, estimated = parse_transcript(clean_text(data["transcript_text"], 60_000), duration)
        save_transcript(
            db, source, segments, origin="manual", verified=False, engine="estimated times" if estimated else ""
        )
    db.flush()
    return source


def save_transcript(
    db: Session,
    source: Source,
    segments: list[Seg],
    *,
    origin: str | None = None,
    verified: bool,
    engine: str | None = None,
    verifier: User | None = None,
) -> SourceTranscript:
    transcript = db.scalar(select(SourceTranscript).where(SourceTranscript.source_id == source.id))
    heard: dict[tuple[float, float], tuple[str, float]] = {}
    if transcript is None:
        transcript = SourceTranscript(source_id=source.id, language=source.language, origin=origin or "manual")
        db.add(transcript)
        db.flush()
    else:
        # what the machine first heard is kept beside every correction,
        # and its doubt stays on a line for as long as nobody has changed that line
        heard = {(s.start_seconds, s.end_seconds): (s.original_text, s.confidence) for s in transcript.segments}
        db.execute(delete(TranscriptSegment).where(TranscriptSegment.transcript_id == transcript.id))
        if origin:
            transcript.origin = origin
    if engine is not None:
        transcript.engine = engine
    transcript.is_verified, transcript.verified_by_id = verified, (verifier.id if verifier and verified else None)
    for i, s in enumerate(segments):
        first, doubt = heard.get((s.start, s.end), ("", 1.0))
        db.add(
            TranscriptSegment(
                transcript_id=transcript.id,
                source_id=source.id,
                segment_index=i,
                start_seconds=s.start,
                end_seconds=s.end,
                text=s.text,
                original_text=first,
                confidence=doubt if s.text == first else 1.0,
            )
        )
    db.flush()
    db.refresh(transcript)
    return transcript


def save_steps(db: Session, source: Source, steps: list[dict[str, Any]]) -> list[ProcessStep]:
    """Replace the steps with the ones a person arranged. Tools are re-read from their words unless given."""
    db.execute(delete(MediaAsset).where(MediaAsset.source_id == source.id, MediaAsset.kind == "keyframe"))
    shutil.rmtree(source_folder(source.id) / "stills", ignore_errors=True)
    db.execute(delete(ProcessStep).where(ProcessStep.source_id == source.id))
    rows = []
    for i, s in enumerate(sorted(steps, key=lambda s: s["start_seconds"])):
        detail = clean_text(s.get("detail", ""), 4000)
        tools, materials = find_terms(f"{s['title']} {detail}")
        rows.append(
            ProcessStep(
                source_id=source.id,
                order_index=i,
                title=clean_text(s["title"], 200),
                detail=detail,
                start_seconds=s["start_seconds"],
                end_seconds=max(s["end_seconds"], s["start_seconds"] + 0.5),
                tools=s["tools"] if s.get("tools") is not None else tools,
                materials=s["materials"] if s.get("materials") is not None else materials,
                cautions=[clean_text(c, 400) for c in s.get("cautions", [])][:6],
                origin="human",
            )
        )
    db.add_all(rows)
    db.flush()
    pipeline.attach_stills(db, source, rows)
    return rows


def course_of(db: Session, source: Source) -> Course | None:
    return db.scalar(select(Course).where(Course.source_id == source.id))


def submit(db: Session, source: Source) -> list[str]:
    """Ask for review. Returns the reasons why it cannot be sent yet."""
    course = course_of(db, source)
    transcript = db.scalar(select(SourceTranscript).where(SourceTranscript.source_id == source.id))
    problems = []
    if course is None:
        problems.append("no_draft")
    if transcript is None or not transcript.is_verified:
        problems.append("transcript_not_checked")
    if not source.allow_publication:
        problems.append("publication_not_allowed")
    if not db.scalar(select(ProcessStep.id).where(ProcessStep.source_id == source.id)):
        problems.append("no_steps")
    if course is not None and course.status not in drafts.EDITABLE:
        problems.append("already_sent")
    if not problems:
        course.status = "review_required"
        source.review_status = "pending"
    return problems


class NoStatement(RuntimeError):
    """No statement of rights is in force for the recording: there is nothing to widen."""


def allow(db: Session, source: Source, user: User, what: str) -> bool:
    """The holder allows now what they held back when they sent the recording.

    A statement is never edited. The one in force is closed and a wider one is written beside it,
    in today's wording, so the record keeps what was allowed and since when. Returns False when
    it was allowed already.
    """
    if getattr(source, f"allow_{what}"):
        return False
    current = db.scalar(
        select(RightsDeclaration)
        .where(RightsDeclaration.source_id == source.id, RightsDeclaration.withdrawn_at.is_(None))
        .order_by(RightsDeclaration.declared_at.desc())
    )
    if current is None:
        raise NoStatement()
    now = utcnow()
    current.withdrawn_at = now
    setattr(source, f"allow_{what}", True)
    if what == "processing":
        source.rights_status = "AUTHORIZED_PROCESSING"
    db.add(
        RightsDeclaration(
            source_id=source.id,
            declared_by_id=user.id,
            holder_name=current.holder_name,
            holder_is_declarant=current.holder_is_declarant,
            people_consented=current.people_consented,
            license_code=LICENSE,
            allow_processing=source.allow_processing,
            allow_publication=source.allow_publication,
            allow_training=source.allow_training,
            statement_version=STATEMENT_VERSION,
            declared_at=now,
        )
    )
    return True


def withdraw(db: Session, source: Source) -> None:
    """Take a recording back: files gone, lesson archived, nothing left for the tutor to quote."""
    source.review_status, source.processing_status = "withdrawn", "withdrawn"
    source.allow_processing = source.allow_publication = source.allow_training = False
    source.rights_status = "RESTRICTED"
    for declaration in db.scalars(
        select(RightsDeclaration).where(
            RightsDeclaration.source_id == source.id, RightsDeclaration.withdrawn_at.is_(None)
        )
    ):
        declaration.withdrawn_at = utcnow()
    for job in db.scalars(
        select(IngestionJob).where(IngestionJob.source_id == source.id, IngestionJob.status.in_(("queued", "running")))
    ):
        job.cancel_requested = True
    course = course_of(db, source)
    if course is not None:
        course.status = "archived"
        index_course(db, course)
    for bench in db.scalars(select(SimulationDefinition).where(SimulationDefinition.source_id == source.id)):
        bench.is_published = False
    forget_source(db, source.id)
    db.execute(delete(MediaAsset).where(MediaAsset.source_id == source.id))
    db.execute(delete(TranscriptSegment).where(TranscriptSegment.source_id == source.id))
    db.execute(delete(SourceTranscript).where(SourceTranscript.source_id == source.id))
    db.execute(delete(ProcessStep).where(ProcessStep.source_id == source.id))
    shutil.rmtree(source_folder(source.id), ignore_errors=True)


def delete_recording(db: Session, source: Source) -> None:
    withdraw(db, source)
    course = course_of(db, source)
    if course is not None:
        db.delete(course)
    for bench in db.scalars(select(SimulationDefinition).where(SimulationDefinition.source_id == source.id)):
        db.delete(bench)
    db.execute(delete(Skill).where(Skill.slug == f"follow-{source.id[:8]}"))
    db.flush()
    db.delete(source)


# ------------------------------------------------------------------ the view


def job_view(job: IngestionJob | None) -> dict[str, Any] | None:
    if job is None:
        return None
    return {
        "id": job.id,
        "status": job.status,
        "progress": job.progress_percent,
        "stage": job.current_stage,
        "attempts": job.attempts,
        "error_code": job.error_code,
        "error": job.error_message,
        "cancel_requested": job.cancel_requested,
        "version": job.pipeline_version,
        "created_at": aware(job.created_at),
        "finished_at": aware(job.finished_at) if job.finished_at else None,
        "stages": [
            {
                "stage": s.stage,
                "status": s.status,
                "message": s.message,
                "seconds": round((aware(s.finished_at) - aware(s.started_at)).total_seconds(), 1)
                if s.started_at and s.finished_at
                else None,
            }
            for s in job.steps
        ],
    }


def summary(db: Session, source: Source) -> dict[str, Any]:
    course = course_of(db, source)
    job = db.scalar(
        select(IngestionJob).where(IngestionJob.source_id == source.id).order_by(IngestionJob.created_at.desc())
    )
    poster = db.scalar(select(MediaAsset.id).where(MediaAsset.source_id == source.id, MediaAsset.kind == "poster"))
    return {
        "id": source.id,
        "title": source.title,
        "creator": source.creator,
        "kind": source.kind,
        "language": source.language,
        "duration_seconds": source.duration_seconds,
        "rights_status": source.rights_status,
        "review_status": source.review_status,
        "processing_status": source.processing_status,
        "created_at": aware(source.created_at),
        "is_sample": source.is_fixture,
        "poster": f"/api/v1/media/{poster}" if poster else None,
        "course": {"slug": course.slug, "status": course.status, "version": course.published_version}
        if course
        else None,
        "job": job_view(job),
    }


def studio(db: Session, source: Source, viewer: User | None = None) -> dict[str, Any]:
    transcript = db.scalar(select(SourceTranscript).where(SourceTranscript.source_id == source.id))
    steps = db.scalars(
        select(ProcessStep).where(ProcessStep.source_id == source.id).order_by(ProcessStep.order_index)
    ).all()
    course = course_of(db, source)
    playback = db.scalar(select(MediaAsset).where(MediaAsset.source_id == source.id, MediaAsset.kind == "playback"))
    declaration = db.scalar(
        select(RightsDeclaration)
        .where(RightsDeclaration.source_id == source.id)
        .order_by(RightsDeclaration.declared_at.desc())
    )
    craft = db.get(Craft, source.craft_id) if source.craft_id else None
    questions = []
    last_review = None
    if course is not None:
        last_review = db.scalar(
            select(ContentReview)
            .where(ContentReview.subject_type == "course", ContentReview.subject_id == course.id)
            .order_by(ContentReview.created_at.desc())
        )
        for q in db.scalars(
            select(Question)
            .join(Quiz, Quiz.id == Question.quiz_id)
            .where(Quiz.course_id == course.id)
            .order_by(Question.order_index)
        ):
            questions.append(
                {
                    "id": q.id,
                    "type": q.question_type,
                    "prompt": q.prompt,
                    "options": q.options,
                    "answer": q.answer,
                    "unit": q.unit,
                    "origin": q.origin,
                    "evidence_seconds": q.evidence_seconds,
                }
            )
    return summary(db, source) | {
        "description": source.description,
        "craft": {"slug": craft.slug, "name": craft.name, "is_published": craft.is_published} if craft else None,
        "playback": {"src": f"/api/v1/media/{playback.id}", "mime": playback.mime} if playback else None,
        "captions": f"/api/v1/media/captions/{source.id}.vtt" if transcript else None,
        "rights": {
            "holder_name": declaration.holder_name,
            "holder_is_declarant": declaration.holder_is_declarant,
            "people_consented": declaration.people_consented,
            "allow_processing": declaration.allow_processing,
            "allow_publication": declaration.allow_publication,
            "allow_training": declaration.allow_training,
            "license": declaration.license_code,
            "declared_at": aware(declaration.declared_at),
            "withdrawn_at": aware(declaration.withdrawn_at) if declaration.withdrawn_at else None,
            # only the person who made the statement may allow more: nobody consents in their place
            "is_yours": viewer is not None and source.created_by_id == viewer.id,
        }
        if declaration
        else None,
        "transcript": {
            "language": transcript.language,
            "origin": transcript.origin,
            "engine": transcript.engine,
            "is_verified": transcript.is_verified,
            "segments": [
                {
                    "start": s.start_seconds,
                    "end": s.end_seconds,
                    "text": s.text,
                    "heard": s.original_text,
                    "confidence": s.confidence,
                }
                for s in transcript.segments
            ],
        }
        if transcript
        else None,
        "steps": [
            {
                "id": s.id,
                "title": s.title,
                "detail": s.detail,
                "start_seconds": s.start_seconds,
                "end_seconds": s.end_seconds,
                "tools": s.tools,
                "materials": s.materials,
                "cautions": s.cautions,
                "origin": s.origin,
                "keyframe": f"/api/v1/media/{s.keyframe_id}" if s.keyframe_id else None,
            }
            for s in steps
        ],
        "questions": questions,
        "readiness": readiness(db, course) if course else [],
        # what the last reviewer decided and wrote: without it, "changes requested" says nothing to change
        "review": {"decision": last_review.decision, "notes": last_review.notes, "at": aware(last_review.created_at)}
        if last_review
        else None,
        "editable": course is None or course.status in drafts.EDITABLE,
    }


__all__ = ["NotMedia", "create_recording", "delete_recording", "studio", "summary", "withdraw"]
