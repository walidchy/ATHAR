from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.core.security import utcnow
from app.models.entities import (
    Achievement,
    Bookmark,
    Course,
    Craft,
    Enrollment,
    LearnerNote,
    LearnerSkill,
    LearningPath,
    LearningPathItem,
    Lesson,
    LessonProgress,
    QuizAttempt,
    Skill,
    TutorConversation,
    User,
    WorkshopProject,
)
from app.schemas.api_schemas import BookmarkCreateRequest, LessonProgressUpdate, NoteCreateRequest

router = APIRouter(prefix="/learning", tags=["learning"])


def _recalculate_enrollment_progress(db: Session, user_id: str, course_id: str) -> float:
    total = db.query(Lesson).filter(Lesson.course_id == course_id).count()
    if total == 0:
        return 0.0
    completed = (
        db.query(LessonProgress)
        .filter(
            LessonProgress.user_id == user_id,
            LessonProgress.course_id == course_id,
            LessonProgress.completed.is_(True),
        )
        .count()
    )
    pct = round((completed / total) * 100.0, 1)
    enr = db.query(Enrollment).filter(Enrollment.user_id == user_id, Enrollment.course_id == course_id).first()
    if enr:
        enr.progress_percent = pct
        enr.last_accessed_at = utcnow()
        enr.status = "completed" if pct >= 100.0 else "active"
    if pct >= 100.0:
        course = db.query(Course).filter(Course.id == course_id).first()
        if course:
            code = f"course_complete_{course.slug[:32]}"
            if not db.query(Achievement).filter(Achievement.user_id == user_id, Achievement.code == code).first():
                db.add(
                    Achievement(
                        user_id=user_id,
                        code=code,
                        title=f"Completed: {course.title[:100]}",
                        description="Finished all structured lessons in this course.",
                    )
                )
    return pct


@router.get("/paths")
def list_learning_paths(db: Session = Depends(get_db)):
    paths = db.query(LearningPath).all()
    crafts = {c.id: c for c in db.query(Craft).all()}
    out = []
    for p in paths:
        items = db.query(LearningPathItem).filter(LearningPathItem.learning_path_id == p.id).order_by(LearningPathItem.order_index).all()
        craft = crafts.get(p.craft_id)
        out.append({
            "id": p.id,
            "slug": p.slug,
            "title": p.title,
            "description": p.description,
            "difficulty": p.difficulty,
            "estimated_hours": p.estimated_hours,
            "craft_slug": craft.slug if craft else "",
            "craft_name": craft.name_en if craft else "",
            "items": [{"order": i.order_index, "type": i.item_type, "ref_id": i.ref_id, "title": i.title} for i in items],
        })
    return out


