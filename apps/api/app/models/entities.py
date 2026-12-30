"""Relational model of ATHAR.

Text shown to people is stored as ``{"en": …, "fr": …, "ar": …}`` (the ``I18n``
columns). A recorded lesson may exist in one language only; the API then serves
that language and says so, instead of pretending a translation exists.
"""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    LargeBinary,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.clock import utcnow
from app.core.database import Base

I18n = dict[str, str]


def new_id() -> str:
    return str(uuid.uuid4())


# ------------------------------------------------------------- domain states

RIGHTS = (
    "EMBED_ONLY",
    "AUTHORIZED_TRANSCRIPT",
    "AUTHORIZED_PROCESSING",
    "AUTHORIZED_TRAINING",
    "PUBLIC_DOMAIN",
    "REVIEW_REQUIRED",
    "RESTRICTED",
)
COURSE_STATUS = ("draft", "review_required", "changes_requested", "approved", "published", "archived")
JOB_STATUS = ("queued", "running", "completed", "failed", "cancelled")
CRAFT_RISK = ("at_risk", "in_training", "safeguarded", "living")
CRAFT_FAMILIES = (
    "textile",
    "leather",
    "metal",
    "wood",
    "clay",
    "building",
    "fibre",
    "equestrian",
    "paper",
    "music",
)
QUESTION_TYPES = ("single", "multiple", "true_false", "order", "match", "number")
GESTURE_STATUS = ("submitted", "approved", "declined", "withdrawn")
OPENING_STATUS = ("submitted", "approved", "declined", "closed", "suspended")
PLACE_STATUS = ("sent", "accepted", "declined", "withdrawn", "ended")
PAY = ("stipend", "none", "fee", "agree")
ENTRY_KINDS = ("note", "piece", "remark", "payment")
REPORT_STATUS = ("open", "dismissed", "upheld")


def _in(column: str, values: tuple[str, ...]) -> str:
    return f"{column} IN ({', '.join(repr(v) for v in values)})"


# ------------------------------------------------------------ column helpers


def pk():
    return mapped_column(String(36), primary_key=True, default=new_id)


def fk(target: str, *, ondelete: str = "CASCADE", nullable: bool = False, index: bool = True):
    return mapped_column(ForeignKey(target, ondelete=ondelete), nullable=nullable, index=index)


def i18n():
    return mapped_column(JSON, default=dict)


def json_list():
    return mapped_column(JSON, default=list)


def json_dict():
    return mapped_column(JSON, default=dict)


def created():
    return mapped_column(DateTime(timezone=True), default=utcnow)


def touched():
    return mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


# ============================================================ people & access


class Role(Base):
    __tablename__ = "roles"

    id: Mapped[str] = pk()
    name: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    description: Mapped[str] = mapped_column(String(255), default="")


class UserRole(Base):
    __tablename__ = "user_roles"
    __table_args__ = (UniqueConstraint("user_id", "role_id", name="uq_user_role"),)

    id: Mapped[str] = pk()
    user_id: Mapped[str] = fk("users.id")
    role_id: Mapped[str] = fk("roles.id")
    created_at: Mapped[datetime] = created()


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = pk()
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(512))
    full_name: Mapped[str] = mapped_column(String(120))
    preferred_language: Mapped[str] = mapped_column(String(8), default="en")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    email_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = created()
    updated_at: Mapped[datetime] = touched()

    roles: Mapped[list[Role]] = relationship(secondary="user_roles", lazy="selectin")
    profile: Mapped[UserProfile | None] = relationship(
        back_populates="user", uselist=False, cascade="all, delete-orphan"
    )

    def has_role(self, *names: str) -> bool:
        return any(r.name in names for r in self.roles)


class UserProfile(Base):
    __tablename__ = "user_profiles"

    id: Mapped[str] = pk()
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True)
    bio: Mapped[str] = mapped_column(Text, default="")
    region: Mapped[str] = mapped_column(String(120), default="")
    interests: Mapped[list[Any]] = json_list()
    learning_goals: Mapped[list[Any]] = json_list()
    portfolio_public: Mapped[bool] = mapped_column(Boolean, default=False)
    portfolio_slug: Mapped[str | None] = mapped_column(String(80), unique=True, nullable=True)
    consent_ai_processing: Mapped[bool] = mapped_column(Boolean, default=True)
    consent_training_data: Mapped[bool] = mapped_column(Boolean, default=False)

    user: Mapped[User] = relationship(back_populates="profile")


