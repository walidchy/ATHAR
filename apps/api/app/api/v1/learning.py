from __future__ import annotations

from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, Field, StringConstraints
from sqlalchemy import func, select

from app.api.v1.courses import progress_of, published, sample_sources
from app.core.clock import aware
from app.core.database import find_or_add
from app.core.deps import CurrentUser, Db, Lang, MaybeUser
from app.core.i18n import pick
from app.core.security import clean_text
from app.models.entities import (
    Achievement,
    Bookmark,
    Course,
    Craft,
    Enrollment,
    LearnerNote,
    LearningPath,
    Lesson,
    LessonProgress,
    SimulationDefinition,
    SimulationSession,
    WorkshopProject,
)
from app.services import learning, library
from app.services.publishing import current_snapshot

router = APIRouter(tags=["Learning"])


class ProgressIn(BaseModel):
    completed: bool | None = None
    playback_seconds: float | None = Field(default=None, ge=0, le=36_000)


class NoteIn(BaseModel):
    lesson_id: str
    content: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=4000)]
    at_seconds: float | None = Field(default=None, ge=0, le=36_000)


class NoteEdit(BaseModel):
    content: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=4000)]


class BookmarkIn(BaseModel):
    item_type: Literal["craft", "course", "lesson", "workshop"]
    item_id: Annotated[str, StringConstraints(min_length=1, max_length=120)]


def _live_lesson(db: Db, lesson_id: str) -> tuple[Lesson, Course]:
    lesson = db.get(Lesson, lesson_id)
    course = db.get(Course, lesson.course_id) if lesson else None
    snap = current_snapshot(db, course) if course and course.status == "published" else None
    if lesson is None or course is None or snap is None or lesson_id not in learning.lesson_ids(snap):
        raise HTTPException(404, "Lesson not found.")
    return lesson, course


@router.post("/lessons/{lesson_id}/progress")
def save_progress(lesson_id: str, body: ProgressIn, user: CurrentUser, db: Db):
    lesson, course = _live_lesson(db, lesson_id)
    row = learning.progress_row(db, user, course, lesson.id)
    if body.playback_seconds is not None:
        row.playback_seconds = body.playback_seconds
    if body.completed:
        # a lesson with a quiz is finished by passing it, not by a click
        if learning.quiz_passed(db, user.id, lesson.id) is False:
            raise HTTPException(status.HTTP_409_CONFLICT, "Pass the short quiz to finish this lesson.")
        row.completed = True
    enrollment = learning.refresh_course_progress(db, user, course, lesson.id)
    earned = learning.award(db, user)
    db.commit()
    return {"completed": row.completed, "course_percent": enrollment.progress_percent, "earned": earned}


@router.get("/dashboard")
def dashboard(user: CurrentUser, db: Db, lang: Lang):
    courses = []
    samples = sample_sources(db)
    for e in db.scalars(
        select(Enrollment).where(Enrollment.user_id == user.id).order_by(Enrollment.last_accessed_at.desc())
    ):
        course = db.get(Course, e.course_id)
        snap = current_snapshot(db, course) if course and course.status == "published" else None
        if snap:
            flat = [each for m in snap["modules"] for each in m["lessons"]]
            last = next((each for each in flat if each["id"] == e.last_lesson_id), flat[0] if flat else None)
            # the same card as the catalogue, so a page finds the next lesson the same way in both places
            courses.append(
                library.course_card(course, snap, lang)
                | {
                    "progress": progress_of(db, user, course),
                    "is_sample": course.source_id in samples,
                    "percent": e.progress_percent,
                    "resume": f"/learn/{course.slug}/{last['slug']}" if last else None,
                    "last_accessed_at": aware(e.last_accessed_at),
                    "completed": e.completed_at is not None,
                }
            )
    skills = learning.skill_report(db, user, lang)
    names = {
        (bench, work): title
        for bench, card in learning.benches(db, lang).items()
        for work, title in card["exercises"].items()
    }

    # What the learner has proved, oldest first: one tile per lesson finished and per challenge passed.
    tiles = [
        {"kind": "lesson", "ref": slug, "label": pick(title, lang), "at": aware(at), "score": 100.0}
        for slug, title, at in db.execute(
            select(Lesson.slug, Lesson.title, LessonProgress.updated_at)
            .join(Lesson, Lesson.id == LessonProgress.lesson_id)
            .where(LessonProgress.user_id == user.id, LessonProgress.completed.is_(True))
        )
    ] + [
        {"kind": "challenge", "ref": f"{slug}/{ch}", "label": names.get((slug, ch), ch), "at": aware(at), "score": best}
        for slug, ch, at, best in db.execute(
            select(
                SimulationDefinition.slug,
                SimulationSession.challenge_id,
                SimulationSession.updated_at,
                SimulationSession.best_score,
            )
            .join(SimulationDefinition, SimulationDefinition.id == SimulationSession.simulation_id)
            .where(SimulationSession.user_id == user.id, SimulationSession.passed.is_(True))
        )
    ]
    tiles.sort(key=lambda t: t["at"])
    achievements = {
        a.code: aware(a.earned_at) for a in db.scalars(select(Achievement).where(Achievement.user_id == user.id))
    }
    return {
        "courses": courses,
        "skills": skills,
        "tiles": tiles,
        # the whole wall: every lesson and exercise open today, proved or not yet
        "wall": learning.wall(db, user, lang),
        "recommendations": learning.recommend(db, user, lang),
        "achievements": [{"code": c, "earned_at": achievements.get(c)} for c in learning.ACHIEVEMENTS],
        "projects": db.scalar(
            select(func.count()).select_from(WorkshopProject).where(WorkshopProject.user_id == user.id)
        )
        or 0,
        "notes": db.scalar(select(func.count()).select_from(LearnerNote).where(LearnerNote.user_id == user.id)) or 0,
    }


