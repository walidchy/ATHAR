from __future__ import annotations

from datetime import datetime
from typing import Any, List, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field


# ============================================================
# Auth & Users
# ============================================================


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=120)
    preferred_language: str = Field(default="en", pattern="^(en|fr|ar)$")


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=1, max_length=128)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    email: str
    full_name: str
    preferred_language: str
    is_active: bool
    email_verified: bool
    roles: List[str] = []
    created_at: datetime


class ProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    preferred_language: Optional[str] = Field(default=None, pattern="^(en|fr|ar)$")
    bio: Optional[str] = Field(default=None, max_length=1000)
    region: Optional[str] = Field(default=None, max_length=120)
    interests: Optional[List[str]] = None
    learning_goals: Optional[List[str]] = None
    portfolio_public: Optional[bool] = None
    consent_training_data: Optional[bool] = None


# ============================================================
# Crafts & Knowledge
# ============================================================


class CraftOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    slug: str
    category: str
    name_en: str
    name_fr: str
    name_ar: str
    summary_en: str
    summary_fr: str
    summary_ar: str
    origin_region: str
    accent_color: str
    safety_level: str
    safety_notice: str
    tools: List[Any]
    materials: List[Any]
    workshop_slug: Optional[str]
    is_published: bool
    is_flagship: bool


class CraftCreateRequest(BaseModel):
    slug: str = Field(pattern="^[a-z0-9-]+$", max_length=80)
    category: str = Field(default="heritage", max_length=80)
    name_en: str = Field(min_length=2, max_length=120)
    name_fr: str = Field(min_length=2, max_length=120)
    name_ar: str = Field(min_length=1, max_length=120)
    summary_en: str = ""
    summary_fr: str = ""
    summary_ar: str = ""
    origin_region: str = "Morocco"
    accent_color: str = "#27594D"
    safety_level: str = "low"
    safety_notice: str = ""
    tools: List[str] = []
    materials: List[str] = []
    workshop_slug: Optional[str] = None


# ============================================================
# Sources & Ingestion
# ============================================================


class SourceCreateRequest(BaseModel):
    craft_id: Optional[str] = None
    source_type: str = Field(default="authorized_transcript")
    original_url: str = Field(default="", max_length=2048)
    external_id: str = Field(default="", max_length=120)
    title: str = Field(min_length=3, max_length=255)
    creator: str = Field(default="Unknown Creator", max_length=180)
    description: str = ""
    language: str = Field(default="en", max_length=16)
    duration_seconds: int = Field(default=0, ge=0)
    license_info: str = Field(default="Authorized for educational use", max_length=180)
    attribution_text: str = ""
    rights_status: str = "REVIEW_REQUIRED"
    allow_processing: bool = False
    allow_training: bool = False
    allow_publication: bool = False
    transcript_text: Optional[str] = None


class TranscriptUpdateRequest(BaseModel):
    language: str = "en"
    raw_text: str = Field(min_length=10)
    corrected_text: Optional[str] = None
    is_verified: bool = False


class GenerateCourseRequest(BaseModel):
    source_id: str
    craft_id: str
    title: Optional[str] = None
    difficulty: str = "beginner"
    language: str = "en"


# ============================================================
# Courses & Reviews
# ============================================================


class CourseUpdateRequest(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    safety_notice: Optional[str] = None
    learning_objectives: Optional[List[str]] = None
    change_note: str = "Reviewer edit"


class ReviewDecisionRequest(BaseModel):
    decision: str = Field(pattern="^(approved|rejected|changes_requested)$")
    notes: str = ""
    safety_verified: bool = False
    citations_verified: bool = False
    publish: bool = False


# ============================================================
# Learning & Assessments
# ============================================================


class LessonProgressUpdate(BaseModel):
    completed: Optional[bool] = None
    playback_seconds: Optional[float] = Field(default=None, ge=0)


class NoteCreateRequest(BaseModel):
    lesson_id: str
    timestamp_seconds: float = Field(default=0.0, ge=0)
    content: str = Field(min_length=1, max_length=4000)


class BookmarkCreateRequest(BaseModel):
    item_type: str = Field(pattern="^(course|lesson|workshop)$")
    item_id: str
    title: str = ""


class QuizSubmitRequest(BaseModel):
    answers: dict[str, Any]


# ============================================================
# AI Tutor
# ============================================================


class TutorAskRequest(BaseModel):
    question: str = Field(min_length=2, max_length=2000)
    conversation_id: Optional[str] = None
    course_id: Optional[str] = None
    lesson_id: Optional[str] = None
    mode: str = Field(
        default="explain",
        pattern="^(explain|example|guide|quiz|review_mistake|find_source)$",
    )
    workshop_context: Optional[dict[str, Any]] = None


# ============================================================
# Simulations & Projects
# ============================================================


class SimulationValidateRequest(BaseModel):
    challenge_id: str = "free"
    state_json: dict[str, Any]
    hints_used: int = Field(default=0, ge=0)


class ProjectSaveRequest(BaseModel):
    simulation_slug: str
    title: str = Field(min_length=2, max_length=180)
    challenge_id: str = "free"
    state_json: dict[str, Any]
    score: float = Field(default=0.0, ge=0, le=100)
    is_public: bool = False
