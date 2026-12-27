from __future__ import annotations

import platform
import shutil
from datetime import timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query, Request, status
from fastapi.responses import FileResponse
from pydantic import BaseModel, StringConstraints
from sqlalchemy import func, select, text

from app.core.clock import aware, utcnow
from app.core.config import get_settings
from app.core.deps import Admin, Db, Lang, audit, limit
from app.core.i18n import pick
from app.core.security import clean_text, validate_external_url
from app.models.entities import (
    RIGHTS,
    AIUsageRecord,
    AuditLog,
    Course,
    Craft,
    CraftNomination,
    Enrollment,
    IngestionJob,
    LessonProgress,
    OutboxMessage,
    PlatformSetting,
    QuizAttempt,
    Role,
    SimulationDefinition,
    SimulationSession,
    Source,
    TutorMessage,
    User,
    UserSession,
)
from app.services import contributions, films, library, tutor, youtube
from app.services.ai.llm import spent_today
from app.services.evaluation.runner import run_evaluation
from app.services.graph import rebuild_graph
from app.services.ingestion import pipeline
from app.services.ingestion.worker import worker
from app.services.media import speech
from app.services.publishing import usable
from app.services.retrieval.index import forget_source, index_course, index_status, reindex_all

router = APIRouter(prefix="/admin", tags=["Administration"])


class RolesIn(BaseModel):
    roles: list[Literal["learner", "artisan", "reviewer", "admin"]] | None = None
    is_active: bool | None = None


def link_review(rights_status: str) -> str:
    """Nobody else reviews a link: the status an administrator gives it is the decision."""
    return {"REVIEW_REQUIRED": "pending", "RESTRICTED": "rejected"}.get(rights_status, "approved")


class ReferenceIn(BaseModel):
    craft_slug: str
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=200)]
    creator: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=160)]
    url: str
    language: Literal["", "en", "fr", "ar", "zgh"] = "fr"
    subtitles: Literal["", "en", "fr", "ar"] = ""
    # what the film or the page shows, in the language the administrator is working in
    about: Annotated[str, StringConstraints(strip_whitespace=True, max_length=240)] = ""
    license: Annotated[str, StringConstraints(strip_whitespace=True, max_length=160)] = ""
    rights_status: Literal[RIGHTS] = "EMBED_ONLY"  # type: ignore[valid-type]


class RightsIn(BaseModel):
    rights_status: Literal[RIGHTS]  # type: ignore[valid-type]
    review_status: Literal["pending", "approved", "rejected"] | None = None


class PublishIn(BaseModel):
    is_published: bool


def _count(db: Db, model, *where) -> int:
    return db.scalar(select(func.count()).select_from(model).where(*where)) or 0


@router.get("/overview")
def overview(db: Db, _: Admin):
    """Every figure is counted at the moment of the request."""
    week = utcnow() - timedelta(days=7)
    levels = library.craft_levels(db)
    asked = _count(
        db,
        TutorMessage,
        TutorMessage.role == "assistant",
        TutorMessage.mode.in_(("explain", "example", "guide", "source")),
    )
    not_found = _count(db, TutorMessage, TutorMessage.role == "assistant", TutorMessage.grounding == "not_found")
    return {
        "people": {
            "accounts": _count(db, User),
            "active_this_week": db.scalar(
                select(func.count(func.distinct(UserSession.user_id))).where(UserSession.created_at >= week)
            )
            or 0,
            "new_this_week": _count(db, User, User.created_at >= week),
        },
        "atlas": {
            "crafts": len(levels),
            "by_level": {name: sum(1 for v in levels.values() if v == i) for i, name in enumerate(library.LEVELS)},
            "nominations_waiting": _count(db, CraftNomination, CraftNomination.status == "pending"),
        },
        "content": {
            "courses_published": _count(db, Course, Course.status == "published"),
            "courses_waiting": _count(db, Course, Course.status == "review_required"),
            "recordings": _count(db, Source, Source.kind.in_(("video", "audio"))),
            "recordings_published": _count(
                db, Source, Source.kind.in_(("video", "audio")), Source.review_status == "approved"
            ),
            "workshops": _count(db, SimulationDefinition, SimulationDefinition.is_published.is_(True)),
        },
        "learning": {
            "enrollments": _count(db, Enrollment),
            "lessons_completed": _count(db, LessonProgress, LessonProgress.completed.is_(True)),
            "quiz_attempts": _count(db, QuizAttempt),
            "quiz_passed": _count(db, QuizAttempt, QuizAttempt.passed.is_(True)),
            "challenges_tried": _count(db, SimulationSession, SimulationSession.attempts > 0),
            "challenges_passed": _count(db, SimulationSession, SimulationSession.passed.is_(True)),
        },
        "tutor": {
            "questions": asked,
            "not_in_sources": not_found,
            "closest_passage_only": _count(
                db, TutorMessage, TutorMessage.role == "assistant", TutorMessage.grounding == "related"
            ),
            "marked_helpful": _count(db, TutorMessage, TutorMessage.helpful.is_(True)),
            "marked_unhelpful": _count(db, TutorMessage, TutorMessage.helpful.is_(False)),
        },
        "jobs": dict(db.execute(select(IngestionJob.status, func.count()).group_by(IngestionJob.status)).all()),
    }


