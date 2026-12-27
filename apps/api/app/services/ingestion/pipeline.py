"""The road from a recording to a draft lesson, one stage at a time.

Each stage stores what it produced, so a job that failed or was stopped starts
again at the stage that did not finish. Nothing is published here.
"""

from __future__ import annotations

import logging
import time
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session

from app.core.clock import utcnow
from app.core.config import get_settings
from app.core.i18n import pick, ui_language
from app.models.entities import (
    Craft,
    IngestionJob,
    IngestionJobStep,
    MediaAsset,
    ProcessStep,
    RightsDeclaration,
    Source,
    SourceTranscript,
    TranscriptSegment,
)
from app.services.ingestion import drafts
from app.services.ingestion.extract import Seg, build_steps
from app.services.library import lexicon_terms
from app.services.media import scenes, speech, transcode
from app.services.media.probe import MediaInfo, NotMedia, probe, sha256_of

log = logging.getLogger("athar.pipeline")
PIPELINE_VERSION = "1.0"
MAY_PROCESS_MEDIA = ("AUTHORIZED_PROCESSING", "AUTHORIZED_TRAINING", "PUBLIC_DOMAIN")
MAY_PROCESS_TEXT = (*MAY_PROCESS_MEDIA, "AUTHORIZED_TRANSCRIPT")


class StageError(RuntimeError):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code


class Stop(RuntimeError):
    """The person asked to cancel."""


@dataclass
class Ctx:
    db: Session
    job: IngestionJob
    source: Source
    base: float = 0.0
    weight: float = 0.0
    _last: float = 0.0

    def tick(self, fraction: float = 0.0) -> None:
        """Save progress and notice a cancel request, at most once a second."""
        now = time.monotonic()
        if now - self._last < 1.0:
            return
        self._last = now
        percent = int(self.base + self.weight * max(0.0, min(1.0, fraction)))
        self.db.execute(update(IngestionJob).where(IngestionJob.id == self.job.id).values(progress_percent=percent))
        self.db.commit()  # also ends the read snapshot, so the flag below is fresh
        if self.db.scalar(select(IngestionJob.cancel_requested).where(IngestionJob.id == self.job.id)):
            raise Stop()

    def stopped(self) -> bool:
        try:
            self.tick(0)
        except Stop:
            return True
        return False

    def folder(self) -> Path:
        path = get_settings().storage_path / "sources" / self.source.id
        path.mkdir(parents=True, exist_ok=True)
        return path

    def asset(self, kind: str) -> MediaAsset | None:
        return self.db.scalar(select(MediaAsset).where(MediaAsset.source_id == self.source.id, MediaAsset.kind == kind))

    def path_of(self, asset: MediaAsset) -> Path:
        return get_settings().storage_path / asset.path

    def data(self, stage: str) -> dict[str, Any]:
        row = self.db.scalar(
            select(IngestionJobStep).where(IngestionJobStep.job_id == self.job.id, IngestionJobStep.stage == stage)
        )
        return dict(row.data or {}) if row else {}

    def register(
        self, kind: str, file: Path, mime: str, width: int = 0, height: int = 0, at: float | None = None
    ) -> MediaAsset:
        asset = MediaAsset(
            source_id=self.source.id,
            kind=kind,
            path=file.relative_to(get_settings().storage_path).as_posix(),
            mime=mime,
            size_bytes=file.stat().st_size,
            width=width,
            height=height,
            at_seconds=at,
        )
        self.db.add(asset)
        self.db.flush()
        return asset


Result = tuple[str, dict[str, Any]] | None  # (message, data); None means "nothing to do"


def _info(ctx: Ctx) -> MediaInfo | None:
    data = ctx.data("inspect_media").get("media")
    return MediaInfo(**data) if data else None


def check_rights(ctx: Ctx) -> Result:
    s = ctx.source
    declared = ctx.db.scalar(
        select(RightsDeclaration).where(RightsDeclaration.source_id == s.id, RightsDeclaration.withdrawn_at.is_(None))
    )
    if s.review_status in ("withdrawn", "rejected"):
        raise StageError("rights_blocked", "This recording was withdrawn or refused.")
    if declared is None or not s.allow_processing or s.rights_status not in MAY_PROCESS_TEXT:
        raise StageError("rights_blocked", f"Rights state {s.rights_status} does not allow processing.")
    media = s.rights_status in MAY_PROCESS_MEDIA and ctx.asset("original") is not None
    return ("media and words" if media else "words only", {"media": media, "rights": s.rights_status})


