"""Drafts, checks and versions.

Learners never read the working copy. Publishing freezes it into a numbered
snapshot; editing afterwards changes nothing until the next review.
"""

from __future__ import annotations

from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.entities import Course, CourseVersion, Lesson, Quiz, Source, SourceTranscript, User
from app.services.retrieval.index import index_course, index_source

# A reviewer has to answer these by hand; the machine cannot.
REVIEWER_CHECKLIST = ("accuracy", "safety", "sources", "respect")


def _lesson(lesson: Lesson) -> dict[str, Any]:
    return {
        "id": lesson.id,
        "slug": lesson.slug,
        "title": lesson.title,
        "summary": lesson.summary,
        "blocks": lesson.blocks,
        "minutes": lesson.minutes,
        "chapters": lesson.chapters,
        "video_source_id": lesson.video_source_id,
        "workshop_slug": lesson.workshop_slug,
        "challenge_id": lesson.challenge_id,
        "skill_slugs": lesson.skill_slugs,
        "citations": [
            {"source_id": c.source_id, "start_seconds": c.start_seconds, "end_seconds": c.end_seconds, "note": c.note}
            for c in lesson.citations
        ],
    }


def build_snapshot(course: Course) -> dict[str, Any]:
    return {
        "title": course.title,
        "description": course.description,
        "difficulty": course.difficulty,
        "languages": course.languages,
        "estimated_minutes": course.estimated_minutes,
        "objectives": course.objectives,
        "safety_notice": course.safety_notice,
        "workshop_slug": course.workshop_slug,
        "modules": [
            {"id": m.id, "title": m.title, "lessons": [_lesson(each) for each in m.lessons]} for m in course.modules
        ],
    }


def current_snapshot(db: Session, course: Course) -> dict[str, Any] | None:
    if not course.published_version:
        return None
    return db.scalar(
        select(CourseVersion.snapshot).where(
            CourseVersion.course_id == course.id, CourseVersion.version_number == course.published_version
        )
    )


def usable(source: Source | None) -> bool:
    """May this source be shown next to a lesson?"""
    return bool(
        source
        and source.review_status == "approved"
        and source.rights_status not in ("REVIEW_REQUIRED", "RESTRICTED")
        and (source.kind not in ("video", "audio") or source.allow_publication)
    )


def readiness(db: Session, course: Course) -> list[dict[str, Any]]:
    """What a program can verify before a person decides."""
    lessons = [each for m in course.modules for each in m.lessons]
    ids = {c.source_id for each in lessons for c in each.citations} | {
        each.video_source_id for each in lessons if each.video_source_id
    }
    sources = {s.id: s for s in db.scalars(select(Source).where(Source.id.in_(ids)))} if ids else {}
    recording = db.get(Source, course.source_id) if course.source_id else None
    quizzes = db.scalar(select(func.count()).select_from(Quiz).where(Quiz.course_id == course.id)) or 0
    blocked = [s.title for s in sources.values() if not usable(s) and s is not recording]
    checks = [
        ("has_lessons", bool(lessons) and all(each.blocks for each in lessons), ""),
        (
            "cites_sources",
            bool(lessons) and all(each.citations for each in lessons),
            ", ".join(each.slug for each in lessons if not each.citations),
        ),
        ("sources_allowed", not blocked, ", ".join(blocked)),
        ("has_safety_notice", any(course.safety_notice.values()) if course.safety_notice else False, ""),
        ("has_assessment", quizzes > 0, ""),
    ]
    if recording is not None:
        verified = db.scalar(select(SourceTranscript.is_verified).where(SourceTranscript.source_id == recording.id))
        checks += [
            (
                "rights_granted",
                recording.allow_processing
                and recording.allow_publication
                and recording.rights_status not in ("REVIEW_REQUIRED", "RESTRICTED"),
                "",
            ),
            # nobody publishes what a machine thinks it heard
            ("transcript_verified", bool(verified), ""),
        ]
    return [{"id": cid, "ok": bool(ok), "detail": detail} for cid, ok, detail in checks]


def publish(db: Session, course: Course, actor: User | None, note: str = "") -> int:
    last = db.scalar(select(func.max(CourseVersion.version_number)).where(CourseVersion.course_id == course.id)) or 0
    number = last + 1
    db.add(
        CourseVersion(
            course_id=course.id,
            version_number=number,
            snapshot=build_snapshot(course),
            change_note=note[:255],
            created_by_id=actor.id if actor else None,
        )
    )
    course.published_version, course.status = number, "published"
    db.flush()
    index_course(db, course)
    if course.source_id and (source := db.get(Source, course.source_id)):
        index_source(db, source)
    return number


def has_unpublished_changes(db: Session, course: Course) -> bool:
    live = current_snapshot(db, course)
    return live is not None and live != build_snapshot(course)