class UserSession(Base):
    __tablename__ = "sessions"

    id: Mapped[str] = pk()
    user_id: Mapped[str] = fk("users.id")
    token_hash: Mapped[str] = mapped_column(String(128), unique=True, index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    user_agent: Mapped[str] = mapped_column(String(255), default="")
    created_at: Mapped[datetime] = created()


class AuthToken(Base):
    """Single-use token for e-mail verification and password reset (hash only)."""

    __tablename__ = "auth_tokens"

    id: Mapped[str] = pk()
    user_id: Mapped[str] = fk("users.id")
    purpose: Mapped[str] = mapped_column(String(24))  # verify_email | reset_password
    token_hash: Mapped[str] = mapped_column(String(128), unique=True, index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = created()


class OutboxMessage(Base):
    """E-mail waiting to be sent. Without SMTP it simply stays here, visibly."""

    __tablename__ = "outbox"

    id: Mapped[str] = pk()
    to_address: Mapped[str] = mapped_column(String(255))
    subject: Mapped[str] = mapped_column(String(255))
    body: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(16), default="queued")  # queued | sent | failed
    error: Mapped[str] = mapped_column(String(255), default="")
    created_at: Mapped[datetime] = created()


# ============================================================ atlas of crafts


class Craft(Base):
    __tablename__ = "crafts"
    __table_args__ = (
        CheckConstraint(_in("risk", CRAFT_RISK), name="ck_craft_risk"),
        CheckConstraint(_in("family", CRAFT_FAMILIES), name="ck_craft_family"),
    )

    id: Mapped[str] = pk()
    slug: Mapped[str] = mapped_column(String(80), unique=True, index=True)
    family: Mapped[str] = mapped_column(String(24), index=True)
    name: Mapped[I18n] = i18n()
    summary: Mapped[I18n] = i18n()
    place: Mapped[I18n] = i18n()
    latitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    longitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    risk: Mapped[str] = mapped_column(String(24), default="at_risk", index=True)
    programme_year: Mapped[int | None] = mapped_column(Integer, nullable=True)
    origin: Mapped[str] = mapped_column(String(24), default="editorial")  # programme | editorial | community
    facts: Mapped[list[Any]] = json_list()  # [{"text": I18n, "source": index}]
    open_questions: Mapped[list[Any]] = json_list()  # [I18n]
    sources: Mapped[list[Any]] = json_list()  # [{"title","publisher","url","date"}]
    tools: Mapped[list[Any]] = json_list()  # lexicon ids
    materials: Mapped[list[Any]] = json_list()
    safety_level: Mapped[str] = mapped_column(String(16), default="unknown")
    safety_notice: Mapped[I18n] = i18n()
    is_published: Mapped[bool] = mapped_column(Boolean, default=True, index=True)
    is_flagship: Mapped[bool] = mapped_column(Boolean, default=False)
    display_order: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = created()
    updated_at: Mapped[datetime] = touched()


class CraftNomination(Base):
    """Someone tells ATHAR about a craft that is missing from the atlas."""

    __tablename__ = "craft_nominations"

    id: Mapped[str] = pk()
    name: Mapped[str] = mapped_column(String(160))
    place: Mapped[str] = mapped_column(String(160), default="")
    description: Mapped[str] = mapped_column(Text, default="")
    relation: Mapped[str] = mapped_column(String(24), default="witness")  # practitioner | family | witness | research
    evidence_url: Mapped[str] = mapped_column(String(1024), default="")
    language: Mapped[str] = mapped_column(String(8), default="fr")
    status: Mapped[str] = mapped_column(String(16), default="pending", index=True)  # pending | accepted | declined
    reviewer_note: Mapped[str] = mapped_column(Text, default="")
    craft_id: Mapped[str | None] = fk("crafts.id", ondelete="SET NULL", nullable=True)
    submitted_by_id: Mapped[str | None] = fk("users.id", ondelete="SET NULL", nullable=True)
    created_at: Mapped[datetime] = created()
    updated_at: Mapped[datetime] = touched()


class Skill(Base):
    __tablename__ = "skills"
    __table_args__ = (UniqueConstraint("craft_id", "slug", name="uq_craft_skill_slug"),)

    id: Mapped[str] = pk()
    craft_id: Mapped[str] = fk("crafts.id")
    slug: Mapped[str] = mapped_column(String(100))
    name: Mapped[I18n] = i18n()
    description: Mapped[I18n] = i18n()
    difficulty: Mapped[str] = mapped_column(String(32), default="beginner")
    common_mistakes: Mapped[list[Any]] = json_list()  # [{"text": I18n, "remedy": I18n}]
    safety: Mapped[list[Any]] = json_list()
    order_index: Mapped[int] = mapped_column(Integer, default=0)
    review_status: Mapped[str] = mapped_column(String(24), default="approved")
    created_at: Mapped[datetime] = created()


class KnowledgeEntity(Base):
    __tablename__ = "knowledge_entities"
    __table_args__ = (UniqueConstraint("craft_id", "entity_type", "slug", name="uq_ke_craft_type_slug"),)

    id: Mapped[str] = pk()
    craft_id: Mapped[str] = fk("crafts.id")
    entity_type: Mapped[str] = mapped_column(String(24), index=True)
    slug: Mapped[str] = mapped_column(String(120))
    label: Mapped[I18n] = i18n()
    ref_type: Mapped[str] = mapped_column(String(24), default="")
    ref_id: Mapped[str] = mapped_column(String(120), default="")
    created_at: Mapped[datetime] = created()


class KnowledgeRelationship(Base):
    __tablename__ = "knowledge_relationships"
    __table_args__ = (
        Index("ix_kr_src_rel", "source_entity_id", "relation_type"),
        UniqueConstraint("source_entity_id", "relation_type", "target_entity_id", name="uq_kr_edge"),
    )

    id: Mapped[str] = pk()
    craft_id: Mapped[str] = fk("crafts.id")
    source_entity_id: Mapped[str] = fk("knowledge_entities.id", index=False)
    relation_type: Mapped[str] = mapped_column(String(32))
    target_entity_id: Mapped[str] = fk("knowledge_entities.id")
    # Every edge says where it comes from: a source and, for recordings, a second.
    source_id: Mapped[str | None] = fk("sources.id", nullable=True)
    at_seconds: Mapped[float | None] = mapped_column(Float, nullable=True)
    confidence: Mapped[float] = mapped_column(Float, default=1.0)


# ==================================================== sources, rights & media


class Source(Base):
    __tablename__ = "sources"
    __table_args__ = (CheckConstraint(_in("rights_status", RIGHTS), name="ck_source_rights"),)

    id: Mapped[str] = pk()
    craft_id: Mapped[str | None] = fk("crafts.id", ondelete="SET NULL", nullable=True)
    kind: Mapped[str] = mapped_column(String(24), default="document")  # video | audio | transcript | document | youtube
    title: Mapped[str] = mapped_column(String(255))
    creator: Mapped[str] = mapped_column(String(180), default="")
    description: Mapped[str] = mapped_column(Text, default="")
    language: Mapped[str] = mapped_column(String(16), default="fr")
    original_url: Mapped[str] = mapped_column(String(2048), default="")
    external_id: Mapped[str] = mapped_column(String(120), default="")
    duration_seconds: Mapped[float] = mapped_column(Float, default=0.0)
    license_info: Mapped[str] = mapped_column(String(180), default="")
    attribution_text: Mapped[str] = mapped_column(Text, default="")
    rights_status: Mapped[str] = mapped_column(String(32), default="REVIEW_REQUIRED", index=True)
    allow_processing: Mapped[bool] = mapped_column(Boolean, default=False)
    allow_publication: Mapped[bool] = mapped_column(Boolean, default=False)
    allow_training: Mapped[bool] = mapped_column(Boolean, default=False)
    review_status: Mapped[str] = mapped_column(
        String(24), default="pending", index=True
    )  # pending | approved | rejected | withdrawn
    processing_status: Mapped[str] = mapped_column(String(24), default="unprocessed")
    content_hash: Mapped[str] = mapped_column(String(64), default="", index=True)
    is_fixture: Mapped[bool] = mapped_column(Boolean, default=False)
    # A film published elsewhere. `about` and `subtitles` are ours; the title, the length and the licence are
    # what its publisher's site answered at `checked_at`, and are dropped when that answer gets old.
    about: Mapped[dict[str, str]] = i18n()
    subtitles: Mapped[str] = mapped_column(String(16), default="")
    display_order: Mapped[int] = mapped_column(Integer, default=0)
    available: Mapped[bool] = mapped_column(Boolean, default=True)
    checked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_by_id: Mapped[str | None] = fk("users.id", ondelete="SET NULL", nullable=True)
    created_at: Mapped[datetime] = created()
    updated_at: Mapped[datetime] = touched()

    media: Mapped[list[MediaAsset]] = relationship(cascade="all, delete-orphan", order_by="MediaAsset.created_at")


class RightsDeclaration(Base):
    """What the contributor stated, in the wording shown at that moment."""

    __tablename__ = "rights_declarations"

    id: Mapped[str] = pk()
    source_id: Mapped[str] = fk("sources.id")
    declared_by_id: Mapped[str | None] = fk("users.id", ondelete="SET NULL", nullable=True)
    holder_name: Mapped[str] = mapped_column(String(180))
    holder_is_declarant: Mapped[bool] = mapped_column(Boolean, default=True)
    people_consented: Mapped[bool] = mapped_column(Boolean, default=False)
    license_code: Mapped[str] = mapped_column(String(32), default="ATHAR-LEARN-1")
    allow_processing: Mapped[bool] = mapped_column(Boolean, default=False)
    allow_publication: Mapped[bool] = mapped_column(Boolean, default=False)
    allow_training: Mapped[bool] = mapped_column(Boolean, default=False)
    statement_version: Mapped[str] = mapped_column(String(16), default="2026-12")
    declared_at: Mapped[datetime] = created()
    withdrawn_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class MediaAsset(Base):
    __tablename__ = "media_assets"

    id: Mapped[str] = pk()
    source_id: Mapped[str] = fk("sources.id")
    kind: Mapped[str] = mapped_column(String(16))  # original | playback | poster | keyframe
    path: Mapped[str] = mapped_column(String(512))  # relative to the storage root
    mime: Mapped[str] = mapped_column(String(80))
    size_bytes: Mapped[int] = mapped_column(Integer, default=0)
    sha256: Mapped[str] = mapped_column(String(64), default="")
    width: Mapped[int] = mapped_column(Integer, default=0)
    height: Mapped[int] = mapped_column(Integer, default=0)
    at_seconds: Mapped[float | None] = mapped_column(Float, nullable=True)
    created_at: Mapped[datetime] = created()


class Upload(Base):
    """Resumable upload: a phone on a weak connection can continue where it stopped."""

    __tablename__ = "uploads"

    id: Mapped[str] = pk()
    user_id: Mapped[str] = fk("users.id")
    filename: Mapped[str] = mapped_column(String(255))
    size_bytes: Mapped[int] = mapped_column(Integer)
    received_bytes: Mapped[int] = mapped_column(Integer, default=0)
    status: Mapped[str] = mapped_column(String(16), default="open")  # open | complete | consumed | rejected
    created_at: Mapped[datetime] = created()
    updated_at: Mapped[datetime] = touched()


class SourceTranscript(Base):
    __tablename__ = "source_transcripts"

    id: Mapped[str] = pk()
    source_id: Mapped[str] = fk("sources.id")
    language: Mapped[str] = mapped_column(String(16), default="fr")
    origin: Mapped[str] = mapped_column(String(24), default="manual")  # speech | manual | subtitles
    engine: Mapped[str] = mapped_column(String(80), default="")
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    verified_by_id: Mapped[str | None] = fk("users.id", ondelete="SET NULL", nullable=True, index=False)
    created_at: Mapped[datetime] = created()
    updated_at: Mapped[datetime] = touched()

    segments: Mapped[list[TranscriptSegment]] = relationship(
        cascade="all, delete-orphan", order_by="TranscriptSegment.segment_index"
    )


class TranscriptSegment(Base):
    __tablename__ = "transcript_segments"

    id: Mapped[str] = pk()
    transcript_id: Mapped[str] = fk("source_transcripts.id")
    source_id: Mapped[str] = fk("sources.id")
    segment_index: Mapped[int] = mapped_column(Integer)
    start_seconds: Mapped[float] = mapped_column(Float, default=0.0)
    end_seconds: Mapped[float] = mapped_column(Float, default=0.0)
    text: Mapped[str] = mapped_column(Text)
    original_text: Mapped[str] = mapped_column(Text, default="")  # what the machine heard, kept after correction
    confidence: Mapped[float] = mapped_column(Float, default=1.0)


class ProcessStep(Base):
    """One gesture of a craft, tied to the moment it can be seen."""

    __tablename__ = "process_steps"

    id: Mapped[str] = pk()
    source_id: Mapped[str] = fk("sources.id")
    order_index: Mapped[int] = mapped_column(Integer)
    title: Mapped[str] = mapped_column(String(220))
    detail: Mapped[str] = mapped_column(Text, default="")
    start_seconds: Mapped[float] = mapped_column(Float, default=0.0)
    end_seconds: Mapped[float] = mapped_column(Float, default=0.0)
    tools: Mapped[list[Any]] = json_list()
    materials: Mapped[list[Any]] = json_list()
    cautions: Mapped[list[Any]] = json_list()
    keyframe_id: Mapped[str | None] = fk("media_assets.id", ondelete="SET NULL", nullable=True, index=False)
    origin: Mapped[str] = mapped_column(String(16), default="draft")  # draft (machine) | human


class IngestionJob(Base):
    __tablename__ = "ingestion_jobs"
    __table_args__ = (CheckConstraint(_in("status", JOB_STATUS), name="ck_job_status"),)

    id: Mapped[str] = pk()
    source_id: Mapped[str] = fk("sources.id")
    status: Mapped[str] = mapped_column(String(16), default="queued", index=True)
    progress_percent: Mapped[int] = mapped_column(Integer, default=0)
    current_stage: Mapped[str] = mapped_column(String(48), default="queued")
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    cancel_requested: Mapped[bool] = mapped_column(Boolean, default=False)
    error_code: Mapped[str] = mapped_column(String(48), default="")
    error_message: Mapped[str] = mapped_column(Text, default="")
    result: Mapped[dict[str, Any]] = json_dict()
    idempotency_key: Mapped[str] = mapped_column(String(128), default="", index=True)
    pipeline_version: Mapped[str] = mapped_column(String(16), default="")
    cost_usd: Mapped[float] = mapped_column(Float, default=0.0)
    created_by_id: Mapped[str | None] = fk("users.id", ondelete="SET NULL", nullable=True, index=False)
    created_at: Mapped[datetime] = created()
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    steps: Mapped[list[IngestionJobStep]] = relationship(
        cascade="all, delete-orphan", order_by="IngestionJobStep.order_index"
    )


class IngestionJobStep(Base):
    __tablename__ = "ingestion_job_steps"
    __table_args__ = (UniqueConstraint("job_id", "stage", name="uq_job_stage"),)

    id: Mapped[str] = pk()
    job_id: Mapped[str] = fk("ingestion_jobs.id")
    order_index: Mapped[int] = mapped_column(Integer, default=0)
    stage: Mapped[str] = mapped_column(String(48))
    status: Mapped[str] = mapped_column(
        String(16), default="pending"
    )  # pending | running | completed | skipped | failed
    message: Mapped[str] = mapped_column(Text, default="")
    data: Mapped[dict[str, Any]] = json_dict()
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


# ========================================================== courses & lessons


class Course(Base):
    """The working copy. Learners read the snapshot of ``published_version``."""

    __tablename__ = "courses"
    __table_args__ = (CheckConstraint(_in("status", COURSE_STATUS), name="ck_course_status"),)

    id: Mapped[str] = pk()
    craft_id: Mapped[str] = fk("crafts.id")
    slug: Mapped[str] = mapped_column(String(120), unique=True, index=True)
    title: Mapped[I18n] = i18n()
    description: Mapped[I18n] = i18n()
    difficulty: Mapped[str] = mapped_column(String(32), default="beginner")
    languages: Mapped[list[Any]] = json_list()
    estimated_minutes: Mapped[int] = mapped_column(Integer, default=0)
    objectives: Mapped[list[Any]] = json_list()  # [I18n]
    safety_notice: Mapped[I18n] = i18n()
    workshop_slug: Mapped[str | None] = mapped_column(String(80), nullable=True)
    status: Mapped[str] = mapped_column(String(24), default="draft", index=True)
    published_version: Mapped[int] = mapped_column(Integer, default=0)
    origin: Mapped[str] = mapped_column(String(24), default="editorial")  # editorial | recording
    source_id: Mapped[str | None] = fk("sources.id", ondelete="SET NULL", nullable=True)
    display_order: Mapped[int] = mapped_column(Integer, default=100)
    created_at: Mapped[datetime] = created()
    updated_at: Mapped[datetime] = touched()

    modules: Mapped[list[CourseModule]] = relationship(
        back_populates="course", order_by="CourseModule.order_index", cascade="all, delete-orphan"
    )


class CourseVersion(Base):
    __tablename__ = "course_versions"
    __table_args__ = (UniqueConstraint("course_id", "version_number", name="uq_course_version"),)

    id: Mapped[str] = pk()
    course_id: Mapped[str] = fk("courses.id")
    version_number: Mapped[int] = mapped_column(Integer)
    snapshot: Mapped[dict[str, Any]] = json_dict()
    change_note: Mapped[str] = mapped_column(String(255), default="")
    created_by_id: Mapped[str | None] = fk("users.id", ondelete="SET NULL", nullable=True, index=False)
    created_at: Mapped[datetime] = created()


class CourseModule(Base):
    __tablename__ = "course_modules"

    id: Mapped[str] = pk()
    course_id: Mapped[str] = fk("courses.id")
    title: Mapped[I18n] = i18n()
    order_index: Mapped[int] = mapped_column(Integer, default=0)

    course: Mapped[Course] = relationship(back_populates="modules")
    lessons: Mapped[list[Lesson]] = relationship(
        back_populates="module", order_by="Lesson.order_index", cascade="all, delete-orphan"
    )


class Lesson(Base):
    __tablename__ = "lessons"

    id: Mapped[str] = pk()
    module_id: Mapped[str] = fk("course_modules.id")
    course_id: Mapped[str] = fk("courses.id")
    slug: Mapped[str] = mapped_column(String(120), default="")
    title: Mapped[I18n] = i18n()
    summary: Mapped[I18n] = i18n()
    blocks: Mapped[list[Any]] = json_list()
    order_index: Mapped[int] = mapped_column(Integer, default=0)
    minutes: Mapped[int] = mapped_column(Integer, default=5)
    video_source_id: Mapped[str | None] = fk("sources.id", ondelete="SET NULL", nullable=True, index=False)
    chapters: Mapped[list[Any]] = json_list()  # [{"title": I18n, "start_seconds": float}]
    workshop_slug: Mapped[str | None] = mapped_column(String(80), nullable=True)
    challenge_id: Mapped[str | None] = mapped_column(String(80), nullable=True)
    skill_slugs: Mapped[list[Any]] = json_list()

    module: Mapped[CourseModule] = relationship(back_populates="lessons")
    citations: Mapped[list[LessonSource]] = relationship(
        cascade="all, delete-orphan", order_by="LessonSource.order_index"
    )


class LessonSource(Base):
    __tablename__ = "lesson_sources"

    id: Mapped[str] = pk()
    lesson_id: Mapped[str] = fk("lessons.id")
    source_id: Mapped[str] = fk("sources.id")
    order_index: Mapped[int] = mapped_column(Integer, default=0)
    start_seconds: Mapped[float | None] = mapped_column(Float, nullable=True)
    end_seconds: Mapped[float | None] = mapped_column(Float, nullable=True)
    note: Mapped[I18n] = i18n()


class LearningPath(Base):
    __tablename__ = "learning_paths"

    id: Mapped[str] = pk()
    craft_id: Mapped[str] = fk("crafts.id")
    slug: Mapped[str] = mapped_column(String(120), unique=True)
    title: Mapped[I18n] = i18n()
    description: Mapped[I18n] = i18n()
    difficulty: Mapped[str] = mapped_column(String(32), default="beginner")
    items: Mapped[list[Any]] = json_list()  # [{"type": "lesson|challenge|quiz", "course": slug, "ref": slug}]
    order_index: Mapped[int] = mapped_column(Integer, default=0)


# ================================================================ assessments


class Quiz(Base):
    __tablename__ = "quizzes"

    id: Mapped[str] = pk()
    course_id: Mapped[str] = fk("courses.id")
    lesson_id: Mapped[str | None] = fk("lessons.id", nullable=True)
    title: Mapped[I18n] = i18n()
    passing_score: Mapped[int] = mapped_column(Integer, default=70)

    questions: Mapped[list[Question]] = relationship(
        back_populates="quiz", order_by="Question.order_index", cascade="all, delete-orphan"
    )


class Question(Base):
    __tablename__ = "questions"
    __table_args__ = (CheckConstraint(_in("question_type", QUESTION_TYPES), name="ck_question_type"),)

    id: Mapped[str] = pk()
    quiz_id: Mapped[str] = fk("quizzes.id")
    question_type: Mapped[str] = mapped_column(String(16), default="single")
    prompt: Mapped[I18n] = i18n()
    explanation: Mapped[I18n] = i18n()
    options: Mapped[list[Any]] = json_list()  # [{"key": str, "label": I18n, "match": I18n?}]
    answer: Mapped[Any] = mapped_column(JSON)
    tolerance: Mapped[float] = mapped_column(Float, default=0.0)
    unit: Mapped[str] = mapped_column(String(16), default="")
    figure: Mapped[str] = mapped_column(String(48), default="")
    skill_id: Mapped[str | None] = fk("skills.id", ondelete="SET NULL", nullable=True, index=False)
    evidence_seconds: Mapped[float | None] = mapped_column(Float, nullable=True)
    origin: Mapped[str] = mapped_column(String(16), default="human")  # human | draft (machine)
    order_index: Mapped[int] = mapped_column(Integer, default=0)

    quiz: Mapped[Quiz] = relationship(back_populates="questions")


class QuizAttempt(Base):
    __tablename__ = "quiz_attempts"

    id: Mapped[str] = pk()
    quiz_id: Mapped[str] = fk("quizzes.id")
    user_id: Mapped[str] = fk("users.id")
    score_percent: Mapped[float] = mapped_column(Float, default=0.0)
    passed: Mapped[bool] = mapped_column(Boolean, default=False)
    total_questions: Mapped[int] = mapped_column(Integer, default=0)
    correct_count: Mapped[int] = mapped_column(Integer, default=0)
    answers: Mapped[list[Any]] = json_list()  # [{"question_id", "answer", "correct"}]
    submitted_at: Mapped[datetime] = created()


# ========================================================== learning progress


class Enrollment(Base):
    __tablename__ = "enrollments"
    __table_args__ = (UniqueConstraint("user_id", "course_id", name="uq_user_course_enrollment"),)

    id: Mapped[str] = pk()
    user_id: Mapped[str] = fk("users.id")
    course_id: Mapped[str] = fk("courses.id")
    progress_percent: Mapped[float] = mapped_column(Float, default=0.0)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    last_lesson_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    enrolled_at: Mapped[datetime] = created()
    last_accessed_at: Mapped[datetime] = created()


class LessonProgress(Base):
    __tablename__ = "lesson_progress"
    __table_args__ = (UniqueConstraint("user_id", "lesson_id", name="uq_user_lesson_progress"),)

    id: Mapped[str] = pk()
    user_id: Mapped[str] = fk("users.id")
    course_id: Mapped[str] = fk("courses.id")
    lesson_id: Mapped[str] = fk("lessons.id")
    completed: Mapped[bool] = mapped_column(Boolean, default=False)
    playback_seconds: Mapped[float] = mapped_column(Float, default=0.0)
    updated_at: Mapped[datetime] = touched()


class SkillEvidence(Base):
    """One proof per learner, skill and exercise; repeating it can only improve it."""

    __tablename__ = "skill_evidence"
    __table_args__ = (UniqueConstraint("user_id", "skill_id", "kind", "ref", name="uq_skill_evidence"),)

    id: Mapped[str] = pk()
    user_id: Mapped[str] = fk("users.id")
    skill_id: Mapped[str] = fk("skills.id")
    kind: Mapped[str] = mapped_column(String(16))  # question | challenge
    ref: Mapped[str] = mapped_column(String(120))
    score: Mapped[float] = mapped_column(Float, default=0.0)  # 0..1, last result
    best: Mapped[float] = mapped_column(Float, default=0.0)
    updated_at: Mapped[datetime] = touched()


class Bookmark(Base):
    __tablename__ = "bookmarks"
    __table_args__ = (UniqueConstraint("user_id", "item_type", "item_id", name="uq_user_bookmark"),)

    id: Mapped[str] = pk()
    user_id: Mapped[str] = fk("users.id")
    item_type: Mapped[str] = mapped_column(String(16))  # craft | course | lesson | workshop
    item_id: Mapped[str] = mapped_column(String(120))
    created_at: Mapped[datetime] = created()


class LearnerNote(Base):
    __tablename__ = "learner_notes"

    id: Mapped[str] = pk()
    user_id: Mapped[str] = fk("users.id")
    lesson_id: Mapped[str] = fk("lessons.id")
    at_seconds: Mapped[float | None] = mapped_column(Float, nullable=True)
    content: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = created()
    updated_at: Mapped[datetime] = touched()


class Achievement(Base):
    __tablename__ = "achievements"
    __table_args__ = (UniqueConstraint("user_id", "code", name="uq_user_achievement"),)

    id: Mapped[str] = pk()
    user_id: Mapped[str] = fk("users.id")
    code: Mapped[str] = mapped_column(String(64))
    earned_at: Mapped[datetime] = created()


# ============================================================ retrieval & tutor


class KnowledgeChunk(Base):
    __tablename__ = "knowledge_chunks"

    id: Mapped[str] = pk()
    source_id: Mapped[str | None] = fk("sources.id", nullable=True)
    craft_id: Mapped[str | None] = fk("crafts.id", nullable=True)
    course_id: Mapped[str | None] = fk("courses.id", nullable=True)
    lesson_id: Mapped[str | None] = fk("lessons.id", nullable=True)
    kind: Mapped[str] = mapped_column(String(16), default="transcript")  # transcript | lesson | craft
    language: Mapped[str] = mapped_column(String(8), default="en", index=True)
    chunk_index: Mapped[int] = mapped_column(Integer, default=0)
    start_seconds: Mapped[float | None] = mapped_column(Float, nullable=True)
    end_seconds: Mapped[float | None] = mapped_column(Float, nullable=True)
    heading: Mapped[str] = mapped_column(String(220), default="")
    content: Mapped[str] = mapped_column(Text)
    embedding: Mapped[bytes | None] = mapped_column(LargeBinary, nullable=True)  # float32, unit length
    embedding_model: Mapped[str] = mapped_column(String(80), default="")
    created_at: Mapped[datetime] = created()


class TutorConversation(Base):
    __tablename__ = "tutor_conversations"

    id: Mapped[str] = pk()
    user_id: Mapped[str] = fk("users.id")
    course_id: Mapped[str | None] = fk("courses.id", ondelete="SET NULL", nullable=True, index=False)
    lesson_id: Mapped[str | None] = fk("lessons.id", ondelete="SET NULL", nullable=True, index=False)
    title: Mapped[str] = mapped_column(String(200), default="")
    created_at: Mapped[datetime] = created()
    updated_at: Mapped[datetime] = touched()


class TutorMessage(Base):
    __tablename__ = "tutor_messages"

    id: Mapped[str] = pk()
    conversation_id: Mapped[str] = fk("tutor_conversations.id")
    role: Mapped[str] = mapped_column(String(16))  # user | assistant
    mode: Mapped[str] = mapped_column(String(24), default="explain")
    content: Mapped[str] = mapped_column(Text)
    citations: Mapped[list[Any]] = json_list()
    grounding: Mapped[str] = mapped_column(String(16), default="")  # grounded | not_found | refused | error
    engine: Mapped[str] = mapped_column(String(80), default="")
    payload: Mapped[dict[str, Any]] = json_dict()  # e.g. the quiz question that was asked
    helpful: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    created_at: Mapped[datetime] = created()


class AIUsageRecord(Base):
    __tablename__ = "ai_usage_records"

    id: Mapped[str] = pk()
    user_id: Mapped[str | None] = fk("users.id", ondelete="SET NULL", nullable=True)
    provider: Mapped[str] = mapped_column(String(64))
    model: Mapped[str] = mapped_column(String(100))
    operation: Mapped[str] = mapped_column(String(48))
    duration_ms: Mapped[int] = mapped_column(Integer, default=0)
    input_tokens: Mapped[int] = mapped_column(Integer, default=0)
    output_tokens: Mapped[int] = mapped_column(Integer, default=0)
    cost_usd: Mapped[float] = mapped_column(Float, default=0.0)
    success: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)


