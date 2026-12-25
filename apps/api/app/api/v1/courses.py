from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user_optional, log_audit, require_roles
from app.models.entities import (
    ContentReview,
    Course,
    CourseModule,
    CourseVersion,
    Craft,
    Enrollment,
    Lesson,
    LessonProgress,
    LessonSource,
    Quiz,
    Source,
    TranscriptSegment,
    User,
)
from app.schemas.api_schemas import CourseUpdateRequest, ReviewDecisionRequest

router = APIRouter(tags=["courses"])


def _serialize_course_card(c: Course, craft: Optional[Craft]) -> dict:
    return {
        "id": c.id,
        "slug": c.slug,
        "craft_id": c.craft_id,
        "craft_slug": craft.slug if craft else None,
        "craft_name": craft.name_en if craft else "",
        "accent_color": craft.accent_color if craft else "#27594D",
        "title": c.title,
        "title_ar": c.title_ar,
        "description": c.description,
        "difficulty": c.difficulty,
        "language": c.language,
        "estimated_minutes": c.estimated_minutes,
        "workshop_slug": c.workshop_slug,
        "status": c.status,
        "version": c.version,
        "is_fixture": c.is_fixture,
    }


@router.get("/courses")
def list_courses(
    craft_slug: Optional[str] = None,
    difficulty: Optional[str] = None,
    status: str = "published",
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(get_current_user_optional),
):
    q = db.query(Course)
    is_privileged = user and any(r.name in ("admin", "reviewer") for r in user.roles)
    if status != "all" or not is_privileged:
        effective_status = status if is_privileged else "published"
        q = q.filter(Course.status == effective_status)
    if craft_slug:
        craft = db.query(Craft).filter(Craft.slug == craft_slug).first()
        if craft:
            q = q.filter(Course.craft_id == craft.id)
        else:
            return []
    if difficulty:
        q = q.filter(Course.difficulty == difficulty)
    courses = q.order_by(Course.created_at.desc()).all()
    crafts_map = {c.id: c for c in db.query(Craft).all()}
    return [_serialize_course_card(c, crafts_map.get(c.craft_id)) for c in courses]


@router.get("/courses/{slug_or_id}")
def get_course_detail(
    slug_or_id: str,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(get_current_user_optional),
):
    course = (
        db.query(Course)
        .filter((Course.slug == slug_or_id) | (Course.id == slug_or_id))
        .first()
    )
    if not course:
        raise HTTPException(status_code=404, detail="Course not found.")
    is_privileged = user and any(r.name in ("admin", "reviewer") for r in user.roles)
    if course.status != "published" and not is_privileged:
        raise HTTPException(status_code=404, detail="Course not published.")

    craft = db.query(Craft).filter(Craft.id == course.craft_id).first()
    modules = db.query(CourseModule).filter(CourseModule.course_id == course.id).order_by(CourseModule.order_index).all()
    quizzes = db.query(Quiz).filter(Quiz.course_id == course.id).all()

    enrolled = False
    progress_percent = 0.0
    completed_lesson_ids: set[str] = set()
    if user:
        enr = db.query(Enrollment).filter(Enrollment.user_id == user.id, Enrollment.course_id == course.id).first()
        if enr:
            enrolled = True
            progress_percent = enr.progress_percent
        lp_rows = db.query(LessonProgress).filter(LessonProgress.user_id == user.id, LessonProgress.course_id == course.id).all()
        completed_lesson_ids = {p.lesson_id for p in lp_rows if p.completed}

    module_data = []
    for mod in modules:
        lessons = db.query(Lesson).filter(Lesson.module_id == mod.id).order_by(Lesson.order_index).all()
        module_data.append({
            "id": mod.id,
            "title": mod.title,
            "description": mod.description,
            "lessons": [
                {
                    "id": l.id,
                    "title": l.title,
                    "summary": l.summary,
                    "duration_seconds": l.duration_seconds,
                    "completed": l.id in completed_lesson_ids,
                    "workshop_challenge_id": l.workshop_challenge_id,
                }
                for l in lessons
            ],
        })

    return {
        **_serialize_course_card(course, craft),
        "learning_objectives": course.learning_objectives or [],
        "prerequisites": course.prerequisites or [],
        "glossary": course.glossary or [],
        "tools": course.tools or [],
        "materials": course.materials or [],
        "safety_notice": course.safety_notice,
        "enrolled": enrolled,
        "progress_percent": progress_percent,
        "modules": module_data,
        "quizzes": [
            {"id": q.id, "title": q.title, "description": q.description, "passing_score": q.passing_score}
            for q in quizzes
        ],
    }


