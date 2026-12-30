"""A practitioner gives a gesture of their own for learners to follow.

What is given is the path of a hand, as numbers: the device that filmed it kept the picture. A reviewer looks at it
before any learner does, and the person who gave it takes it back whenever they like.
"""

from __future__ import annotations

import math
from typing import Annotated, Any, Literal

from fastapi import APIRouter, HTTPException, Request, status
from pydantic import BaseModel, StringConstraints, model_validator
from sqlalchemy import select

from app.core.clock import aware, utcnow
from app.core.deps import CurrentUser, Db, Lang, Reviewer, audit, limit
from app.core.i18n import pick
from app.core.security import clean_text
from app.models.entities import ContentReview, Craft, GivenGesture, Role, SimulationDefinition, User
from app.services import library
from app.services.simulations import example, gesture
from app.services.simulations.registry import ENGINES

router = APIRouter(tags=["Gestures"])

Counts = Literal["blow", "pass", "turn"]
#: A person's shelf of gestures is not a place to store traces without end.
MOST_EACH = 30
#: Enough points to draw the line a hand followed.
PATH_POINTS = 240


class ReadIn(BaseModel):
    counts: Counts
    trace: list[Any]


class GestureIn(ReadIn):
    workshop: str
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)]
    note: Annotated[str, StringConstraints(strip_whitespace=True, max_length=600)] = ""
    language: Literal["en", "fr", "ar"] = "fr"
    # empty: the gesture is shown without a name
    maker: Annotated[str, StringConstraints(strip_whitespace=True, max_length=160)] = ""
    own: bool
    agreed: bool

    @model_validator(mode="after")
    def _consented(self) -> GestureIn:
        if not self.own:
            raise ValueError("Only the hand that made a gesture can give it.")
        if not self.agreed:
            raise ValueError("A gesture is shown to learners only with the agreement of the person who made it.")
        return self


class DecisionIn(BaseModel):
    decision: Literal["approved", "declined"]
    note: Annotated[str, StringConstraints(strip_whitespace=True, max_length=3000)] = ""


def _read(body: ReadIn) -> tuple[gesture.Trace, dict[str, Any]]:
    try:
        trace = gesture.parse_state({"trace": body.trace})
    except ValueError as exc:
        raise HTTPException(422, f"This gesture cannot be read: {exc}") from exc
    return trace, example.read(trace, body.counts)


def _found(reading: dict[str, Any]) -> dict[str, Any]:
    """What a practitioner is told about their own gesture, before and after they give it."""
    measure = reading["measure"]
    return {
        "count": len(reading["strokes"]),
        "beat": measure.get("beat"),
        "length": measure.get("length"),
        "seen": reading["seen"],
        "strokes": reading["strokes"][: example.MOST],
    }


def _card(db: Db, row: GivenGesture, lang: str) -> dict[str, Any]:
    sim = db.get(SimulationDefinition, row.simulation_id)
    return _found(row.reading) | {
        "id": row.id,
        "workshop": sim.slug,
        "workshop_title": pick(sim.title, lang),
        "title": row.title,
        "note": row.note,
        "language": row.language,
        "maker": row.maker,
        "counts": row.counts,
        "status": row.status,
        "is_sample": row.is_sample,
        "review_note": row.review_note,
        "created_at": aware(row.created_at),
        "decided_at": aware(row.decided_at) if row.decided_at else None,
        # where learners find it, for as long as it is shown
        "exercise": example.PREFIX + row.id if row.status == "approved" and library.bench_open(db, sim) else None,
    }


def _path(trace: list[Any]) -> list[list[float]]:
    """Where the hand went, thinned out: its line can be drawn from this, the gesture cannot be made again."""
    step = max(1, math.ceil(len(trace) / PATH_POINTS))
    return [[point[1], point[2]] for point in trace[::step]]


def _own(row: GivenGesture, reviewer: User) -> bool:
    """Nobody lets their own gesture in. An administrator may, so that a small team is never stuck."""
    return row.user_id == reviewer.id and not reviewer.has_role("admin")


def _mine(db: Db, user: User, gesture_id: str) -> GivenGesture:
    row = db.get(GivenGesture, gesture_id)
    if row is None or row.user_id != user.id:
        raise HTTPException(404, "Gesture not found.")
    return row


@router.get("/gestures/form")
def form(db: Db, lang: Lang):
    """Where a gesture can be given, and how many movements make one."""
    benches = [sim for sim in library.published_benches(db) if sim.kind in ENGINES]
    crafts = {sim.id: db.get(Craft, sim.craft_id) for sim in benches}
    return {
        "workshops": [
            {
                "slug": sim.slug,
                "title": pick(sim.title, lang),
                "environment": library.environment(crafts[sim.id], lang) if crafts[sim.id] else None,
            }
            for sim in benches
        ],
        "fewest": example.FEWEST,
        "most": example.MOST,
    }