@router.get("/users")
def users(db: Db, _: Admin, q: str = "", limit: int = 100):
    query = select(User).order_by(User.created_at.desc()).limit(min(max(limit, 1), 300))
    if q.strip():
        like = f"%{q.strip().lower()}%"
        query = query.where(func.lower(User.email).like(like) | func.lower(User.full_name).like(like))
    return [
        {
            "id": u.id,
            "email": u.email,
            "full_name": u.full_name,
            "roles": sorted(r.name for r in u.roles),
            "is_active": u.is_active,
            "email_verified": u.email_verified,
            "is_demo": u.is_demo,
            "created_at": aware(u.created_at),
        }
        for u in db.scalars(query)
    ]


@router.patch("/users/{user_id}")
def edit_user(user_id: str, body: RolesIn, db: Db, admin: Admin, request: Request):
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(404, "Account not found.")
    if user.id == admin.id and (body.is_active is False or (body.roles is not None and "admin" not in body.roles)):
        raise HTTPException(409, "You cannot remove your own administrator access.")
    if body.roles is not None:
        user.roles = list(db.scalars(select(Role).where(Role.name.in_(set(body.roles) | {"learner"}))))
    if body.is_active is not None:
        user.is_active = body.is_active
        if not body.is_active:
            for session in db.scalars(
                select(UserSession).where(UserSession.user_id == user.id, UserSession.revoked_at.is_(None))
            ):
                session.revoked_at = utcnow()
    audit(db, "user.updated", "user", user.id, admin, request, roles=body.roles, is_active=body.is_active)
    db.commit()
    return {"id": user.id, "roles": sorted(r.name for r in user.roles), "is_active": user.is_active}


# what an entry can be about, and the column that names it
SUBJECTS = {
    "user": (User.id, User.email),
    "source": (Source.id, Source.title),
    "course": (Course.id, Course.title),
    "craft": (Craft.id, Craft.name),
    "workshop": (SimulationDefinition.id, SimulationDefinition.title),
    "nomination": (CraftNomination.id, CraftNomination.name),
    "job": (IngestionJob.id, Source.title),
}


def _subjects(db: Db, entries: list[AuditLog], lang: str) -> dict[tuple[str, str], str]:
    """The name each entry's subject has today. What was deleted since has none: the log keeps only its id."""
    wanted: dict[str, set[str]] = {}
    for entry in entries:
        if entry.entity_id and entry.entity_type in SUBJECTS:
            wanted.setdefault(entry.entity_type, set()).add(entry.entity_id)
    names = {}
    for kind, ids in wanted.items():
        key, name = SUBJECTS[kind]
        query = select(key, name).where(key.in_(ids))
        if kind == "job":
            query = query.join(Source, Source.id == IngestionJob.source_id)
        for found, value in db.execute(query):
            names[kind, found] = pick(value, lang)
    return names


