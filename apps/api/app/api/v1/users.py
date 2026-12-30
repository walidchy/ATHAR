from __future__ import annotations

import re
import secrets
import unicodedata
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Request, Response, status
from pydantic import BaseModel, Field, StringConstraints
from sqlalchemy import select

from app.core.clock import aware
from app.core.config import get_settings
from app.core.deps import CurrentUser, Db, Lang, audit
from app.core.i18n import pick
from app.core.security import clean_text, verify_password
from app.models.entities import (
    Achievement,
    Bookmark,
    Course,
    Enrollment,
    GivenGesture,
    LearnerNote,
    LessonProgress,
    NotebookEntry,
    Opening,
    PlaceRequest,
    QuizAttempt,
    Report,
    SimulationSession,
    Source,
    TutorConversation,
    TutorMessage,
    User,
    UserProfile,
    WorkshopProject,
)
from app.services import learning
from app.services.ai.llm import model_configured
from app.services.contributions import delete_recording
from app.services.publishing import current_snapshot

router = APIRouter(tags=["People"])
Short = Annotated[str, StringConstraints(strip_whitespace=True, max_length=120)]


class ProfileIn(BaseModel):
    full_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)] | None = None
    language: Literal["en", "fr", "ar"] | None = None
    bio: str | None = Field(default=None, max_length=600)
    region: Short | None = None
    interests: list[Short] | None = Field(default=None, max_length=12)
    portfolio_public: bool | None = None
    consent_ai_processing: bool | None = None
    consent_training_data: bool | None = None


class DeleteIn(BaseModel):
    password: str = Field(max_length=128)


def _profile(user: User) -> UserProfile:
    if user.profile is None:
        user.profile = UserProfile()
    return user.profile


def _payload(user: User) -> dict:
    p = _profile(user)
    return {
        "full_name": user.full_name,
        "email": user.email,
        "language": user.preferred_language,
        "bio": p.bio,
        "region": p.region,
        "interests": p.interests,
        "portfolio_public": p.portfolio_public,
        "portfolio_slug": p.portfolio_slug if p.portfolio_public else None,
        "consent_ai_processing": p.consent_ai_processing,
        "consent_training_data": p.consent_training_data,
        "email_verified": user.email_verified,
        "is_demo": user.is_demo,
        "created_at": aware(user.created_at),
        # whether a language model is connected to this install: without one the mentor only quotes, whatever was consented to
        "mentor_uses_model": model_configured(),
    }


def _slug(name: str) -> str:
    base = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode().lower()
    base = re.sub(r"[^a-z0-9]+", "-", base).strip("-")[:40]
    return f"{base or 'hands'}-{secrets.token_hex(3)}"


@router.get("/users/me/profile")
def get_profile(user: CurrentUser, db: Db):
    payload = _payload(user)
    db.commit()
    return payload


@router.patch("/users/me/profile")
def update_profile(body: ProfileIn, user: CurrentUser, db: Db, request: Request):
    p = _profile(user)
    data = body.model_dump(exclude_unset=True, exclude_none=True)
    if "full_name" in data:
        user.full_name = clean_text(data.pop("full_name"), 120)
    if "language" in data:
        user.preferred_language = data.pop("language")
    for key, value in data.items():
        setattr(p, key, clean_text(value, 600) if isinstance(value, str) else value)
    if p.portfolio_public and not p.portfolio_slug:
        p.portfolio_slug = _slug(user.full_name)
    if {"consent_ai_processing", "consent_training_data", "portfolio_public"} & data.keys():
        audit(
            db,
            "user.consent_changed",
            "user",
            user.id,
            user,
            request,
            **{k: data[k] for k in data if k.startswith(("consent", "portfolio"))},
        )
    db.commit()
    return _payload(user)


