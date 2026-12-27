from __future__ import annotations

from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Request, status
from pydantic import BaseModel, StringConstraints
from sqlalchemy import select

from app.core.clock import aware
from app.core.deps import Admin, Db, Lang, Reviewer, audit
from app.core.i18n import pick
from app.core.security import clean_text
from app.models.entities import (
    CRAFT_FAMILIES,
    ContentReview,
    Course,
    Craft,
    CraftNomination,
    Question,
    Quiz,
    SimulationDefinition,
    Skill,
    Source,
    User,
)
from app.services import contributions, library
from app.services.graph import rebuild_graph
from app.services.publishing import REVIEWER_CHECKLIST, has_unpublished_changes, publish, readiness, usable
from app.services.retrieval.index import forget_source, index_course, index_craft

router = APIRouter(prefix="/review", tags=["Review"])
Notes = Annotated[str, StringConstraints(strip_whitespace=True, max_length=3000)]


class DecisionIn(BaseModel):
    decision: Literal["approved", "changes_requested", "rejected"]
    checklist: dict[str, bool] = {}
    notes: Notes = ""


class ReopenIn(BaseModel):
    notes: Notes = ""


class NominationDecision(BaseModel):
    decision: Literal["accepted", "declined"]
    note: Notes = ""
    family: str | None = None


def _course(db: Db, course_id: str) -> Course:
    course = db.get(Course, course_id)
    if course is None:
        raise HTTPException(404, "Course not found.")
    return course


def _card(db: Db, course: Course, lang: str) -> dict:
    source = db.get(Source, course.source_id) if course.source_id else None
    author = db.get(User, source.created_by_id) if source and source.created_by_id else None
    craft = db.get(Craft, course.craft_id)
    return {
        "id": course.id,
        "slug": course.slug,
        "title": pick(course.title, lang),
        "status": course.status,
        "origin": course.origin,
        "version": course.published_version,
        "updated_at": aware(course.updated_at),
        "craft": pick(craft.name, lang) if craft else "",
        "craft_slug": craft.slug if craft else None,
        # a lesson cannot be published under a craft the atlas does not show yet
        "craft_published": bool(craft and craft.is_published),
        "source_id": course.source_id,
        "kind": source.kind if source else None,
        "contributor": author.full_name if author else None,
        "checks": readiness(db, course),
    }


def _own(source: Source | None, reviewer: User) -> bool:
    """Nobody reviews their own recording. An administrator may, so that a small team is never stuck."""
    return source is not None and source.created_by_id == reviewer.id and not reviewer.has_role("admin")


def _option(option: dict, lang: str) -> dict:
    """One choice of a question, in the reader's language. A matching question carries its other half."""
    shown = {"key": option["key"], "label": pick(option["label"], lang)}
    if option.get("match"):
        shown["match"] = pick(option["match"], lang)
    return shown


def _can_restore(course: Course, source: Source | None) -> bool:
    """A lesson taken offline comes back as it was published. One that was refused or withdrawn never does."""
    return course.status == "archived" and bool(course.published_version) and (source is None or usable(source))


def _decided(db: Db, lang: str, limit: int = 10) -> list[dict]:
    """The lessons a decision was last taken on, newest first: the way back to one that is published."""
    last: dict[str, ContentReview] = {}
    for review in db.scalars(
        select(ContentReview)
        .where(ContentReview.subject_type == "course")
        .order_by(ContentReview.created_at.desc())
        .limit(limit * 6)
    ):
        last.setdefault(review.subject_id, review)
        if len(last) == limit:
            break
    out = []
    for course_id, review in last.items():
        course = db.get(Course, course_id)
        # a lesson sent again after changes is waiting: it is in the queue, not here
        if course is None or course.status == "review_required":
            continue
        out.append(_card(db, course, lang) | {"decision": review.decision, "decided_at": aware(review.created_at)})
    return out