@router.get("/lessons/{lesson_id}")
def get_lesson_detail(
    lesson_id: str,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(get_current_user_optional),
):
    lesson = db.query(Lesson).filter(Lesson.id == lesson_id).first()
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found.")
    course = db.query(Course).filter(Course.id == lesson.course_id).first()
    is_privileged = user and any(r.name in ("admin", "reviewer") for r in user.roles)
    if course and course.status != "published" and not is_privileged:
        raise HTTPException(status_code=404, detail="Lesson not accessible.")

    ls_links = db.query(LessonSource).filter(LessonSource.lesson_id == lesson.id).all()
    sources_info = []
    transcript_segments = []
    for link in ls_links:
        src = db.query(Source).filter(Source.id == link.source_id).first()
        if src:
            sources_info.append({
                "source_id": src.id,
                "title": src.title,
                "creator": src.creator,
                "original_url": src.original_url,
                "rights_status": src.rights_status,
                "license_info": src.license_info,
                "attribution_text": src.attribution_text,
                "start_seconds": link.start_seconds,
                "end_seconds": link.end_seconds,
                "excerpt": link.excerpt,
                "is_fixture": src.is_fixture,
            })
            segs = (
                db.query(TranscriptSegment)
                .filter(TranscriptSegment.source_id == src.id)
                .order_by(TranscriptSegment.segment_index)
                .all()
            )
            for s in segs:
                transcript_segments.append({
                    "id": s.id,
                    "source_id": s.source_id,
                    "start_seconds": s.start_seconds,
                    "end_seconds": s.end_seconds,
                    "chapter_title": s.chapter_title,
                    "text": s.text,
                })

    progress = None
    if user:
        p = db.query(LessonProgress).filter(LessonProgress.user_id == user.id, LessonProgress.lesson_id == lesson.id).first()
        if p:
            progress = {"completed": p.completed, "playback_seconds": p.playback_seconds}

    return {
        "id": lesson.id,
        "course_id": lesson.course_id,
        "module_id": lesson.module_id,
        "title": lesson.title,
        "summary": lesson.summary,
        "content_markdown": lesson.content_markdown,
        "duration_seconds": lesson.duration_seconds,
        "video_embed_url": lesson.video_embed_url,
        "objectives": lesson.objectives or [],
        "key_concepts": lesson.key_concepts or [],
        "tools": lesson.tools or [],
        "materials": lesson.materials or [],
        "chapters": lesson.chapters or [],
        "safety_note": lesson.safety_note,
        "workshop_challenge_id": lesson.workshop_challenge_id,
        "sources": sources_info,
        "transcript": transcript_segments,
        "progress": progress,
    }


@router.patch("/courses/{course_id}")
def update_course(
    course_id: str,
    payload: CourseUpdateRequest,
    reviewer: User = Depends(require_roles("reviewer", "admin")),
    db: Session = Depends(get_db),
):
    course = db.query(Course).filter(Course.id == course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found.")
    # Snapshot version before mutating
    db.add(
        CourseVersion(
            course_id=course.id,
            version_number=course.version,
            snapshot={
                "title": course.title,
                "description": course.description,
                "safety_notice": course.safety_notice,
                "status": course.status,
            },
            change_note=payload.change_note,
            created_by_id=reviewer.id,
        )
    )
    if payload.title is not None:
        course.title = payload.title
    if payload.description is not None:
        course.description = payload.description
    if payload.safety_notice is not None:
        course.safety_notice = payload.safety_notice
    if payload.learning_objectives is not None:
        course.learning_objectives = payload.learning_objectives
    course.version += 1
    log_audit(db, "course.update", "course", course.id, actor=reviewer)
    db.commit()
    return {"status": "updated", "version": course.version}


@router.post("/courses/{course_id}/review")
def review_course(
    course_id: str,
    payload: ReviewDecisionRequest,
    reviewer: User = Depends(require_roles("reviewer", "admin")),
    db: Session = Depends(get_db),
):
    course = db.query(Course).filter(Course.id == course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found.")
    db.add(
        ContentReview(
            course_id=course.id,
            reviewer_id=reviewer.id,
            decision=payload.decision,
            notes=payload.notes,
            safety_verified=payload.safety_verified,
            citations_verified=payload.citations_verified,
        )
    )
    if payload.decision == "approved":
        course.status = "published" if payload.publish else "approved"
    elif payload.decision == "rejected":
        course.status = "archived"
    else:
        course.status = "review_required"

    log_audit(
        db,
        f"course.review.{payload.decision}",
        "course",
        course.id,
        actor=reviewer,
        metadata={"published": course.status == "published"},
    )
    db.commit()
    return {"status": course.status, "decision": payload.decision}