# ================================================================= workshops


class SimulationDefinition(Base):
    __tablename__ = "simulation_definitions"

    id: Mapped[str] = pk()
    craft_id: Mapped[str] = fk("crafts.id")
    slug: Mapped[str] = mapped_column(String(80), unique=True, index=True)
    kind: Mapped[str] = mapped_column(String(24))  # zellige | loom | woodworking | process
    title: Mapped[I18n] = i18n()
    description: Mapped[I18n] = i18n()
    limitation: Mapped[I18n] = i18n()
    # Rules live in content/simulations/<kind>.json, except for "process", whose
    # steps come from a reviewed recording and are stored here.
    config: Mapped[dict[str, Any]] = json_dict()
    challenge_skills: Mapped[dict[str, Any]] = json_dict()  # challenge id -> [skill slug]
    source_id: Mapped[str | None] = fk("sources.id", nullable=True)
    is_published: Mapped[bool] = mapped_column(Boolean, default=True)
    display_order: Mapped[int] = mapped_column(Integer, default=0)

    # the gestures practitioners gave to this bench, once a reviewer has let them in
    given: Mapped[list[GivenGesture]] = relationship(
        primaryjoin="and_(GivenGesture.simulation_id == SimulationDefinition.id, GivenGesture.status == 'approved')",
        order_by="GivenGesture.decided_at",
        viewonly=True,
    )


