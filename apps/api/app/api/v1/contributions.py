from __future__ import annotations

from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Request, status
from pydantic import BaseModel, Field, StringConstraints, model_validator
from sqlalchemy import func, select

from app.core.config import get_settings
from app.core.deps import CurrentUser, Db, audit, limit
from app.core.security import clean_text
from app.models.entities import CRAFT_FAMILIES, Craft, IngestionJob, Question, Quiz, Role, Source, Upload, User
from app.services import contributions as service
from app.services.ingestion import drafts, pipeline
from app.services.ingestion.extract import Seg, parse_transcript
from app.services.ingestion.worker import worker
from app.services.library import lexicon_terms
from app.services.media import speech

router = APIRouter(tags=["Contributions"])
CHUNK = 4 * 1024 * 1024
Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=200)]


class UploadIn(BaseModel):
    filename: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)]
    size_bytes: int = Field(gt=0)


class NewCraft(BaseModel):
    name: Text
    place: Annotated[str, StringConstraints(strip_whitespace=True, max_length=160)] = ""
    family: Literal[CRAFT_FAMILIES]  # type: ignore[valid-type]


class ContributionIn(BaseModel):
    craft_slug: str | None = None
    new_craft: NewCraft | None = None
    title: Text
    creator: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=160)]
    description: Annotated[str, StringConstraints(strip_whitespace=True, max_length=1200)] = ""
    language: Literal["en", "fr", "ar"] = "fr"
    upload_id: str | None = None
    transcript_text: Annotated[str, StringConstraints(max_length=60_000)] = ""
    holder_is_declarant: bool = True
    holder_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=160)]
    people_consented: bool
    allow_processing: bool
    allow_publication: bool = False
    allow_training: bool = False

    @model_validator(mode="after")
    def _complete(self) -> ContributionIn:
        if bool(self.craft_slug) == bool(self.new_craft):
            raise ValueError("Choose a craft from the atlas, or name a new one.")
        if not self.upload_id and len(self.transcript_text.strip()) < 40:
            raise ValueError("Send a recording, or type what is shown.")
        if not self.people_consented:
            raise ValueError("Everyone who can be seen or heard must have agreed.")
        if self.allow_training and not self.allow_processing:
            raise ValueError("Training use requires processing to be allowed.")
        return self


class SegmentIn(BaseModel):
    start: float = Field(ge=0, le=36_000)
    end: float = Field(ge=0, le=36_000)
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]


class AllowIn(BaseModel):
    what: Literal["processing", "publication"]


class TranscriptIn(BaseModel):
    segments: list[SegmentIn] | None = Field(default=None, max_length=service.MAX_SEGMENTS)
    text: Annotated[str, StringConstraints(max_length=60_000)] | None = None
    verified: bool = False


class StepIn(BaseModel):
    title: Text
    detail: Annotated[str, StringConstraints(max_length=4000)] = ""
    start_seconds: float = Field(ge=0, le=36_000)
    end_seconds: float = Field(ge=0, le=36_000)
    tools: list[str] | None = Field(default=None, max_length=12)
    materials: list[str] | None = Field(default=None, max_length=12)
    cautions: list[Annotated[str, StringConstraints(max_length=400)]] = Field(default_factory=list, max_length=6)


class StepsIn(BaseModel):
    steps: list[StepIn] = Field(min_length=1, max_length=service.MAX_STEPS)


class ProcessIn(BaseModel):
    from_stage: Literal["make_playback", "transcribe", "find_steps"] | None = None


def _own(db: Db, user: User, source_id: str, write: bool = True) -> Source:
    source = db.get(Source, source_id)
    allowed = source is not None and (
        source.created_by_id == user.id or user.has_role("admin") or (not write and user.has_role("reviewer"))
    )
    if not allowed or source.kind not in ("video", "audio", "transcript"):
        raise HTTPException(404, "Recording not found.")
    return source


def _editable(db: Db, source: Source) -> None:
    course = service.course_of(db, source)
    if source.review_status == "withdrawn":
        raise HTTPException(409, "This recording was withdrawn.")
    if course is not None and course.status not in drafts.EDITABLE:
        raise HTTPException(
            409, "This lesson is with a reviewer or published. Ask for it to be sent back to change it."
        )