@router.get("/users/me/export")
def export_data(user: CurrentUser, db: Db):
    """Everything ATHAR keeps about this person, in one file."""

    def rows(model, *cols):
        return [
            {c: (v.isoformat() if hasattr(v := getattr(r, c), "isoformat") else v) for c in cols}
            for r in db.scalars(select(model).where(model.user_id == user.id))
        ]

    conversations = [
        {
            "title": c.title,
            "created_at": c.created_at.isoformat(),
            "messages": [
                {"role": m.role, "content": m.content, "created_at": m.created_at.isoformat()}
                for m in db.scalars(
                    select(TutorMessage).where(TutorMessage.conversation_id == c.id).order_by(TutorMessage.created_at)
                )
            ],
        }
        for c in db.scalars(select(TutorConversation).where(TutorConversation.user_id == user.id))
    ]
    # a notebook is kept by two people: each of them takes all of it, and is told which lines are theirs
    between = select(PlaceRequest.id).where(
        (PlaceRequest.user_id == user.id)
        | PlaceRequest.opening_id.in_(select(Opening.id).where(Opening.user_id == user.id))
    )
    notebook = [
        {
            "mine": entry.author_id == user.id,
            "kind": entry.kind,
            "text": entry.text,
            "amount": entry.amount / 100 if entry.amount is not None else None,
            "currency": entry.currency,
            "paid_on": entry.paid_on,
            "payer": entry.payer,
            "confirmed_at": entry.confirmed_at.isoformat() if entry.confirmed_at else None,
            "created_at": entry.created_at.isoformat(),
        }
        for entry in db.scalars(
            select(NotebookEntry).where(NotebookEntry.request_id.in_(between)).order_by(NotebookEntry.created_at)
        )
    ]
    profile = _payload(user) | {"created_at": aware(user.created_at).isoformat()}
    return {
        "format": "athar-export-1",
        "profile": profile,
        "enrollments": rows(Enrollment, "course_id", "progress_percent", "enrolled_at", "completed_at"),
        "lessons": rows(LessonProgress, "lesson_id", "completed", "playback_seconds", "updated_at"),
        "quiz_attempts": rows(QuizAttempt, "quiz_id", "score_percent", "answers", "submitted_at"),
        "workshops": rows(SimulationSession, "challenge_id", "state", "best_score", "passed", "attempts", "updated_at"),
        "projects": rows(WorkshopProject, "title", "simulation_slug", "state", "score", "created_at"),
        "gestures": rows(GivenGesture, "title", "note", "maker", "counts", "status", "trace", "created_at"),
        "openings": rows(
            Opening,
            "maker",
            "city",
            "languages",
            "teaches",
            "asks",
            "rhythm",
            "places",
            "pay",
            "pay_note",
            "contact",
            "status",
            "review_note",
            "created_at",
        ),
        "place_requests": rows(
            PlaceRequest, "message", "reach", "status", "answer", "created_at", "decided_at", "ended_at"
        ),
        "notebook": notebook,
        "reports": rows(Report, "reason", "status", "created_at"),
        "notes": rows(LearnerNote, "lesson_id", "content", "at_seconds", "created_at"),
        "bookmarks": rows(Bookmark, "item_type", "item_id", "created_at"),
        "achievements": rows(Achievement, "code", "earned_at"),
        "tutor": conversations,
        "recordings": [
            {
                "title": s.title,
                "rights_status": s.rights_status,
                "review_status": s.review_status,
                "created_at": s.created_at.isoformat(),
            }
            for s in db.scalars(select(Source).where(Source.created_by_id == user.id))
        ],
    }


@router.delete("/users/me", status_code=status.HTTP_204_NO_CONTENT)
def delete_account(body: DeleteIn, user: CurrentUser, db: Db, response: Response, request: Request):
    if user.is_demo:
        raise HTTPException(403, "Demo accounts cannot be deleted.")
    if not verify_password(body.password, user.password_hash):
        raise HTTPException(400, "The password is wrong.")
    # Recordings leave with their owner, files included.
    for source in db.scalars(select(Source).where(Source.created_by_id == user.id)):
        delete_recording(db, source)
    audit(db, "user.deleted", "user", user.id, None, request)
    db.delete(user)
    db.commit()
    response.delete_cookie(get_settings().session_cookie_name, path="/")


@router.get("/portfolios/{slug}")
def public_portfolio(slug: str, db: Db, lang: Lang):
    profile = db.scalar(
        select(UserProfile).where(UserProfile.portfolio_slug == slug, UserProfile.portfolio_public.is_(True))
    )
    if profile is None or not profile.user.is_active:
        raise HTTPException(404, "This portfolio is private or does not exist.")
    user = profile.user
    projects = db.scalars(
        select(WorkshopProject)
        .where(WorkshopProject.user_id == user.id, WorkshopProject.is_public.is_(True))
        .order_by(WorkshopProject.updated_at.desc())
    )
    finished = []
    for enrollment in db.scalars(
        select(Enrollment).where(Enrollment.user_id == user.id, Enrollment.completed_at.is_not(None))
    ):
        course = db.get(Course, enrollment.course_id)
        snap = current_snapshot(db, course) if course else None
        if snap:
            finished.append(
                {
                    "slug": course.slug,
                    "title": pick(snap["title"], lang),
                    "completed_at": aware(enrollment.completed_at),
                }
            )
    names = learning.benches(db, lang)
    return {
        "name": user.full_name,
        "bio": profile.bio,
        "region": profile.region,
        "interests": profile.interests,
        "courses": finished,
        "projects": [learning.piece_card(p, names, True) for p in projects],
    }