def inspect_media(ctx: Ctx) -> Result:
    original = ctx.asset("original")
    if not ctx.data("check_rights").get("media") or original is None:
        return None
    try:
        info = probe(ctx.path_of(original))
    except NotMedia as exc:
        raise StageError("not_media", str(exc)) from exc
    limit = get_settings().max_video_minutes
    if info.duration > limit * 60:
        raise StageError(
            "too_long", f"Recordings are limited to {limit} minutes; this one lasts {info.duration / 60:.0f}."
        )
    if not original.sha256:
        original.sha256 = sha256_of(ctx.path_of(original))
    ctx.source.duration_seconds, ctx.source.content_hash = info.duration, original.sha256
    ctx.source.kind = "video" if info.has_video else "audio"
    return (
        f"{info.duration:.0f} s, {info.width}×{info.height}" if info.has_video else f"{info.duration:.0f} s of sound",
        {"media": info.as_dict()},
    )


def make_playback(ctx: Ctx) -> Result:
    info, original = _info(ctx), ctx.asset("original")
    if info is None or original is None:
        return None
    for kind in ("playback", "poster"):
        ctx.db.execute(delete(MediaAsset).where(MediaAsset.source_id == ctx.source.id, MediaAsset.kind == kind))
    target = ctx.folder() / ("playback.mp4" if info.has_video else "playback.m4a")
    work = transcode.make_playback if info.has_video else transcode.make_audio_playback
    try:
        work(ctx.path_of(original), target, info, progress=ctx.tick, cancelled=None)
    except transcode.TranscodeError as exc:
        raise StageError("transcode_failed", str(exc)) from exc
    if not info.has_video:
        ctx.register("playback", target, "audio/mp4")
        return ("sound only", {})
    out = probe(target)
    ctx.register("playback", target, "video/mp4", out.width, out.height)
    stills = scenes.grab_stills(target, [(min(2.0, out.duration * 0.1), out.duration)], ctx.folder() / "poster")
    if stills:
        at, file, w, h = stills[0]
        ctx.register("poster", file, "image/jpeg", w, h, at)
    return (f"{out.width}×{out.height}", {"bytes": target.stat().st_size})


def find_scenes(ctx: Ctx) -> Result:
    info, playback = _info(ctx), ctx.asset("playback")
    if info is None or not info.has_video or playback is None:
        return None
    cuts = scenes.find_cuts(ctx.path_of(playback), info.duration, progress=ctx.tick, cancelled=ctx.stopped)
    return (f"{len(cuts) + 1} shots", {"cuts": cuts})


def transcribe(ctx: Ctx) -> Result:
    existing = ctx.db.scalar(select(SourceTranscript).where(SourceTranscript.source_id == ctx.source.id))
    if existing is not None and existing.segments:
        return (f"{len(existing.segments)} lines, {existing.origin}", {"origin": existing.origin})
    media = ctx.asset("playback") or (ctx.asset("original") if ctx.data("check_rights").get("media") else None)
    if media is None:
        raise StageError("no_words", "There is no recording to listen to and no transcript was typed.")
    info = _info(ctx)
    if info is not None and not info.has_audio:
        # a timelapse or a screen capture: there is no sound to hand to the model, installed or not
        raise StageError("no_speech", "This film has no sound. You can type what is shown instead.")
    if not speech.is_ready():
        raise StageError(
            "speech_model_missing",
            "Speech recognition is not installed on this server. Type the words in the studio, then press retry.",
        )
    craft = ctx.db.get(Craft, ctx.source.craft_id) if ctx.source.craft_id else None
    lang = ui_language(ctx.source.language)
    terms = lexicon_terms()
    hint = ", ".join(
        pick(terms[t]["names"], lang)
        for t in [*(craft.tools if craft else []), *(craft.materials if craft else [])]
        if t in terms
    )
    declared = ctx.source.language if ctx.source.language in ("en", "fr", "ar") else None
    try:
        language, engine, segments = speech.transcribe(
            ctx.path_of(media), declared, hint, progress=ctx.tick, cancelled=ctx.stopped
        )
    except speech.SpeechUnavailable as exc:
        raise StageError("speech_failed", f"{exc} You can type the words in the studio, then press retry.") from exc
    if ctx.stopped():
        raise Stop()
    if not segments:
        raise StageError("no_speech", "No speech was found in this recording. You can type what is shown instead.")
    if existing is None:
        existing = SourceTranscript(source_id=ctx.source.id)
        ctx.db.add(existing)
    existing.language, existing.origin, existing.engine, existing.is_verified = language, "speech", engine, False
    ctx.db.flush()
    ctx.db.add_all(
        TranscriptSegment(
            transcript_id=existing.id,
            source_id=ctx.source.id,
            segment_index=i,
            start_seconds=s["start"],
            end_seconds=s["end"],
            text=s["text"],
            original_text=s["text"],
            confidence=s["confidence"],
        )
        for i, s in enumerate(segments)
    )
    if not declared:
        ctx.source.language = language
    low = sum(1 for s in segments if s["confidence"] < 0.5)
    return (
        f"{len(segments)} lines heard in {language}",
        {"origin": "speech", "language": language, "unsure_lines": low},
    )