# -------------------------------------------------------------------- uploads


@router.post("/uploads", status_code=status.HTTP_201_CREATED)
def open_upload(body: UploadIn, user: CurrentUser, db: Db, request: Request):
    limit(request, "upload-open", 12, 3600, subject=user.id)
    service.drop_stale_uploads(db)
    cap = get_settings().max_upload_size_mb * 1024 * 1024
    if body.size_bytes > cap:
        raise HTTPException(
            status.HTTP_413_CONTENT_TOO_LARGE, f"Recordings are limited to {get_settings().max_upload_size_mb} MB."
        )
    if (
        db.scalar(select(func.count()).select_from(Upload).where(Upload.user_id == user.id, Upload.status == "open"))
        or 0
    ) >= 3:
        raise HTTPException(409, "Finish or cancel the uploads already in progress.")
    upload = Upload(user_id=user.id, filename=clean_text(body.filename, 255), size_bytes=body.size_bytes)
    db.add(upload)
    db.commit()
    return {
        "id": upload.id,
        "received_bytes": 0,
        "size_bytes": upload.size_bytes,
        "chunk_bytes": CHUNK,
        "status": upload.status,
    }


def _upload(db: Db, user: User, upload_id: str) -> Upload:
    upload = db.get(Upload, upload_id)
    if upload is None or upload.user_id != user.id:
        raise HTTPException(404, "Upload not found.")
    return upload


@router.get("/uploads/{upload_id}")
def upload_state(upload_id: str, user: CurrentUser, db: Db):
    u = _upload(db, user, upload_id)
    return {
        "id": u.id,
        "received_bytes": u.received_bytes,
        "size_bytes": u.size_bytes,
        "chunk_bytes": CHUNK,
        "status": u.status,
    }


@router.put("/uploads/{upload_id}")
async def send_chunk(upload_id: str, offset: int, request: Request, user: CurrentUser, db: Db):
    """Append one piece. If the connection drops, ask for the state and continue from there."""
    upload = _upload(db, user, upload_id)
    if upload.status != "open":
        raise HTTPException(409, "This upload is already finished.")
    if offset != upload.received_bytes:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            detail={"message": "Continue from the received size.", "received_bytes": upload.received_bytes},
        )
    path = service.upload_file(upload.id)
    written = 0
    with path.open("r+b" if path.exists() else "wb") as handle:
        handle.truncate(offset)  # a half-written piece from a broken request is dropped
        handle.seek(offset)
        async for piece in request.stream():
            written += len(piece)
            if written > CHUNK + 1024 or offset + written > upload.size_bytes:
                handle.truncate(offset)
                raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, "This piece is larger than announced.")
            handle.write(piece)
    upload.received_bytes = offset + written
    if upload.received_bytes == upload.size_bytes:
        upload.status = "complete"
    db.commit()
    return {
        "id": upload.id,
        "received_bytes": upload.received_bytes,
        "size_bytes": upload.size_bytes,
        "status": upload.status,
    }


@router.delete("/uploads/{upload_id}", status_code=status.HTTP_204_NO_CONTENT)
def cancel_upload(upload_id: str, user: CurrentUser, db: Db):
    service.drop_upload(db, _upload(db, user, upload_id))
    db.commit()


@router.delete("/uploads", status_code=status.HTTP_204_NO_CONTENT)
def cancel_uploads(user: CurrentUser, db: Db):
    """Drop every upload of mine that became no recording: the way out when all three places are taken."""
    for upload in db.scalars(select(Upload).where(Upload.user_id == user.id, Upload.status != "consumed")):
        service.drop_upload(db, upload)
    db.commit()


# -------------------------------------------------------------- contributions


@router.get("/contributions/form")
def form(db: Db):
    """What the form needs: the statement to agree to, the limits, and the words the lexicon knows.

    `speech` tells whether this server can write down what is said: without it the form asks for the words.
    """
    return {
        "statement_version": service.STATEMENT_VERSION,
        "license": service.LICENSE,
        "max_mb": get_settings().max_upload_size_mb,
        "max_minutes": get_settings().max_video_minutes,
        "speech": speech.is_ready(),
        "families": list(CRAFT_FAMILIES),
        "terms": [{"id": t["id"], "kind": t["kind"], "names": t["names"]} for t in lexicon_terms().values()],
    }