class GivenGesture(Base):
    """A practitioner's own gesture, for learners to follow: where their hand went, in numbers, and no picture."""

    __tablename__ = "given_gestures"
    __table_args__ = (CheckConstraint(_in("status", GESTURE_STATUS), name="ck_given_gesture_status"),)

    id: Mapped[str] = pk()
    user_id: Mapped[str] = fk("users.id")  # it leaves with the person who gave it
    simulation_id: Mapped[str] = fk("simulation_definitions.id")
    title: Mapped[str] = mapped_column(String(120))
    note: Mapped[str] = mapped_column(Text, default="")
    language: Mapped[str] = mapped_column(String(8), default="fr")
    # the name learners read beside it: empty when the person would rather not be named
    maker: Mapped[str] = mapped_column(String(160), default="")
    counts: Mapped[str] = mapped_column(String(8))  # blow | pass | turn
    trace: Mapped[list[Any]] = json_list()
    # what the engine read in the trace on the day it came: its strokes and their measure
    reading: Mapped[dict[str, Any]] = json_dict()
    status: Mapped[str] = mapped_column(String(24), default="submitted", index=True)
    review_note: Mapped[str] = mapped_column(Text, default="")
    # given from a demonstration account: shown as a sample wherever it appears, never as a practitioner's
    is_sample: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = created()
    updated_at: Mapped[datetime] = touched()
    decided_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class SimulationSession(Base):
    __tablename__ = "simulation_sessions"
    __table_args__ = (UniqueConstraint("user_id", "simulation_id", "challenge_id", name="uq_sim_session"),)

    id: Mapped[str] = pk()
    simulation_id: Mapped[str] = fk("simulation_definitions.id")
    user_id: Mapped[str] = fk("users.id")
    challenge_id: Mapped[str] = mapped_column(String(80))
    state: Mapped[dict[str, Any]] = json_dict()
    last_score: Mapped[float] = mapped_column(Float, default=0.0)
    best_score: Mapped[float] = mapped_column(Float, default=0.0)
    passed: Mapped[bool] = mapped_column(Boolean, default=False)
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    hints_used: Mapped[int] = mapped_column(Integer, default=0)
    last_verdict: Mapped[dict[str, Any]] = json_dict()
    created_at: Mapped[datetime] = created()
    updated_at: Mapped[datetime] = touched()