def find_steps(ctx: Ctx) -> Result:
    db, source = ctx.db, ctx.source
    if db.scalar(select(ProcessStep.id).where(ProcessStep.source_id == source.id, ProcessStep.origin == "human")):
        return ("kept the steps a person corrected", {"kept": True})
    transcript = db.scalar(select(SourceTranscript).where(SourceTranscript.source_id == source.id))
    segments = [Seg(s.start_seconds, s.end_seconds, s.text) for s in transcript.segments] if transcript else []
    found = build_steps(
        segments, ctx.data("find_scenes").get("cuts", []), transcript.language if transcript else source.language
    )
    db.execute(delete(ProcessStep).where(ProcessStep.source_id == source.id))
    db.execute(delete(MediaAsset).where(MediaAsset.source_id == source.id, MediaAsset.kind == "keyframe"))
    rows = [
        ProcessStep(
            source_id=source.id,
            order_index=i,
            title=s.title,
            detail=s.text,
            start_seconds=s.start,
            end_seconds=s.end,
            tools=s.tools,
            materials=s.materials,
            cautions=s.cautions,
            origin="draft",
        )
        for i, s in enumerate(found)
    ]
    db.add_all(rows)
    db.flush()
    attach_stills(db, source, rows)
    return (f"{len(rows)} steps", {"steps": len(rows), "tools": sorted({t for s in found for t in s.tools})})


def attach_stills(db: Session, source: Source, rows: list[ProcessStep]) -> None:
    """One still picture per step, named after the step so a rebuild never shows an old picture."""
    root = get_settings().storage_path
    playback = db.scalar(select(MediaAsset).where(MediaAsset.source_id == source.id, MediaAsset.kind == "playback"))
    if not rows or playback is None or playback.mime != "video/mp4":
        return
    folder = root / "sources" / source.id / "stills"
    stills = scenes.grab_stills(root / playback.path, [(r.start_seconds, r.end_seconds) for r in rows], folder)
    by_file = {file.name: (at, file, w, h) for at, file, w, h in stills}
    for index, row in enumerate(rows):
        hit = by_file.get(f"still-{index:03d}.jpg")
        if hit:
            at, file, w, h = hit
            named = file.with_name(f"{row.id}.jpg")
            file.replace(named)
            asset = MediaAsset(
                source_id=source.id,
                kind="keyframe",
                path=named.relative_to(root).as_posix(),
                mime="image/jpeg",
                size_bytes=named.stat().st_size,
                width=w,
                height=h,
                at_seconds=at,
            )
            db.add(asset)
            db.flush()
            row.keyframe_id = asset.id


def draft_lesson(ctx: Ctx) -> Result:
    if not ctx.source.craft_id:
        raise StageError("no_craft", "Choose the craft this recording belongs to.")
    try:
        course = drafts.draft_course(ctx.db, ctx.source)
    except ValueError as exc:
        return (str(exc), {"kept": True})
    ctx.source.processing_status = "drafted"
    lesson = course.modules[0].lessons[0]
    return (
        "draft ready for you to check",
        {"course": course.slug, "blocks": len(lesson.blocks), "workshop": lesson.workshop_slug},
    )


