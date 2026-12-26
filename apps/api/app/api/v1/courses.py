from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException
from sqlalchemy import select

from app.core.deps import CurrentUser, Db, Lang, MaybeUser
from app.core.i18n import pick, served
from app.models.entities import (
    Bookmark,
    Course,
    Enrollment,
    LessonProgress,
    MediaAsset,
    Quiz,
    Source,
    SourceTranscript,
    User,
)
from app.services import learning, library
from app.services.publishing import current_snapshot, usable

router = APIRouter(prefix="/courses", tags=["Courses"])


def published(db: Db, slug: str) -> tuple[Course, dict[str, Any]]:
    course = db.scalar(select(Course).where(Course.slug == slug, Course.status == "published"))
    snap = current_snapshot(db, course) if course else None
    if course is None or snap is None:
        raise HTTPException(404, "Course not found.")
    return course, snap


def progress_of(db: Db, user: User | None, course: Course) -> dict[str, Any] | None:
    if user is None:
        return None
    row = db.scalar(select(Enrollment).where(Enrollment.user_id == user.id, Enrollment.course_id == course.id))
    if row is None:
        return None
    done = db.scalars(
        select(LessonProgress.lesson_id).where(
            LessonProgress.user_id == user.id, LessonProgress.course_id == course.id, LessonProgress.completed.is_(True)
        )
    ).all()
    return {
        "percent": row.progress_percent,
        "completed_lessons": list(done),
        "last_lesson_id": row.last_lesson_id,
        "completed": row.completed_at is not None,
    }


def _saved(db: Db, user: User | None, kind: str, item_id: str) -> bool:
    if user is None:
        return False
    return (
        db.scalar(
            select(Bookmark.id).where(
                Bookmark.user_id == user.id, Bookmark.item_type == kind, Bookmark.item_id == item_id
            )
        )
        is not None
    )


def sample_sources(db: Db) -> set[str]:
    """The recordings sent by demonstration accounts: a course made from one says so."""
    return set(db.scalars(select(Source.id).where(Source.is_fixture.is_(True))))


@router.get("")
def list_courses(db: Db, lang: Lang, user: MaybeUser):
    samples = sample_sources(db)
    return [
        library.course_card(c, s, lang) | {"progress": progress_of(db, user, c), "is_sample": c.source_id in samples}
        for c, s in library.published_courses(db)
    ]


@router.get("/{slug}")
def course(slug: str, db: Db, lang: Lang, user: MaybeUser):
    row, snap = published(db, slug)
    return library.course_detail(db, row, snap, lang) | {
        "progress": progress_of(db, user, row),
        "bookmarked": _saved(db, user, "course", row.slug),
        "is_sample": row.source_id in sample_sources(db),
    }


@router.post("/{slug}/enroll")
def enroll(slug: str, db: Db, user: CurrentUser):
    row, _ = published(db, slug)
    learning.refresh_course_progress(db, user, row)
    db.commit()
    return progress_of(db, user, row)


def video_payload(db: Db, source: Source, lang: str) -> dict[str, Any]:
    assets = {
        a.kind: a
        for a in db.scalars(
            select(MediaAsset).where(MediaAsset.source_id == source.id, MediaAsset.kind.in_(("playback", "poster")))
        )
    }
    transcript = db.scalar(select(SourceTranscript).where(SourceTranscript.source_id == source.id))
    playback = assets.get("playback")
    return {
        "source": library.source_card(source),
        "src": f"/api/v1/media/{playback.id}" if playback else None,
        "poster": f"/api/v1/media/{assets['poster'].id}" if "poster" in assets else None,
        "captions": f"/api/v1/media/captions/{source.id}.vtt" if transcript else None,
        "youtube_id": source.external_id if source.kind == "youtube" else None,
        "duration_seconds": source.duration_seconds,
        "language": transcript.language if transcript else source.language,
        "transcript": [{"start": s.start_seconds, "end": s.end_seconds, "text": s.text} for s in transcript.segments]
        if transcript
        else [],
    }


@router.get("/{slug}/lessons/{lesson_slug}")
def lesson(slug: str, lesson_slug: str, db: Db, lang: Lang, user: MaybeUser):
    row, snap = published(db, slug)
    flat = [each for m in snap["modules"] for each in m["lessons"]]
    index = next((i for i, each in enumerate(flat) if each["slug"] == lesson_slug), None)
    if index is None:
        raise HTTPException(404, "Lesson not found.")
    item = flat[index]
    ids = {c["source_id"] for c in item["citations"]}
    sources = {s.id: s for s in db.scalars(select(Source).where(Source.id.in_(ids)))} if ids else {}
    video = db.get(Source, item["video_source_id"]) if item["video_source_id"] else None
    quiz_id = db.scalar(select(Quiz.id).where(Quiz.lesson_id == item["id"]))
    progress = None
    finished: set[str] = set()
    if user:
        finished = set(
            db.scalars(
                select(LessonProgress.lesson_id).where(
                    LessonProgress.user_id == user.id,
                    LessonProgress.course_id == row.id,
                    LessonProgress.completed.is_(True),
                )
            )
        )
        done = db.scalar(
            select(LessonProgress).where(LessonProgress.user_id == user.id, LessonProgress.lesson_id == item["id"])
        )
        progress = {
            "completed": bool(done and done.completed),
            "playback_seconds": done.playback_seconds if done else 0,
            "quiz_passed": learning.quiz_passed(db, user.id, item["id"]),
        }
    craft = library.course_detail(db, row, snap, lang)["craft"]

    def link(i: int) -> dict[str, str] | None:
        return {"slug": flat[i]["slug"], "title": pick(flat[i]["title"], lang)} if 0 <= i < len(flat) else None

    return {
        "id": item["id"],
        "slug": item["slug"],
        "title": pick(item["title"], lang),
        "summary": pick(item["summary"], lang),
        "minutes": item["minutes"],
        "position": index + 1,
        "total": len(flat),
        # a recording may exist in one language; the page then says which
        "served_language": served(snap["languages"], lang),
        "blocks": library.lesson_blocks(item["blocks"], lang),
        "chapters": [{"title": pick(c["title"], lang), "start_seconds": c["start_seconds"]} for c in item["chapters"]],
        "video": video_payload(db, video, lang) if usable(video) else None,
        "workshop": {"slug": item["workshop_slug"], "challenge": item["challenge_id"]}
        if item["workshop_slug"]
        else None,
        "quiz_id": quiz_id,
        "progress": progress,
        "bookmarked": _saved(db, user, "lesson", item["id"]),
        "citations": [
            {
                **library.source_card(sources[c["source_id"]]),
                "note": pick(c["note"], lang),
                "start_seconds": c["start_seconds"],
            }
            for c in item["citations"]
            if usable(sources.get(c["source_id"]))
        ],
        "previous": link(index - 1),
        "next": link(index + 1),
        "course": {
            "slug": row.slug,
            "id": row.id,
            "title": pick(snap["title"], lang),
            "craft": craft,
            "lessons": [
                {
                    "id": each["id"],
                    "slug": each["slug"],
                    "title": pick(each["title"], lang),
                    "minutes": each["minutes"],
                    "done": each["id"] in finished,
                }
                for each in flat
            ],
        },
    }