@router.get("/contributions")
def mine(user: CurrentUser, db: Db):
    rows = db.scalars(
        select(Source)
        .where(Source.created_by_id == user.id, Source.kind.in_(("video", "audio", "transcript")))
        .order_by(Source.created_at.desc())
    )
    return [service.summary(db, s) for s in rows]


@router.post("/contributions", status_code=status.HTTP_201_CREATED)
def create(body: ContributionIn, user: CurrentUser, db: Db, request: Request):
    limit(request, "contribute", 10, 3600, subject=user.id)
    upload = None
    if body.upload_id:
        upload = _upload(db, user, body.upload_id)
        if upload.status != "complete":
            raise HTTPException(409, "The recording has not finished uploading.")
    if body.craft_slug:
        craft = db.scalar(select(Craft).where(Craft.slug == body.craft_slug))
        if craft is None:
            raise HTTPException(404, "Craft not found.")
    else:
        craft = service.new_craft(
            db,
            user,
            clean_text(body.new_craft.name, 160),
            clean_text(body.new_craft.place, 160),
            body.language,
            body.new_craft.family,
        )
    try:
        source = service.create_recording(db, user, craft, body.model_dump(), upload)
    except service.NotMedia as exc:
        db.rollback()
        # the bytes are no recording: nothing is kept of them, not even the upload
        service.drop_upload(db, upload)
        db.commit()
        raise HTTPException(422, str(exc)) from exc
    job = pipeline.enqueue(db, source, user.id) if source.allow_processing else None
    # Whoever sends a recording is a contributor from then on: the role is what shows them the way back to it.
    if not user.has_role("artisan"):
        user.roles.append(db.scalars(select(Role).where(Role.name == "artisan")).one())
    audit(db, "contribution.created", "source", source.id, user, request, rights=source.rights_status, kind=source.kind)
    db.commit()
    if job:
        worker.poke()
    return service.studio(db, source, user)


@router.get("/contributions/{source_id}")
def detail(source_id: str, user: CurrentUser, db: Db):
    return service.studio(db, _own(db, user, source_id, write=False), user)


@router.put("/contributions/{source_id}/transcript")
def edit_transcript(source_id: str, body: TranscriptIn, user: CurrentUser, db: Db, request: Request):
    source = _own(db, user, source_id)
    _editable(db, source)
    if body.segments is not None:
        segments = [
            Seg(s.start, max(s.end, s.start + 0.2), clean_text(s.text, 2000))
            for s in sorted(body.segments, key=lambda s: s.start)
        ]
        engine = None
    elif body.text and body.text.strip():
        segments, estimated = parse_transcript(clean_text(body.text, 60_000), source.duration_seconds)
        engine = "estimated times" if estimated else ""
    else:
        raise HTTPException(422, "Send the corrected lines.")
    if not segments:
        raise HTTPException(422, "The transcript is empty.")
    service.save_transcript(db, source, segments, verified=body.verified, engine=engine, verifier=user)
    audit(
        db,
        "contribution.transcript_saved",
        "source",
        source.id,
        user,
        request,
        verified=body.verified,
        lines=len(segments),
    )
    db.commit()
    return service.studio(db, source, user)


@router.put("/contributions/{source_id}/steps")
def edit_steps(source_id: str, body: StepsIn, user: CurrentUser, db: Db, request: Request):
    source = _own(db, user, source_id)
    _editable(db, source)
    known = lexicon_terms()
    steps = [s.model_dump() for s in body.steps]
    for s in steps:
        for key in ("tools", "materials"):
            if s[key] is not None and any(t not in known for t in s[key]):
                raise HTTPException(422, "A tool or material is not in the lexicon.")
    service.save_steps(db, source, steps)
    drafts.draft_course(db, source)
    audit(db, "contribution.steps_saved", "source", source.id, user, request, steps=len(steps))
    db.commit()
    return service.studio(db, source, user)