@router.get("/paths")
def paths(db: Db, lang: Lang, user: MaybeUser):
    """Each path is a walk through real lessons and real exercises. A learner sees which steps they have already taken."""
    lessons = {
        (c.slug, each["slug"]): each
        for c, s in library.published_courses(db)
        for m in s["modules"]
        for each in m["lessons"]
    }
    benches = {(ex["workshop"], ex["challenge"]): ex for ex in learning.exercises(db, lang)}
    crafts = {c.id: c for c in db.scalars(select(Craft))}
    finished: set[str] = set()
    passed: set[tuple[str, str]] = set()
    if user:
        finished = set(
            db.scalars(
                select(LessonProgress.lesson_id).where(
                    LessonProgress.user_id == user.id, LessonProgress.completed.is_(True)
                )
            )
        )
        passed = set(learning.passed_exercises(db, user))
    out = []
    for p in db.scalars(select(LearningPath).order_by(LearningPath.order_index)):
        items = []
        for it in p.items:
            if it["type"] == "lesson":
                lesson = lessons.get((it["course"], it["ref"]))
                items.append(
                    {
                        "type": "lesson",
                        "title": pick(lesson["title"], lang) if lesson else it["ref"],
                        "minutes": lesson["minutes"] if lesson else 0,
                        "href": f"/learn/{it['course']}/{it['ref']}",
                        "done": bool(lesson and lesson["id"] in finished),
                    }
                )
            else:
                bench = benches.get((it["course"], it["ref"]))
                items.append(
                    {
                        "type": "challenge",
                        "title": bench["title"] if bench else it["ref"],
                        "minutes": bench["minutes"] if bench else 0,
                        "workshop": it["course"],
                        "challenge": it["ref"],
                        "href": f"/workshops/{it['course']}?challenge={it['ref']}",
                        "done": (it["course"], it["ref"]) in passed,
                    }
                )
        out.append(
            {
                "slug": p.slug,
                "title": pick(p.title, lang),
                "description": pick(p.description, lang),
                "difficulty": p.difficulty,
                "craft_slug": crafts[p.craft_id].slug,
                "craft_family": crafts[p.craft_id].family,
                "items": items,
            }
        )
    return out


@router.get("/skills")
def skills(user: CurrentUser, db: Db, lang: Lang):
    return learning.skill_report(db, user, lang)


# --------------------------------------------------------------------- notes


def _note(n: LearnerNote, title: str = "", href: str = "") -> dict:
    return {
        "id": n.id,
        "lesson_id": n.lesson_id,
        "content": n.content,
        "at_seconds": n.at_seconds,
        "updated_at": aware(n.updated_at),
        "lesson_title": title,
        "href": href,
    }


