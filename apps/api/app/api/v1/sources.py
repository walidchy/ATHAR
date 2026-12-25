from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.deps import log_audit, require_roles
from app.core.security import validate_external_url
from app.models.entities import Craft, IngestionJob, IngestionJobStep, Source, SourceTranscript, User
from app.schemas.api_schemas import GenerateCourseRequest, SourceCreateRequest, TranscriptUpdateRequest
from app.services.ingestion.pipeline import (
    can_process_source,
    enqueue_ingestion_job,
    generate_draft_course_from_source,
    run_ingestion_job_sync,
)

router = APIRouter(tags=["sources-ingestion"])


@router.get("/sources")
def list_sources(
    craft_id: Optional[str] = None,
    reviewer: User = Depends(require_roles("reviewer", "admin")),
    db: Session = Depends(get_db),
):
    q = db.query(Source)
    if craft_id:
        q = q.filter(Source.craft_id == craft_id)
    rows = q.order_by(Source.created_at.desc()).all()
    return [
        {
            "id": s.id,
            "craft_id": s.craft_id,
            "source_type": s.source_type,
            "original_url": s.original_url,
            "title": s.title,
            "creator": s.creator,
            "language": s.language,
            "license_info": s.license_info,
            "rights_status": s.rights_status,
            "allow_processing": s.allow_processing,
            "allow_training": s.allow_training,
            "allow_publication": s.allow_publication,
            "processing_status": s.processing_status,
            "is_fixture": s.is_fixture,
            "created_at": s.created_at.isoformat(),
        }
        for s in rows
    ]


@router.post("/sources", status_code=201)
def create_source(
    payload: SourceCreateRequest,
    user: User = Depends(require_roles("reviewer", "admin")),
    db: Session = Depends(get_db),
):
    if payload.original_url:
        ok, msg = validate_external_url(payload.original_url)
        if not ok:
            raise HTTPException(status_code=400, detail=f"Unsafe URL rejected: {msg}")

    source = Source(
        craft_id=payload.craft_id,
        source_type=payload.source_type,
        original_url=payload.original_url,
        external_id=payload.external_id,
        title=payload.title,
        creator=payload.creator,
        description=payload.description,
        language=payload.language,
        duration_seconds=payload.duration_seconds,
        license_info=payload.license_info,
        attribution_text=payload.attribution_text,
        rights_status=payload.rights_status,
        allow_processing=payload.allow_processing,
        allow_training=payload.allow_training,
        allow_publication=payload.allow_publication,
        created_by_id=user.id,
    )
    db.add(source)
    db.flush()

    if payload.transcript_text and payload.transcript_text.strip():
        db.add(
            SourceTranscript(
                source_id=source.id,
                language=payload.language,
                origin="authorized_upload",
                raw_text=payload.transcript_text.strip(),
            )
        )

    log_audit(db, "source.create", "source", source.id, actor=user, metadata={"rights": source.rights_status})
    db.commit()
    db.refresh(source)
    return {"id": source.id, "title": source.title, "rights_status": source.rights_status}


@router.put("/sources/{source_id}/transcript")
def upsert_transcript(
    source_id: str,
    payload: TranscriptUpdateRequest,
    user: User = Depends(require_roles("reviewer", "admin")),
    db: Session = Depends(get_db),
):
    source = db.query(Source).filter(Source.id == source_id).first()
    if not source:
        raise HTTPException(status_code=404, detail="Source not found.")
    if source.rights_status in ("EMBED_ONLY", "RESTRICTED"):
        raise HTTPException(
            status_code=403,
            detail=f"Cannot attach transcript when rights status is '{source.rights_status}'.",
        )
    tr = db.query(SourceTranscript).filter(SourceTranscript.source_id == source_id).first()
    if not tr:
        tr = SourceTranscript(source_id=source_id, language=payload.language, raw_text=payload.raw_text)
        db.add(tr)
    else:
        tr.language = payload.language
        tr.raw_text = payload.raw_text
    if payload.corrected_text is not None:
        tr.corrected_text = payload.corrected_text
    tr.is_verified = payload.is_verified
    log_audit(db, "source.transcript_update", "source", source_id, actor=user)
    db.commit()
    return {"status": "saved", "source_id": source_id}


@router.post("/ingestion/jobs", status_code=201)
def start_ingestion_job(
    source_id: str = Query(...),
    sync: bool = Query(default=False),
    user: User = Depends(require_roles("reviewer", "admin")),
    db: Session = Depends(get_db),
):
    source = db.query(Source).filter(Source.id == source_id).first()
    if not source:
        raise HTTPException(status_code=404, detail="Source not found.")
    allowed, reason = can_process_source(source)
    if not allowed:
        raise HTTPException(status_code=403, detail=reason)

    job = IngestionJob(source_id=source.id, created_by_id=user.id, status="queued")
    db.add(job)
    log_audit(db, "ingestion.start", "source", source.id, actor=user)
    db.commit()
    db.refresh(job)

    if sync:
        run_ingestion_job_sync(job.id, db=db)
        db.refresh(job)
    else:
        enqueue_ingestion_job(job.id)
    return {"job_id": job.id, "status": job.status, "progress_percent": job.progress_percent}


@router.get("/ingestion/jobs")
def list_ingestion_jobs(
    user: User = Depends(require_roles("reviewer", "admin")),
    db: Session = Depends(get_db),
):
    jobs = db.query(IngestionJob).order_by(IngestionJob.created_at.desc()).limit(50).all()
    sources = {s.id: s.title for s in db.query(Source).all()}
    result = []
    for j in jobs:
        steps = db.query(IngestionJobStep).filter(IngestionJobStep.job_id == j.id).all()
        result.append({
            "id": j.id,
            "source_id": j.source_id,
            "source_title": sources.get(j.source_id, ""),
            "status": j.status,
            "progress_percent": j.progress_percent,
            "current_stage": j.current_stage,
            "error_message": j.error_message,
            "result_summary": j.result_summary,
            "steps": [{"stage": st.stage_name, "status": st.status, "message": st.message} for st in steps],
            "created_at": j.created_at.isoformat(),
        })
    return result


@router.post("/ingestion/generate-course", status_code=201)
def generate_course(
    payload: GenerateCourseRequest,
    user: User = Depends(require_roles("reviewer", "admin")),
    db: Session = Depends(get_db),
):
    source = db.query(Source).filter(Source.id == payload.source_id).first()
    if not source:
        raise HTTPException(status_code=404, detail="Source not found.")
    craft = db.query(Craft).filter(Craft.id == payload.craft_id).first()
    if not craft:
        raise HTTPException(status_code=404, detail="Craft not found.")
    try:
        course = generate_draft_course_from_source(
            db, source, craft, title=payload.title, difficulty=payload.difficulty, language=payload.language
        )
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    log_audit(db, "course.generate_draft", "course", course.id, actor=user)
    db.commit()
    return {"course_id": course.id, "slug": course.slug, "status": course.status}


@router.get("/sources/youtube/status")
def youtube_integration_status(user: User = Depends(require_roles("reviewer", "admin"))):
    settings = get_settings()
    configured = bool(settings.youtube_api_key.strip())
    return {
        "configured": configured,
        "policy": "Official YouTube Data API v3 metadata & embedded playback only. Unauthorized downloading or caption scraping is strictly disabled.",
    }