class WorkshopProject(Base):
    __tablename__ = "workshop_projects"

    id: Mapped[str] = pk()
    user_id: Mapped[str] = fk("users.id")
    simulation_slug: Mapped[str] = mapped_column(String(80), index=True)
    challenge_id: Mapped[str] = mapped_column(String(80), default="free")
    title: Mapped[str] = mapped_column(String(180))
    state: Mapped[dict[str, Any]] = json_dict()
    score: Mapped[float] = mapped_column(Float, default=0.0)  # always computed by the server
    passed: Mapped[bool] = mapped_column(Boolean, default=False)
    is_public: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = created()
    updated_at: Mapped[datetime] = touched()


# ============================================ learning beside a practitioner


class Opening(Base):
    """A practitioner takes learners into their workshop: what is taught there, in which town, on which terms."""

    __tablename__ = "openings"
    __table_args__ = (
        CheckConstraint(_in("status", OPENING_STATUS), name="ck_opening_status"),
        CheckConstraint(_in("pay", PAY), name="ck_opening_pay"),
    )

    id: Mapped[str] = pk()
    user_id: Mapped[str] = fk("users.id")  # it leaves with the person who opened it
    craft_id: Mapped[str] = fk("crafts.id")
    maker: Mapped[str] = mapped_column(String(160))
    # a town, never a street: where the workshop stands is for the practitioner to say, to whom they choose
    city: Mapped[str] = mapped_column(String(80))
    languages: Mapped[list[Any]] = json_list()
    teaches: Mapped[str] = mapped_column(Text)
    asks: Mapped[str] = mapped_column(Text, default="")
    rhythm: Mapped[str] = mapped_column(String(200))
    places: Mapped[int] = mapped_column(Integer, default=1)
    # stipend: the learner is paid | none: nobody pays | fee: the learner pays | agree: to be agreed between them
    pay: Mapped[str] = mapped_column(String(16), default="agree")
    pay_note: Mapped[str] = mapped_column(String(300), default="")
    # read by a reviewer, and by a learner once the practitioner has said yes to them. By nobody else
    contact: Mapped[str] = mapped_column(String(200))
    language: Mapped[str] = mapped_column(String(8), default="fr")
    status: Mapped[str] = mapped_column(String(16), default="submitted", index=True)
    review_note: Mapped[str] = mapped_column(Text, default="")
    # opened from a demonstration account: shown as a sample wherever it appears, never as a practitioner's
    is_sample: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = created()
    updated_at: Mapped[datetime] = touched()
    decided_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class PlaceRequest(Base):
    """A learner asks for a place. Once the practitioner has said yes, the two of them keep a notebook."""

    __tablename__ = "place_requests"
    __table_args__ = (
        UniqueConstraint("opening_id", "user_id", name="uq_place_request"),
        CheckConstraint(_in("status", PLACE_STATUS), name="ck_place_request_status"),
    )

    id: Mapped[str] = pk()
    opening_id: Mapped[str] = fk("openings.id")
    user_id: Mapped[str] = fk("users.id")
    message: Mapped[str] = mapped_column(Text)
    # how the practitioner reaches the learner: told with the yes, not before
    reach: Mapped[str] = mapped_column(String(200))
    status: Mapped[str] = mapped_column(String(16), default="sent", index=True)
    answer: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = created()
    updated_at: Mapped[datetime] = touched()
    decided_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class NotebookEntry(Base):
    """A line of the notebook a practitioner and their learner keep together: a note, a piece shown, a remark under
    it, or a sum one of them says was paid. ATHAR pays nobody: a payment is what both of them say happened."""

    __tablename__ = "notebook_entries"
    __table_args__ = (CheckConstraint(_in("kind", ENTRY_KINDS), name="ck_notebook_entry_kind"),)

    id: Mapped[str] = pk()
    request_id: Mapped[str] = fk("place_requests.id")
    author_id: Mapped[str] = fk("users.id")
    kind: Mapped[str] = mapped_column(String(16))
    text: Mapped[str] = mapped_column(Text, default="")
    # the piece stays its maker's: when they delete it, the line stays without it
    piece_id: Mapped[str | None] = fk("workshop_projects.id", ondelete="SET NULL", nullable=True)
    # a remark stands under the piece it is about
    parent_id: Mapped[str | None] = fk("notebook_entries.id", nullable=True)
    amount: Mapped[int | None] = mapped_column(Integer, nullable=True)  # in hundredths of the currency
    currency: Mapped[str | None] = mapped_column(String(3), nullable=True)
    paid_on: Mapped[str | None] = mapped_column(String(10), nullable=True)  # a day, as 2026-12-29
    payer: Mapped[str | None] = mapped_column(String(16), nullable=True)  # practitioner | learner
    confirmed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = created()