@router.post("/enroll/{course_id}")
def enroll_course(course_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    course = db.query(Course).filter((Course.id == course_id) | (Course.slug == course_id)).first()
    if not course or course.status != "published":
        raise HTTPException(status_code=404, detail="Published course not found.")
    existing = db.query(Enrollment).filter(Enrollment.user_id == user.id, Enrollment.course_id == course.id).first()
    if not existing:
        existing = Enrollment(user_id=user.id, course_id=course.id, progress_percent=0.0)
        db.add(existing)
        # Initialize craft skills as in_progress if not yet tracked
        for skill in db.query(Skill).filter(Skill.craft_id == course.craft_id).all():
            if not db.query(LearnerSkill).filter(LearnerSkill.user_id == user.id, LearnerSkill.skill_id == skill.id).first():
                db.add(LearnerSkill(user_id=user.id, skill_id=skill.id, status="in_progress", mastery_score=10.0))
        db.commit()
    return {"status": "enrolled", "course_id": course.id, "progress_percent": existing.progress_percent}


@router.put("/lessons/{lesson_id}/progress")
def update_lesson_progress(
    lesson_id: str,
    payload: LessonProgressUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    lesson = db.query(Lesson).filter(Lesson.id == lesson_id).first()
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found.")
    if not db.query(Enrollment).filter(Enrollment.user_id == user.id, Enrollment.course_id == lesson.course_id).first():
        db.add(Enrollment(user_id=user.id, course_id=lesson.course_id))
        db.flush()

    prog = db.query(LessonProgress).filter(LessonProgress.user_id == user.id, LessonProgress.lesson_id == lesson.id).first()
    if not prog:
        prog = LessonProgress(user_id=user.id, course_id=lesson.course_id, lesson_id=lesson.id)
        db.add(prog)
    if payload.completed is not None:
        prog.completed = payload.completed
    if payload.playback_seconds is not None:
        prog.playback_seconds = payload.playback_seconds
    db.flush()

    course_pct = _recalculate_enrollment_progress(db, user.id, lesson.course_id)
    # Update related skill mastery transparently
    if payload.completed:
        course = db.query(Course).filter(Course.id == lesson.course_id).first()
        if course:
            for ls in db.query(LearnerSkill).join(Skill, Skill.id == LearnerSkill.skill_id).filter(
                LearnerSkill.user_id == user.id, Skill.craft_id == course.craft_id
            ).all():
                ls.mastery_score = min(100.0, max(ls.mastery_score, round(course_pct * 0.7, 1)))
                ls.status = "practicing" if ls.mastery_score >= 40 else "in_progress"
                ls.evidence_count += 1
    db.commit()
    return {"lesson_id": lesson.id, "completed": prog.completed, "course_progress_percent": course_pct}


@router.get("/dashboard")
def get_learner_dashboard(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    enrollments = db.query(Enrollment).filter(Enrollment.user_id == user.id).order_by(Enrollment.last_accessed_at.desc()).all()
    courses_map = {c.id: c for c in db.query(Course).all()}
    active_courses = []
    for e in enrollments:
        c = courses_map.get(e.course_id)
        if c:
            active_courses.append({
                "course_id": c.id,
                "slug": c.slug,
                "title": c.title,
                "difficulty": c.difficulty,
                "progress_percent": e.progress_percent,
                "workshop_slug": c.workshop_slug,
                "status": e.status,
            })

    # Transparent rule-based recommendation
    enrolled_ids = {e.course_id for e in enrollments}
    recommendations = []
    for c in db.query(Course).filter(Course.status == "published").all():
        if c.id not in enrolled_ids:
            recommendations.append({
                "type": "course",
                "slug": c.slug,
                "title": c.title,
                "reason": "Published flagship craft course not yet started.",
            })
    if not recommendations and active_courses:
        in_prog = next((a for a in active_courses if a["progress_percent"] < 100), active_courses[0])
        recommendations.append({
            "type": "continue",
            "slug": in_prog["slug"],
            "title": in_prog["title"],
            "progress_percent": in_prog["progress_percent"],
            "reason": f"Continue where you left off ({in_prog['progress_percent']}% completed).",
        })

    skills_rows = (
        db.query(LearnerSkill, Skill)
        .join(Skill, Skill.id == LearnerSkill.skill_id)
        .filter(LearnerSkill.user_id == user.id)
        .all()
    )
    projects = db.query(WorkshopProject).filter(WorkshopProject.user_id == user.id).order_by(WorkshopProject.updated_at.desc()).limit(6).all()
    attempts = db.query(QuizAttempt).filter(QuizAttempt.user_id == user.id).order_by(QuizAttempt.submitted_at.desc()).limit(5).all()
    achievements = db.query(Achievement).filter(Achievement.user_id == user.id).all()
    convos = db.query(TutorConversation).filter(TutorConversation.user_id == user.id).order_by(TutorConversation.created_at.desc()).limit(5).all()
    bookmarks = db.query(Bookmark).filter(Bookmark.user_id == user.id).all()

    return {
        "active_courses": active_courses,
        "recommendations": recommendations[:3],
        "skills": [
            {"skill_id": s.id, "name": s.name, "status": ls.status, "mastery_score": ls.mastery_score, "evidence_count": ls.evidence_count}
            for ls, s in skills_rows
        ],
        "projects": [
            {"id": p.id, "title": p.title, "simulation_slug": p.simulation_slug, "score": p.score, "updated_at": p.updated_at.isoformat()}
            for p in projects
        ],
        "recent_attempts": [
            {"id": a.id, "quiz_id": a.quiz_id, "score_percent": a.score_percent, "passed": a.passed, "submitted_at": a.submitted_at.isoformat()}
            for a in attempts
        ],
        "achievements": [
            {"code": a.code, "title": a.title, "description": a.description, "disclaimer": a.disclaimer}
            for a in achievements
        ],
        "recent_conversations": [
            {"id": c.id, "title": c.title, "created_at": c.created_at.isoformat()}
            for c in convos
        ],
        "bookmarks_count": len(bookmarks),
    }


@router.get("/notes")
def list_notes(lesson_id: str | None = None, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    q = db.query(LearnerNote).filter(LearnerNote.user_id == user.id)
    if lesson_id:
        q = q.filter(LearnerNote.lesson_id == lesson_id)
    return [
        {"id": n.id, "lesson_id": n.lesson_id, "timestamp_seconds": n.timestamp_seconds, "content": n.content, "created_at": n.created_at.isoformat()}
        for n in q.order_by(LearnerNote.created_at.desc()).all()
    ]


@router.post("/notes", status_code=201)
def create_note(payload: NoteCreateRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    note = LearnerNote(
        user_id=user.id,
        lesson_id=payload.lesson_id,
        timestamp_seconds=payload.timestamp_seconds,
        content=payload.content.strip(),
    )
    db.add(note)
    db.commit()
    db.refresh(note)
    return {"id": note.id, "lesson_id": note.lesson_id, "timestamp_seconds": note.timestamp_seconds, "content": note.content}


@router.get("/bookmarks")
def list_bookmarks(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(Bookmark).filter(Bookmark.user_id == user.id).order_by(Bookmark.created_at.desc()).all()
    return [{"id": b.id, "item_type": b.item_type, "item_id": b.item_id, "title": b.title} for b in rows]


@router.post("/bookmarks", status_code=201)
def toggle_bookmark(payload: BookmarkCreateRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    existing = (
        db.query(Bookmark)
        .filter(Bookmark.user_id == user.id, Bookmark.item_type == payload.item_type, Bookmark.item_id == payload.item_id)
        .first()
    )
    if existing:
        db.delete(existing)
        db.commit()
        return {"status": "removed"}
    b = Bookmark(user_id=user.id, item_type=payload.item_type, item_id=payload.item_id, title=payload.title)
    db.add(b)
    db.commit()
    return {"status": "saved", "id": b.id}