@router.post("/contributions/{source_id}/process")
def process(source_id: str, body: ProcessIn, user: CurrentUser, db: Db, request: Request):
    """Start again: after an error, or to rebuild the steps from a corrected transcript."""
    limit(request, "process", 20, 3600, subject=user.id)
    source = _own(db, user, source_id)
    _editable(db, source)
    if not source.allow_processing:
        raise HTTPException(409, "Processing was not allowed for this recording.")
    job = db.scalar(
        select(IngestionJob).where(IngestionJob.source_id == source.id).order_by(IngestionJob.created_at.desc())
    )
    if job is None:
        job = pipeline.enqueue(db, source, user.id)
    elif job.status in ("queued", "running"):
        raise HTTPException(409, "This recording is already being worked on.")
    else:
        if body.from_stage == "find_steps":
            from sqlalchemy import update

            from app.models.entities import ProcessStep

            # the person asked for fresh steps, so their earlier arrangement no longer blocks it
            db.execute(update(ProcessStep).where(ProcessStep.source_id == source.id).values(origin="draft"))
        pipeline.restart(db, job, body.from_stage)
    db.commit()
    worker.poke()
    return service.studio(db, source, user)


@router.post("/contributions/{source_id}/cancel")
def cancel(source_id: str, user: CurrentUser, db: Db):
    source = _own(db, user, source_id)
    for job in db.scalars(
        select(IngestionJob).where(IngestionJob.source_id == source.id, IngestionJob.status.in_(("queued", "running")))
    ):
        job.cancel_requested = True
        if job.status == "queued":
            job.status = "cancelled"
    db.commit()
    return service.studio(db, source, user)


@router.delete("/contributions/{source_id}/questions/{question_id}")
def drop_question(source_id: str, question_id: str, user: CurrentUser, db: Db):
    source = _own(db, user, source_id)
    _editable(db, source)
    course = service.course_of(db, source)
    question = db.get(Question, question_id)
    quiz = db.get(Quiz, question.quiz_id) if question else None
    if course is None or quiz is None or quiz.course_id != course.id:
        raise HTTPException(404, "Question not found.")
    db.delete(question)
    db.commit()
    return service.studio(db, source, user)


@router.post("/contributions/{source_id}/submit")
def submit(source_id: str, user: CurrentUser, db: Db, request: Request):
    source = _own(db, user, source_id)
    problems = service.submit(db, source)
    if problems:
        db.rollback()
        raise HTTPException(
            status.HTTP_409_CONFLICT, detail={"message": "Not ready to be reviewed yet.", "problems": problems}
        )
    audit(db, "contribution.submitted", "source", source.id, user, request)
    db.commit()
    return service.studio(db, source, user)


@router.post("/contributions/{source_id}/allow")
def allow(source_id: str, body: AllowIn, user: CurrentUser, db: Db, request: Request):
    """The holder allows now what they held back when sending: preparing a lesson, or publishing it."""
    source = _own(db, user, source_id)
    if source.created_by_id != user.id:
        # an administrator may open a recording, never consent in its holder's place
        raise HTTPException(403, "Only the person who made the statement of rights can allow more.")
    if source.review_status == "withdrawn":
        raise HTTPException(409, "This recording was withdrawn.")
    try:
        changed = service.allow(db, source, user, body.what)
    except service.NoStatement as exc:
        raise HTTPException(409, "No statement of rights is in force for this recording.") from exc
    if changed:
        job = pipeline.enqueue(db, source, user.id) if body.what == "processing" else None
        audit(db, "contribution.rights_widened", "source", source.id, user, request, allowed=body.what)
        db.commit()
        if job:
            worker.poke()
    return service.studio(db, source, user)


@router.post("/contributions/{source_id}/withdraw")
def withdraw(source_id: str, user: CurrentUser, db: Db, request: Request):
    source = _own(db, user, source_id)
    service.withdraw(db, source)
    audit(db, "contribution.withdrawn", "source", source.id, user, request)
    db.commit()
    return service.summary(db, source)


@router.delete("/contributions/{source_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove(source_id: str, user: CurrentUser, db: Db, request: Request):
    source = _own(db, user, source_id)
    audit(db, "contribution.deleted", "source", source.id, user, request, title=source.title)
    service.delete_recording(db, source)
    db.commit()