@router.get("/audit")
def audit_log(db: Db, _: Admin, lang: Lang, limit: int = 100, action: str = ""):
    query = (
        select(AuditLog, User.email)
        .outerjoin(User, User.id == AuditLog.actor_id)
        .order_by(AuditLog.created_at.desc())
        .limit(min(max(limit, 1), 500))
    )
    if action.strip():
        query = query.where(AuditLog.action.like(f"{action.strip()}%"))
    rows = db.execute(query).all()
    subjects = _subjects(db, [entry for entry, _ in rows], lang)
    return [
        {
            "id": a.id,
            "action": a.action,
            "entity_type": a.entity_type,
            "entity_id": a.entity_id,
            "subject": subjects.get((a.entity_type, a.entity_id)),
            "actor": email,
            "details": a.details,
            "at": aware(a.created_at),
        }
        for a, email in rows
    ]


@router.get("/ai-usage")
def ai_usage(db: Db, _: Admin):
    since = utcnow() - timedelta(days=30)
    rows = db.execute(
        select(
            AIUsageRecord.provider,
            AIUsageRecord.model,
            AIUsageRecord.operation,
            func.count(),
            func.sum(AIUsageRecord.input_tokens),
            func.sum(AIUsageRecord.output_tokens),
            func.sum(AIUsageRecord.cost_usd),
            func.avg(AIUsageRecord.duration_ms),
            func.sum(func.cast(AIUsageRecord.success, AIUsageRecord.input_tokens.type)),
        )
        .where(AIUsageRecord.created_at >= since)
        .group_by(AIUsageRecord.provider, AIUsageRecord.model, AIUsageRecord.operation)
    ).all()
    s = get_settings()
    return {
        "window_days": 30,
        "budget_usd_per_day": s.ai_daily_budget_usd,
        "spent_last_24h_usd": round(spent_today(db), 4),
        "engines": tutor.engine_info() | {"speech": speech.engine_name() if speech.is_ready() else None},
        "rows": [
            {
                "provider": p,
                "model": m,
                "operation": op,
                "calls": n,
                "input_tokens": int(i or 0),
                "output_tokens": int(o or 0),
                "cost_usd": round(float(c or 0), 4),
                "avg_ms": int(ms or 0),
                "failed": n - int(ok or 0),
            }
            for p, m, op, n, i, o, c, ms, ok in rows
        ],
    }


# -------------------------------------------------------------------- sources


@router.get("/sources")
def sources(db: Db, _: Admin, lang: Lang, kind: str = ""):
    query = select(Source).order_by(Source.created_at.desc()).limit(300)
    if kind:
        query = query.where(Source.kind == kind)
    crafts = {c.id: c.slug for c in db.scalars(select(Craft))}
    return [
        library.source_card(s)
        | {
            "craft": crafts.get(s.craft_id),
            "about": pick(s.about, lang),
            "available": s.available,
            "checked_at": aware(s.checked_at) if s.checked_at else None,
            "review_status": s.review_status,
            "processing_status": s.processing_status,
            "allow_processing": s.allow_processing,
            "allow_publication": s.allow_publication,
            "allow_training": s.allow_training,
            "created_at": aware(s.created_at),
        }
        for s in db.scalars(query)
    ]


@router.get("/films/search")
def find_films(
    q: Annotated[str, Query(min_length=2, max_length=160)], db: Db, admin: Admin, lang: Lang, request: Request
):
    """Films on YouTube that may be embedded, with the crafts each one is already beside."""
    # a project has a hundred searches a day: one person cannot spend them all in an hour
    limit(request, "film-search", 30, 3600, admin.id)
    try:
        found = youtube.search(q, lang)
    except youtube.YouTubeError as error:
        raise HTTPException(503, {"code": f"youtube_{error.reason}", "message": "YouTube gave no answer."}) from error
    beside: dict[str, list[str]] = {}
    for video_id, name in db.execute(
        select(Source.external_id, Craft.name)
        .join(Craft, Craft.id == Source.craft_id)
        .where(Source.kind == "youtube", Source.external_id.in_([v.id for v in found]))
    ):
        beside.setdefault(video_id, []).append(pick(name, lang))
    return [
        {
            "id": v.id,
            "url": youtube.address(v.id),
            "title": v.title,
            "channel": v.channel,
            "seconds": v.seconds,
            "spoken": v.spoken,
            "published": v.published,
            "open_licence": v.open_licence,
            "beside": beside.get(v.id, []),
        }
        for v in found
    ]