@router.get("/queue")
def queue(db: Db, lang: Lang, _: Reviewer):
    waiting = db.scalars(select(Course).where(Course.status == "review_required").order_by(Course.updated_at))
    nominations = db.scalars(
        select(CraftNomination).where(CraftNomination.status == "pending").order_by(CraftNomination.created_at)
    )
    return {
        "courses": [_card(db, c, lang) for c in waiting],
        "nominations": [
            {
                "id": n.id,
                "name": n.name,
                "place": n.place,
                "description": n.description,
                "relation": n.relation,
                "evidence_url": n.evidence_url,
                "language": n.language,
                "has_recording": n.craft_id is not None,
                "created_at": aware(n.created_at),
            }
            for n in nominations
        ],
        "decided": _decided(db, lang),
        "checklist": list(REVIEWER_CHECKLIST),
        "families": list(CRAFT_FAMILIES),
    }


@router.get("/courses/{course_id}")
def course(course_id: str, db: Db, lang: Lang, reviewer: Reviewer):
    row = _course(db, course_id)
    source = db.get(Source, row.source_id) if row.source_id else None
    history = db.scalars(
        select(ContentReview)
        .where(ContentReview.subject_type == "course", ContentReview.subject_id == row.id)
        .order_by(ContentReview.created_at.desc())
    )
    questions = db.scalars(
        select(Question)
        .join(Quiz, Quiz.id == Question.quiz_id)
        .where(Quiz.course_id == row.id)
        .order_by(Question.order_index)
    )
    return _card(db, row, lang) | {
        "description": pick(row.description, lang),
        "languages": row.languages,
        "unpublished_changes": has_unpublished_changes(db, row),
        "is_yours": _own(source, reviewer),
        "can_restore": _can_restore(row, source),
        "checklist": list(REVIEWER_CHECKLIST),
        "lessons": [
            {
                "id": each.id,
                "slug": each.slug,
                "title": pick(each.title, lang),
                "blocks": library.lesson_blocks(each.blocks, lang),
            }
            for m in row.modules
            for each in m.lessons
        ],
        "questions": [
            {
                "id": q.id,
                "type": q.question_type,
                "prompt": pick(q.prompt, lang),
                "answer": q.answer,
                "unit": q.unit,
                "origin": q.origin,
                "evidence_seconds": q.evidence_seconds,
                "options": [_option(o, lang) for o in q.options],
            }
            for q in questions
        ],
        "recording": contributions.studio(db, source)
        if source and source.kind in ("video", "audio", "transcript")
        else None,
        "history": [
            {"decision": r.decision, "notes": r.notes, "checklist": r.checklist, "at": aware(r.created_at)}
            for r in history
        ],
    }


@router.post("/courses/{course_id}/decision")
def decide(course_id: str, body: DecisionIn, db: Db, reviewer: Reviewer, request: Request):
    row = _course(db, course_id)
    if row.status != "review_required":
        raise HTTPException(409, "This lesson is not waiting for a review.")
    source = db.get(Source, row.source_id) if row.source_id else None
    if _own(source, reviewer):
        raise HTTPException(403, "Someone else has to review your own recording.")
    if body.decision == "approved":
        failed = [c["id"] for c in readiness(db, row) if not c["ok"]]
        unchecked = [k for k in REVIEWER_CHECKLIST if not body.checklist.get(k)]
        craft = db.get(Craft, row.craft_id)
        if craft is not None and not craft.is_published:
            failed.append("craft_not_in_atlas")
        if failed or unchecked:
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                detail={"message": "This lesson cannot be published yet.", "failed": failed, "unchecked": unchecked},
            )
        if source is not None:
            source.review_status = "approved"
            for bench in db.scalars(select(SimulationDefinition).where(SimulationDefinition.source_id == source.id)):
                bench.is_published = True
            for skill in db.scalars(select(Skill).where(Skill.slug == f"follow-{source.id[:8]}")):
                skill.review_status = "approved"
        db.flush()
        version = publish(db, row, reviewer, body.notes)
        if craft is not None:
            rebuild_graph(db, craft)
    else:
        row.status = "changes_requested" if body.decision == "changes_requested" else "archived"
        if source is not None and body.decision == "rejected":
            source.review_status = "rejected"
        version = row.published_version
    db.add(
        ContentReview(
            subject_type="course",
            subject_id=row.id,
            reviewer_id=reviewer.id,
            decision=body.decision,
            checklist={k: bool(body.checklist.get(k)) for k in REVIEWER_CHECKLIST},
            notes=clean_text(body.notes, 3000),
        )
    )
    audit(db, f"course.{body.decision}", "course", row.id, reviewer, request, version=version)
    db.commit()
    return {"status": row.status, "version": version}