@router.post("/gestures/read")
def read(body: ReadIn, request: Request, user: CurrentUser):
    """What the engine finds in a gesture, before its maker decides to give it. Nothing is kept."""
    limit(request, "gesture-read", 60, 60, subject=user.id)
    trace, reading = _read(body)
    return _found(reading) | {"problem": example.lacking(trace, reading)}


@router.get("/gestures")
def mine(user: CurrentUser, db: Db, lang: Lang):
    rows = db.scalars(
        select(GivenGesture).where(GivenGesture.user_id == user.id).order_by(GivenGesture.created_at.desc())
    )
    return [_card(db, row, lang) for row in rows]


@router.post("/gestures", status_code=status.HTTP_201_CREATED)
def give(body: GestureIn, user: CurrentUser, db: Db, lang: Lang, request: Request):
    limit(request, "gesture-give", 20, 3600, subject=user.id)
    sim = db.scalar(select(SimulationDefinition).where(SimulationDefinition.slug == body.workshop))
    # a bench cut from a recording asks for an order, not for a movement
    if sim is None or sim.kind not in ENGINES or not library.bench_open(db, sim):
        raise HTTPException(404, "Workshop not found.")
    held = db.scalars(select(GivenGesture.id).where(GivenGesture.user_id == user.id)).all()
    if len(held) >= MOST_EACH:
        raise HTTPException(409, "Too many gestures. Delete one to give another.")
    trace, reading = _read(body)
    problem = example.lacking(trace, reading)
    if problem:
        raise HTTPException(422, detail={"message": "This gesture cannot be followed yet.", "problem": problem})
    row = GivenGesture(
        user_id=user.id,
        simulation_id=sim.id,
        title=clean_text(body.title, 120),
        note=clean_text(body.note, 600),
        language=body.language,
        maker=clean_text(body.maker, 160),
        counts=body.counts,
        trace=[list(point) for point in trace],
        reading=reading,
        is_sample=bool(user.is_demo),
    )
    db.add(row)
    # whoever gives one is a contributor from then on, as with a recording
    if not user.has_role("artisan"):
        user.roles.append(db.scalars(select(Role).where(Role.name == "artisan")).one())
    db.flush()
    audit(db, "gesture.given", "gesture", row.id, user, request, workshop=sim.slug, own=True, agreed=True)
    db.commit()
    return _card(db, row, lang)


@router.get("/gestures/{gesture_id}")
def detail(gesture_id: str, user: CurrentUser, db: Db, lang: Lang):
    row = _mine(db, user, gesture_id)
    return _card(db, row, lang) | {"trace": row.trace}


@router.post("/gestures/{gesture_id}/withdraw")
def withdraw(gesture_id: str, user: CurrentUser, db: Db, lang: Lang, request: Request):
    """It leaves the bench at once, and stays with the person who gave it."""
    row = _mine(db, user, gesture_id)
    if row.status in ("submitted", "approved"):
        row.status = "withdrawn"
        audit(db, "gesture.withdrawn", "gesture", row.id, user, request)
        db.commit()
    return _card(db, row, lang)


@router.delete("/gestures/{gesture_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove(gesture_id: str, user: CurrentUser, db: Db, request: Request):
    row = _mine(db, user, gesture_id)
    audit(db, "gesture.deleted", "gesture", row.id, user, request)
    db.delete(row)
    db.commit()


# ------------------------------------------------------------------- review


def waiting(db: Db, lang: str, reviewer: User) -> list[dict[str, Any]]:
    """The gestures a reviewer has not decided on, oldest first, with who gave each and the line the hand followed."""
    rows = db.scalars(select(GivenGesture).where(GivenGesture.status == "submitted").order_by(GivenGesture.created_at))
    return [
        _card(db, row, lang)
        | {"contributor": db.get(User, row.user_id).full_name, "path": _path(row.trace), "own": _own(row, reviewer)}
        for row in rows
    ]


@router.post("/review/gestures/{gesture_id}/decision")
def decide(gesture_id: str, body: DecisionIn, db: Db, lang: Lang, reviewer: Reviewer, request: Request):
    row = db.get(GivenGesture, gesture_id)
    if row is None or row.status != "submitted":
        raise HTTPException(404, "Gesture not found.")
    if _own(row, reviewer):
        raise HTTPException(403, "Someone else has to look at your own gesture.")
    row.status, row.review_note, row.decided_at = body.decision, clean_text(body.note, 3000), utcnow()
    db.add(
        ContentReview(
            subject_type="gesture",
            subject_id=row.id,
            reviewer_id=reviewer.id,
            decision=body.decision,
            notes=row.review_note,
        )
    )
    audit(db, f"gesture.{body.decision}", "gesture", row.id, reviewer, request)
    db.commit()
    return _card(db, row, lang)
