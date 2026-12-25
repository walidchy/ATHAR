from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.deps import get_current_user, log_audit
from app.models.entities import (
    Achievement,
    Bookmark,
    Enrollment,
    LearnerNote,
    LearnerSkill,
    LessonProgress,
    User,
    UserProfile,
    WorkshopProject,
)
from app.schemas.api_schemas import ProfileUpdateRequest

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/me/profile")
def get_my_profile(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    profile = db.query(UserProfile).filter(UserProfile.user_id == user.id).first()
    if not profile:
        profile = UserProfile(user_id=user.id)
        db.add(profile)
        db.commit()
        db.refresh(profile)
    return {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "preferred_language": user.preferred_language,
        "roles": [r.name for r in user.roles],
        "bio": profile.bio,
        "region": profile.region,
        "interests": profile.interests or [],
        "learning_goals": profile.learning_goals or [],
        "portfolio_public": profile.portfolio_public,
        "consent_ai_processing": profile.consent_ai_processing,
        "consent_training_data": profile.consent_training_data,
    }


@router.patch("/me/profile")
def update_my_profile(
    payload: ProfileUpdateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = db.query(UserProfile).filter(UserProfile.user_id == user.id).first()
    if not profile:
        profile = UserProfile(user_id=user.id)
        db.add(profile)

    if payload.full_name is not None:
        user.full_name = payload.full_name.strip()
    if payload.preferred_language is not None:
        user.preferred_language = payload.preferred_language
    if payload.bio is not None:
        profile.bio = payload.bio
    if payload.region is not None:
        profile.region = payload.region
    if payload.interests is not None:
        profile.interests = payload.interests
    if payload.learning_goals is not None:
        profile.learning_goals = payload.learning_goals
    if payload.portfolio_public is not None:
        profile.portfolio_public = payload.portfolio_public
    if payload.consent_training_data is not None:
        profile.consent_training_data = payload.consent_training_data

    db.commit()
    return {"status": "updated"}


@router.get("/me/export")
def export_my_data(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Privacy data portability export (Law 09-08 awareness)."""
    enrollments = db.query(Enrollment).filter(Enrollment.user_id == user.id).all()
    progress = db.query(LessonProgress).filter(LessonProgress.user_id == user.id).all()
    skills = db.query(LearnerSkill).filter(LearnerSkill.user_id == user.id).all()
    notes = db.query(LearnerNote).filter(LearnerNote.user_id == user.id).all()
    bookmarks = db.query(Bookmark).filter(Bookmark.user_id == user.id).all()
    projects = db.query(WorkshopProject).filter(WorkshopProject.user_id == user.id).all()
    achievements = db.query(Achievement).filter(Achievement.user_id == user.id).all()
    return {
        "user": {
            "id": user.id,
            "email": user.email,
            "full_name": user.full_name,
            "preferred_language": user.preferred_language,
            "created_at": user.created_at.isoformat(),
        },
        "enrollments": [{"course_id": e.course_id, "progress_percent": e.progress_percent} for e in enrollments],
        "lesson_progress": [{"lesson_id": p.lesson_id, "completed": p.completed} for p in progress],
        "skills": [{"skill_id": s.skill_id, "status": s.status, "mastery_score": s.mastery_score} for s in skills],
        "notes": [{"lesson_id": n.lesson_id, "content": n.content} for n in notes],
        "bookmarks": [{"item_type": b.item_type, "item_id": b.item_id, "title": b.title} for b in bookmarks],
        "projects": [{"id": pr.id, "title": pr.title, "simulation_slug": pr.simulation_slug} for pr in projects],
        "achievements": [{"code": a.code, "title": a.title} for a in achievements],
    }


@router.delete("/me")
def delete_my_account(
    response: Response,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    if any(r.name == "admin" for r in user.roles):
        raise HTTPException(status_code=400, detail="Admin accounts cannot self-delete through this endpoint.")
    log_audit(db, "user.self_delete", "user", user.id, actor=user)
    db.delete(user)
    db.commit()
    response.delete_cookie(key=settings.session_cookie_name, path="/")
    return {"status": "deleted"}