@router.get("/films/still/{video_id}")
def still(video_id: str, _: Admin):
    """The picture of a film that is not registered yet, so that it can be told from its neighbours."""
    path = films.picture(video_id, "small") if youtube.VIDEO_ID.fullmatch(video_id) else None
    if path is None:
        raise HTTPException(404, "Not found.")
    return FileResponse(path, media_type="image/jpeg", headers={"Cache-Control": "private, max-age=86400"})


@router.post("/sources", status_code=status.HTTP_201_CREATED)
def add_reference(body: ReferenceIn, db: Db, admin: Admin, lang: Lang, request: Request):
    """Register a link or a YouTube video to show beside a craft. It is embedded or linked, never copied."""
    ok, reason = validate_external_url(body.url)
    if not ok:
        raise HTTPException(422, {"code": "address", "message": reason})
    craft = db.scalar(select(Craft).where(Craft.slug == body.craft_slug))
    if craft is None:
        raise HTTPException(404, "Craft not found.")
    video_id = youtube.id_in(body.url)
    if (
        body.rights_status in ("AUTHORIZED_PROCESSING", "AUTHORIZED_TRAINING", "AUTHORIZED_TRANSCRIPT", "PUBLIC_DOMAIN")
        and video_id
    ):
        raise HTTPException(
            422,
            {
                "code": "shown_only",
                "message": "A YouTube link can only be embedded. "
                "To process a recording, its owner uploads the file with their agreement.",
            },
        )
    if video_id and db.scalar(
        select(Source.id).where(Source.kind == "youtube", Source.craft_id == craft.id, Source.external_id == video_id)
    ):
        raise HTTPException(409, {"code": "already_there", "message": "This film is already beside this craft."})
    source = Source(
        craft_id=craft.id,
        kind="youtube" if video_id else "document",
        title=clean_text(body.title, 200),
        creator=clean_text(body.creator, 160),
        original_url=youtube.address(video_id) if video_id else body.url.strip(),
        external_id=video_id or "",
        language=body.language,
        subtitles=body.subtitles if video_id else "",
        about={lang: clean_text(body.about, 240)} if body.about else {},
        # after the films chosen in the content files, in the order they were added
        display_order=1000,
        license_info=body.license,
        rights_status=body.rights_status,
        review_status=link_review(body.rights_status),
        created_by_id=admin.id,
        attribution_text=f"{body.creator}, “{body.title}”",
    )
    verified = None
    if video_id:
        try:
            video = youtube.videos([video_id]).get(video_id)
        except youtube.YouTubeError:
            pass  # no key, or no answer: what the administrator typed stands until the next check
        else:
            if video is None:
                raise HTTPException(
                    422, {"code": "not_found", "message": "YouTube has no public video at this address."}
                )
            if not video.embeddable:
                raise HTTPException(
                    422,
                    {"code": "not_embeddable", "message": "The owner of this video does not allow it to be embedded."},
                )
            films.write(source, video, utcnow())
            source.creator, verified = video.channel[:160], True
    db.add(source)
    db.flush()
    audit(db, "source.registered", "source", source.id, admin, request, rights=source.rights_status, kind=source.kind)
    db.commit()
    return library.source_card(source) | {"embeddable_verified": verified}


FROM_FILES = "This source comes from the content files; change it there."


@router.patch("/sources/{source_id}")
def set_rights(source_id: str, body: RightsIn, db: Db, admin: Admin, request: Request):
    source = db.get(Source, source_id)
    if source is None:
        raise HTTPException(404, "Source not found.")
    if source.external_id.startswith("ref:"):
        # the content files write these again at every start: a status set here would not last
        raise HTTPException(409, FROM_FILES)
    if source.kind == "youtube" and body.rights_status not in ("EMBED_ONLY", "REVIEW_REQUIRED", "RESTRICTED"):
        raise HTTPException(422, "A YouTube link can only be embedded.")
    before = source.rights_status
    source.rights_status = body.rights_status
    if body.review_status:
        source.review_status = body.review_status
    elif source.kind in ("youtube", "document"):
        source.review_status = link_review(body.rights_status)
    if body.rights_status in ("RESTRICTED", "REVIEW_REQUIRED", "EMBED_ONLY"):
        # tightening rights takes effect at once: no processing, nothing left to quote
        source.allow_processing = source.allow_training = False
        forget_source(db, source.id)
        for job in db.scalars(
            select(IngestionJob).where(
                IngestionJob.source_id == source.id, IngestionJob.status.in_(("queued", "running"))
            )
        ):
            job.cancel_requested = True
    if body.rights_status == "RESTRICTED":
        source.allow_publication = False
        course = contributions.course_of(db, source)
        if course is not None and course.status == "published":
            course.status = "archived"
            index_course(db, course)
        # the bench was cut from the same recording: its steps and stills go with the lesson
        for bench in db.scalars(select(SimulationDefinition).where(SimulationDefinition.source_id == source.id)):
            bench.is_published = False
    audit(db, "source.rights_changed", "source", source.id, admin, request, before=before, after=body.rights_status)
    db.commit()
    return {"id": source.id, "rights_status": source.rights_status, "review_status": source.review_status}