@router.post("/courses/{course_id}/reopen")
def reopen(course_id: str, db: Db, reviewer: Reviewer, request: Request, body: ReopenIn | None = None):
    """Send a published recording back to its author. It goes offline until it is reviewed again."""
    row = _course(db, course_id)
    if row.status != "published" or not row.source_id:
        raise HTTPException(409, "Only a published recording can be sent back.")
    source = db.get(Source, row.source_id)
    row.status = "changes_requested"
    index_course(db, row)
    if source is not None:
        source.review_status = "pending"
        forget_source(db, source.id)
        for bench in db.scalars(select(SimulationDefinition).where(SimulationDefinition.source_id == source.id)):
            bench.is_published = False
    db.add(
        ContentReview(
            subject_type="course",
            subject_id=row.id,
            reviewer_id=reviewer.id,
            decision="changes_requested",
            # what its author reads on the workbench: the reviewer's own words when there are any
            notes=clean_text(body.notes if body else "", 3000) or "Reopened after publication.",
        )
    )
    audit(db, "course.reopened", "course", row.id, reviewer, request)
    db.commit()
    return {"status": row.status}


@router.post("/courses/{course_id}/archive")
def archive(course_id: str, db: Db, admin: Admin, request: Request):
    row = _course(db, course_id)
    row.status = "archived"
    index_course(db, row)
    audit(db, "course.archived", "course", row.id, admin, request)
    db.commit()
    return {"status": row.status}


@router.post("/courses/{course_id}/restore")
def restore(course_id: str, db: Db, admin: Admin, request: Request):
    """Put back online, as it was published, a lesson an administrator took offline."""
    row = _course(db, course_id)
    if not _can_restore(row, db.get(Source, row.source_id) if row.source_id else None):
        raise HTTPException(409, "Only a lesson that was published and then taken offline can be put back.")
    row.status = "published"
    index_course(db, row)
    audit(db, "course.restored", "course", row.id, admin, request, version=row.published_version)
    db.commit()
    return {"status": row.status, "version": row.published_version}


@router.post("/nominations/{nomination_id}/decision")
def decide_nomination(nomination_id: str, body: NominationDecision, db: Db, reviewer: Reviewer, request: Request):
    row = db.get(CraftNomination, nomination_id)
    if row is None or row.status != "pending":
        raise HTTPException(404, "Nomination not found.")
    row.status, row.reviewer_note = body.decision, clean_text(body.note, 3000)
    craft = db.get(Craft, row.craft_id) if row.craft_id else None
    if body.decision == "accepted":
        if body.family not in CRAFT_FAMILIES:
            raise HTTPException(422, "Choose the family this craft belongs to.")
        if craft is None:
            base = (
                "".join(ch if ch.isascii() and ch.isalnum() else "-" for ch in row.name.lower()).strip("-")[:40]
                or "craft"
            )
            slug, n = f"community-{base}", 1
            while db.scalar(select(Craft.id).where(Craft.slug == slug)):
                n += 1
                slug = f"community-{base}-{n}"
            craft = Craft(
                slug=slug,
                name={row.language: row.name},
                place={row.language: row.place} if row.place else {},
                risk="at_risk",
                origin="community",
                display_order=900,
            )
            db.add(craft)
        # the description is one person's account: it is kept as an open question, not printed as fact
        craft.family, craft.is_published, craft.summary = body.family, True, {}
        craft.open_questions = [{row.language: row.description[:400]}] if len(row.description) > 40 else []
        db.flush()
        row.craft_id = craft.id
        index_craft(db, craft)
        rebuild_graph(db, craft)
    db.add(
        ContentReview(
            subject_type="nomination",
            subject_id=row.id,
            reviewer_id=reviewer.id,
            decision=body.decision,
            notes=row.reviewer_note,
        )
    )
    audit(db, f"nomination.{body.decision}", "nomination", row.id, reviewer, request)
    db.commit()
    return {"status": row.status, "craft_slug": craft.slug if craft and body.decision == "accepted" else None}