STAGES: list[tuple[str, int, Callable[[Ctx], Result]]] = [
    ("check_rights", 2, check_rights),
    ("inspect_media", 3, inspect_media),
    ("make_playback", 35, make_playback),
    ("find_scenes", 10, find_scenes),
    ("transcribe", 40, transcribe),
    ("find_steps", 6, find_steps),
    ("draft_lesson", 4, draft_lesson),
]
STAGE_NAMES = [name for name, _, _ in STAGES]


def enqueue(db: Session, source: Source, user_id: str | None, key: str | None = None) -> IngestionJob:
    """One job per recording and pipeline version; asking twice returns the same job."""
    key = key or f"{source.id}:{PIPELINE_VERSION}"
    job = db.scalar(
        select(IngestionJob).where(IngestionJob.idempotency_key == key).order_by(IngestionJob.created_at.desc())
    )
    if job is not None:
        if job.status in ("failed", "cancelled", "completed"):
            restart(db, job, from_stage=None if job.status != "completed" else "find_steps")
        return job
    job = IngestionJob(
        source_id=source.id, idempotency_key=key, pipeline_version=PIPELINE_VERSION, created_by_id=user_id
    )
    db.add(job)
    db.flush()
    db.add_all(IngestionJobStep(job_id=job.id, stage=name, order_index=i) for i, name in enumerate(STAGE_NAMES))
    source.processing_status = "queued"
    db.flush()
    return job


def restart(db: Session, job: IngestionJob, from_stage: str | None = None) -> None:
    """Queue again. Finished stages are kept unless ``from_stage`` says to redo from there."""
    redo = STAGE_NAMES[STAGE_NAMES.index(from_stage) :] if from_stage else []
    for step in job.steps:
        if step.stage in redo or step.status in ("failed", "running"):
            step.status, step.message, step.started_at, step.finished_at = "pending", "", None, None
    job.status, job.cancel_requested, job.error_code, job.error_message, job.finished_at = "queued", False, "", "", None


def run_job(db: Session, job_id: str) -> None:
    """Run a job that the caller has already marked as running."""
    job = db.get(IngestionJob, job_id)
    source = db.get(Source, job.source_id) if job else None
    if job is None or source is None:
        return
    job.started_at, job.attempts = utcnow(), (job.attempts or 0) + 1
    source.processing_status = "processing"
    db.commit()
    total = sum(w for _, w, _ in STAGES)
    done = 0.0
    steps = {s.stage: s for s in job.steps}
    try:
        for name, weight, work in STAGES:
            step = steps[name]
            ctx = Ctx(db, job, source, base=100 * done / total, weight=100 * weight / total)
            done += weight
            if step.status in ("completed", "skipped"):
                continue
            if db.scalar(select(IngestionJob.cancel_requested).where(IngestionJob.id == job.id)):
                raise Stop()
            step.status, step.started_at, step.message = "running", utcnow(), ""
            job.current_stage = name
            db.commit()
            try:
                result = work(ctx)
            except BaseException:
                db.rollback()  # a stage either leaves all of its work or none of it
                raise
            step.status, step.finished_at = ("completed" if result else "skipped"), utcnow()
            if result:
                step.message, step.data = result[0], result[1]
            job.progress_percent = int(100 * done / total)
            db.commit()
        job.status, job.current_stage, job.progress_percent, job.finished_at = "completed", "done", 100, utcnow()
        job.result = {
            "course": steps["draft_lesson"].data.get("course"),
            "workshop": steps["draft_lesson"].data.get("workshop"),
        }
    except Stop:
        _close(db, job, source, "cancelled", "", "")
    except StageError as exc:
        _close(db, job, source, "failed", exc.code, str(exc))
    except Exception as exc:  # anything unexpected is recorded on the job, not lost in a log
        log.exception("job %s failed in %s", job.id, job.current_stage)
        _close(db, job, source, "failed", "internal", f"{type(exc).__name__} during {job.current_stage}")
    db.commit()


def _close(db: Session, job: IngestionJob, source: Source, status: str, code: str, message: str) -> None:
    db.rollback()
    job = db.get(IngestionJob, job.id)
    source = db.get(Source, source.id)
    job.status, job.error_code, job.error_message, job.finished_at = status, code, message[:2000], utcnow()
    for step in job.steps:
        if step.status == "running":
            step.status, step.message, step.finished_at = (
                ("failed" if status == "failed" else "pending"),
                message[:2000],
                utcnow(),
            )
    if source is not None:
        source.processing_status = status