@router.delete("/sources/{source_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_source(source_id: str, db: Db, admin: Admin, request: Request):
    source = db.get(Source, source_id)
    if source is None:
        raise HTTPException(404, "Source not found.")
    if source.external_id.startswith("ref:"):
        raise HTTPException(409, FROM_FILES)
    audit(db, "source.deleted", "source", source.id, admin, request, title=source.title)
    if source.kind in ("video", "audio", "transcript"):
        contributions.delete_recording(db, source)
    else:
        db.delete(source)
    db.commit()


# ----------------------------------------------------------------------- jobs


@router.get("/jobs")
def jobs(db: Db, _: Admin):
    rows = db.execute(
        select(IngestionJob, Source.title)
        .join(Source, Source.id == IngestionJob.source_id)
        .order_by(IngestionJob.created_at.desc())
        .limit(100)
    )
    return [contributions.job_view(job) | {"source_id": job.source_id, "source_title": title} for job, title in rows]


@router.post("/jobs/{job_id}/{action}")
def job_action(job_id: str, action: Literal["cancel", "retry"], db: Db, admin: Admin, request: Request):
    job = db.get(IngestionJob, job_id)
    if job is None:
        raise HTTPException(404, "Job not found.")
    if action == "cancel":
        job.cancel_requested = True
        if job.status == "queued":
            job.status = "cancelled"
    elif job.status in ("queued", "running"):
        raise HTTPException(409, "This job is already in progress.")
    else:
        pipeline.restart(db, job)
    audit(db, f"job.{action}", "job", job.id, admin, request)
    db.commit()
    worker.poke()
    return contributions.job_view(job)


# ------------------------------------------------------------------ knowledge


@router.get("/knowledge")
def knowledge(db: Db, _: Admin):
    last = db.get(PlatformSetting, "evaluation")
    return {"index": index_status(db), "evaluation": last.value if last else None, "unanswered": tutor.unanswered(db)}


@router.post("/knowledge/reindex")
def reindex(db: Db, admin: Admin, request: Request):
    count = reindex_all(db)
    for craft in db.scalars(select(Craft)):
        rebuild_graph(db, craft)
    audit(db, "knowledge.reindexed", "index", None, admin, request, chunks=count)
    db.commit()
    worker.poke()
    return index_status(db)


@router.post("/knowledge/evaluate")
def evaluate(db: Db, admin: Admin, request: Request):
    report = run_evaluation(db)
    overall = report["overall"]
    audit(
        db,
        "knowledge.evaluated",
        "index",
        None,
        admin,
        request,
        questions=overall["answerable"] + overall["unanswerable"],
        **overall["retrieval"],
    )
    db.commit()
    return report


# -------------------------------------------------------- catalogue switches


@router.get("/courses")
def all_courses(db: Db, lang: Lang, _: Admin):
    crafts = {c.id: c for c in db.scalars(select(Craft))}
    return [
        {
            "id": c.id,
            "slug": c.slug,
            "title": pick(c.title, lang),
            "status": c.status,
            "origin": c.origin,
            "version": c.published_version,
            "craft": pick(crafts[c.craft_id].name, lang),
            "languages": c.languages,
            "updated_at": aware(c.updated_at),
            "learners": _count(db, Enrollment, Enrollment.course_id == c.id),
        }
        for c in db.scalars(select(Course).order_by(Course.display_order, Course.created_at))
    ]


@router.get("/crafts")
def all_crafts(db: Db, lang: Lang, _: Admin):
    levels = library.craft_levels(db)
    return [
        library.craft_card(c, levels[c.id], lang) | {"is_published": c.is_published}
        for c in db.scalars(select(Craft).order_by(Craft.display_order, Craft.slug))
    ]


@router.patch("/crafts/{slug}")
def publish_craft(slug: str, body: PublishIn, db: Db, admin: Admin, request: Request):
    craft = db.scalar(select(Craft).where(Craft.slug == slug))
    if craft is None:
        raise HTTPException(404, "Craft not found.")
    craft.is_published = body.is_published
    from app.services.retrieval.index import index_craft

    index_craft(db, craft)
    audit(db, "craft.visibility", "craft", craft.id, admin, request, is_published=body.is_published)
    db.commit()
    return {"slug": craft.slug, "is_published": craft.is_published}


@router.get("/workshops")
def all_workshops(db: Db, lang: Lang, _: Admin):
    return [
        library.workshop_card(s, lang)
        | {
            "is_published": s.is_published,
            "from_recording": s.source_id is not None,
            "sessions": _count(db, SimulationSession, SimulationSession.simulation_id == s.id),
            "passed": _count(
                db, SimulationSession, SimulationSession.simulation_id == s.id, SimulationSession.passed.is_(True)
            ),
        }
        for s in db.scalars(select(SimulationDefinition).order_by(SimulationDefinition.display_order))
    ]


@router.patch("/workshops/{slug}")
def publish_workshop(slug: str, body: PublishIn, db: Db, admin: Admin, request: Request):
    sim = db.scalar(select(SimulationDefinition).where(SimulationDefinition.slug == slug))
    if sim is None:
        raise HTTPException(404, "Workshop not found.")
    if body.is_published and sim.source_id and not usable(db.get(Source, sim.source_id)):
        raise HTTPException(409, "Its recording is not approved, or may no longer be shown.")
    sim.is_published = body.is_published
    audit(db, "workshop.visibility", "workshop", sim.id, admin, request, is_published=body.is_published)
    db.commit()
    return {"slug": sim.slug, "is_published": sim.is_published}


# --------------------------------------------------------------------- system


@router.get("/system")
def system(db: Db, _: Admin):
    s = get_settings()
    usage = shutil.disk_usage(s.storage_path)
    stored = (
        sum(f.stat().st_size for f in (s.storage_path / "sources").rglob("*") if f.is_file())
        if (s.storage_path / "sources").is_dir()
        else 0
    )
    revision = db.scalar(text("SELECT version_num FROM alembic_version"))
    return {
        "environment": s.app_env,
        "python": platform.python_version(),
        "database": db.get_bind().dialect.name,
        "schema_revision": revision,
        "worker": {"enabled": s.worker_enabled, "alive": worker.alive(), "concurrency": s.worker_concurrency},
        "storage": {"recordings_bytes": stored, "disk_free_bytes": usage.free},
        "engines": tutor.engine_info() | {"speech": speech.engine_name() if speech.is_ready() else None},
        "mail": "smtp" if s.smtp_host else "outbox only",
        "settings": {
            "max_upload_mb": s.max_upload_size_mb,
            "max_video_minutes": s.max_video_minutes,
            "ai_daily_budget_usd": s.ai_daily_budget_usd,
            "tutor_questions_per_hour": s.ai_requests_per_user_per_hour,
            "session_hours": s.session_ttl_hours,
            "cookie_secure": s.cookie_secure,
            "demo_accounts": s.seed_demo_accounts,
            "youtube_api": youtube.configured(),
        },
        "films": {
            "shown": sum(len(shelf) for shelf in films.by_craft(db).values()),
            "unavailable": _count(db, Source, Source.kind == "youtube", Source.available.is_(False)),
            "last_checked": aware(checked) if (checked := db.scalar(select(func.max(Source.checked_at)))) else None,
        },
    }


@router.get("/outbox")
def outbox(db: Db, _: Admin):
    """Mail that was queued. Bodies (they hold sign-in links) are shown on a development install only."""
    show = not get_settings().is_production
    rows = db.scalars(select(OutboxMessage).order_by(OutboxMessage.created_at.desc()).limit(50))
    return [
        {
            "id": m.id,
            "to": m.to_address,
            "subject": m.subject,
            "status": m.status,
            "error": m.error,
            "created_at": aware(m.created_at),
            "body": m.body if show else None,
        }
        for m in rows
    ]