class Report(Base):
    """Somebody tells the reviewers that a place should not be on the list."""

    __tablename__ = "reports"
    __table_args__ = (CheckConstraint(_in("status", REPORT_STATUS), name="ck_report_status"),)

    id: Mapped[str] = pk()
    opening_id: Mapped[str] = fk("openings.id")
    # a report outlives the account it came from: what it says may still matter
    user_id: Mapped[str | None] = fk("users.id", ondelete="SET NULL", nullable=True)
    reason: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(16), default="open", index=True)
    resolution: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = created()
    closed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


# ================================================================ governance


class ContentReview(Base):
    __tablename__ = "content_reviews"
    __table_args__ = (Index("ix_review_subject", "subject_type", "subject_id"),)

    id: Mapped[str] = pk()
    subject_type: Mapped[str] = mapped_column(String(16))  # course | source | nomination | gesture | opening
    subject_id: Mapped[str] = mapped_column(String(36))
    reviewer_id: Mapped[str | None] = fk("users.id", ondelete="SET NULL", nullable=True)
    decision: Mapped[str] = mapped_column(String(24))  # approved | changes_requested | rejected | declined
    checklist: Mapped[dict[str, Any]] = json_dict()
    notes: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = created()


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[str] = pk()
    actor_id: Mapped[str | None] = fk("users.id", ondelete="SET NULL", nullable=True)
    action: Mapped[str] = mapped_column(String(80), index=True)
    entity_type: Mapped[str] = mapped_column(String(64))
    entity_id: Mapped[str | None] = mapped_column(String(120), nullable=True)
    details: Mapped[dict[str, Any]] = json_dict()
    ip_address: Mapped[str | None] = mapped_column(String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)


class PlatformSetting(Base):
    __tablename__ = "platform_settings"

    key: Mapped[str] = mapped_column(String(80), primary_key=True)
    value: Mapped[dict[str, Any]] = json_dict()
    updated_at: Mapped[datetime] = touched()