@router.get("/notes")
def list_notes(user: CurrentUser, db: Db, lang: Lang, lesson_id: str | None = None):
    query = (
        select(LearnerNote, Lesson, Course)
        .join(Lesson, Lesson.id == LearnerNote.lesson_id)
        .join(Course, Course.id == Lesson.course_id)
        .where(LearnerNote.user_id == user.id)
        .order_by(LearnerNote.at_seconds.is_(None), LearnerNote.at_seconds, LearnerNote.created_at)
    )
    if lesson_id:
        query = query.where(LearnerNote.lesson_id == lesson_id)
    return [
        _note(note, pick(lesson.title, lang), f"/learn/{course.slug}/{lesson.slug}")
        for note, lesson, course in db.execute(query)
    ]


@router.post("/notes", status_code=status.HTTP_201_CREATED)
def add_note(body: NoteIn, user: CurrentUser, db: Db):
    lesson, _ = _live_lesson(db, body.lesson_id)
    if (db.scalar(select(func.count()).select_from(LearnerNote).where(LearnerNote.user_id == user.id)) or 0) >= 2000:
        raise HTTPException(409, "Too many notes.")
    note = LearnerNote(
        user_id=user.id, lesson_id=lesson.id, content=clean_text(body.content, 4000), at_seconds=body.at_seconds
    )
    db.add(note)
    db.commit()
    return _note(note)


def _own_note(db: Db, user: CurrentUser, note_id: str) -> LearnerNote:
    note = db.get(LearnerNote, note_id)
    if note is None or note.user_id != user.id:
        raise HTTPException(404, "Note not found.")
    return note


@router.patch("/notes/{note_id}")
def edit_note(note_id: str, body: NoteEdit, user: CurrentUser, db: Db):
    note = _own_note(db, user, note_id)
    note.content = clean_text(body.content, 4000)
    db.commit()
    return _note(note)


@router.delete("/notes/{note_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_note(note_id: str, user: CurrentUser, db: Db):
    db.delete(_own_note(db, user, note_id))
    db.commit()


# ----------------------------------------------------------------- bookmarks


@router.get("/bookmarks")
def bookmarks(user: CurrentUser, db: Db, lang: Lang):
    out = []
    for b in db.scalars(select(Bookmark).where(Bookmark.user_id == user.id).order_by(Bookmark.created_at.desc())):
        title = href = None
        if b.item_type == "craft" and (
            c := db.scalar(select(Craft).where(Craft.slug == b.item_id, Craft.is_published.is_(True)))
        ):
            title, href = pick(c.name, lang), f"/crafts/{c.slug}"
        elif b.item_type == "course" and (
            c := db.scalar(select(Course).where(Course.slug == b.item_id, Course.status == "published"))
        ):
            title, href = pick(c.title, lang), f"/courses/{c.slug}"
        elif b.item_type == "lesson" and (lesson := db.get(Lesson, b.item_id)):
            title, href = pick(lesson.title, lang), f"/learn/{db.get(Course, lesson.course_id).slug}/{lesson.slug}"
        elif b.item_type == "workshop" and (
            s := db.scalar(select(SimulationDefinition).where(SimulationDefinition.slug == b.item_id))
        ):
            title, href = pick(s.title, lang), f"/workshops/{s.slug}"
        if title:
            out.append({"id": b.id, "item_type": b.item_type, "item_id": b.item_id, "title": title, "href": href})
    return out


@router.post("/bookmarks")
def toggle_bookmark(body: BookmarkIn, user: CurrentUser, db: Db):
    """One call to add, the same call to remove."""
    key = {"user_id": user.id, "item_type": body.item_type, "item_id": body.item_id}
    row = db.scalar(select(Bookmark).filter_by(**key))
    if row:
        db.delete(row)
    else:
        if (db.scalar(select(func.count()).select_from(Bookmark).where(Bookmark.user_id == user.id)) or 0) >= 500:
            raise HTTPException(409, "Too many bookmarks.")
        find_or_add(db, Bookmark, key)
    db.commit()
    return {"saved": row is None}


@router.get("/enrollments/{slug}")
def my_progress(slug: str, user: CurrentUser, db: Db):
    course, _ = published(db, slug)
    row = db.scalar(select(Enrollment).where(Enrollment.user_id == user.id, Enrollment.course_id == course.id))
    return {"enrolled": row is not None, "percent": row.progress_percent if row else 0}
