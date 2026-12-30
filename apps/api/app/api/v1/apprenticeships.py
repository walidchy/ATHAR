"""Learning beside a practitioner: a place is opened, read by a reviewer, and shown to everybody.

ATHAR introduces two people. It is no party to what they agree, it employs nobody and no money goes through it. A
reviewer reads a place before anybody else does, and how to reach a practitioner is kept out of what everybody reads.
"""

from __future__ import annotations

import re
from typing import Annotated, Any, Literal, get_args

from fastapi import APIRouter, HTTPException, Request, status
from pydantic import BaseModel, Field, StringConstraints, model_validator
from sqlalchemy import func, select

from app.core.clock import aware, utcnow
from app.core.deps import CurrentUser, Db, Lang, MaybeUser, Reviewer, audit, limit
from app.core.i18n import pick
from app.core.security import clean_text
from app.models.entities import (
    ContentReview,
    Craft,
    GivenGesture,
    Opening,
    PlaceRequest,
    Role,
    SimulationDefinition,
    Source,
    User,
)
from app.services import library
from app.services.simulations import example

router = APIRouter(tags=["Apprenticeships"])

#: The languages a workshop is taught in: Darija and Tamazight first, as in most of them.
Spoken = Literal["ary", "zgh", "ar", "fr", "en", "es"]
Pay = Literal["stipend", "none", "fee", "agree"]
#: A workshop is not a school: a practitioner follows a few learners at a time.
MOST_PLACES = 12
#: Places one account keeps open or waiting for a reviewer.
MOST_OPEN = 3

#: A telephone number, a mailbox or a site, in a text everybody reads.
_CONTACT = re.compile(r"@|https?://|www\.|(?:\d[\s.\-/]?){8,}")
#: A day written in figures has as many of them as a short telephone number, and is none.
_DAY = re.compile(r"(^|[^\d/.\-])(?:\d{1,2}[/.\-]\d{1,2}[/.\-]\d{2,4}|\d{4}[/.\-]\d{1,2}[/.\-]\d{1,2})(?![/.\-]?\d)")
#: What everybody reads of a place. How to reach its practitioner is not among them.
PUBLIC = ("maker", "city", "teaches", "asks", "rhythm", "pay_note")


def words(least: int, most: int):
    return Annotated[str, StringConstraints(strip_whitespace=True, min_length=least, max_length=most)]


class OpeningIn(BaseModel):
    craft: str
    maker: words(2, 160)
    city: words(2, 80)
    languages: list[Spoken] = Field(min_length=1, max_length=len(get_args(Spoken)))
    teaches: words(40, 1500)
    asks: words(0, 800) = ""
    rhythm: words(4, 200)
    places: int = Field(ge=1, le=MOST_PLACES)
    pay: Pay
    pay_note: words(0, 300) = ""
    contact: words(5, 200)
    language: Literal["en", "fr", "ar"] = "fr"
    own: bool
    agreed: bool

    @model_validator(mode="after")
    def _consented(self) -> OpeningIn:
        if not self.own:
            raise ValueError("Only the person who would teach can open a place.")
        if not self.agreed:
            raise ValueError("A place is shown to everybody only with the agreement of the person who opens it.")
        return self


class DecisionIn(BaseModel):
    decision: Literal["approved", "declined"]
    note: words(0, 3000) = ""


def tells_reach(text: str) -> bool:
    """Does this text say how to reach somebody? A reviewer reads every place too: this only catches it sooner."""
    return bool(_CONTACT.search(_DAY.sub(r"\1 ", text)))


def refuse(code: int, message: str, problem: str, **more: Any) -> HTTPException:
    """A refusal the page can word in the visitor's language: `problem` names it."""
    return HTTPException(code, detail={"message": message, "problem": problem} | more)


# -------------------------------------------------------------------- places


def _taken(db: Db, opening_id: str) -> int:
    return db.scalar(
        select(func.count())
        .select_from(PlaceRequest)
        .where(PlaceRequest.opening_id == opening_id, PlaceRequest.status == "accepted")
    )


def _shared(db: Db, opening_id: str) -> bool:
    """Somebody learns or has learned there: their notebook is theirs too, so the place is closed and not deleted."""
    return bool(
        db.scalar(
            select(func.count())
            .select_from(PlaceRequest)
            .where(PlaceRequest.opening_id == opening_id, PlaceRequest.status.in_(("accepted", "ended")))
        )
    )


def _shown(row: Opening, craft: Craft | None) -> bool:
    """Read by everybody, and taking requests."""
    return row.status == "approved" and bool(craft and craft.is_published)


def _staff(user: User | None) -> bool:
    return bool(user and user.has_role("reviewer", "admin"))


def _card(db: Db, row: Opening, lang: str, private: bool = False) -> dict[str, Any]:
    """A place as everybody reads it. `private` adds what its practitioner and the reviewers see."""
    craft = db.get(Craft, row.craft_id)
    card = {
        "id": row.id,
        "craft": {"slug": craft.slug, "name": pick(craft.name, lang)},
        "environment": library.environment(craft, lang),
        "maker": row.maker,
        "city": row.city,
        "languages": row.languages,
        "teaches": row.teaches,
        "asks": row.asks,
        "rhythm": row.rhythm,
        "places": row.places,
        "left": max(0, row.places - _taken(db, row.id)),
        "pay": row.pay,
        "pay_note": row.pay_note,
        "language": row.language,
        "status": row.status,
        "is_sample": row.is_sample,
        "shown": _shown(row, craft),
        "created_at": aware(row.created_at),
        "decided_at": aware(row.decided_at) if row.decided_at else None,
    }
    if private:
        card |= {"contact": row.contact, "review_note": row.review_note, "shared": _shared(db, row.id)}
    return card


def _place(db: Db, opening_id: str) -> Opening:
    row = db.get(Opening, opening_id)
    if row is None:
        raise HTTPException(404, "Place not found.")
    return row


def _answer_no(db: Db, row: Opening) -> None:
    """A place that takes nobody any more leaves no request waiting for an answer that cannot come."""
    for asked in db.scalars(
        select(PlaceRequest).where(PlaceRequest.opening_id == row.id, PlaceRequest.status == "sent")
    ):
        asked.status, asked.decided_at = "declined", utcnow()


def _mine(db: Db, user: User, opening_id: str) -> Opening:
    row = _place(db, opening_id)
    if row.user_id != user.id:
        raise HTTPException(404, "Place not found.")
    return row


def _works(db: Db, row: Opening, lang: str) -> dict[str, Any]:
    """What this practitioner has already handed down on ATHAR: their recorded lessons, and their gestures."""
    recordings = set(db.scalars(select(Source.id).where(Source.created_by_id == row.user_id)))
    lessons = [
        {"slug": course.slug, "title": pick(course.title, lang)}
        for course, _ in library.published_courses(db)
        if course.source_id in recordings
    ]
    gestures = []
    for given in db.scalars(
        select(GivenGesture)
        .where(GivenGesture.user_id == row.user_id, GivenGesture.status == "approved")
        .order_by(GivenGesture.decided_at)
    ):
        sim = db.get(SimulationDefinition, given.simulation_id)
        if library.bench_open(db, sim):
            gestures.append(
                {
                    "title": given.title,
                    "language": given.language,
                    "workshop": sim.slug,
                    "exercise": example.PREFIX + given.id,
                }
            )
    return {"lessons": lessons, "gestures": gestures}


@router.get("/apprenticeships/form")
def form(db: Db, lang: Lang):
    """What a place is made of: the crafts of the atlas, the languages taught in, the ways of paying."""
    crafts = db.scalars(select(Craft).where(Craft.is_published.is_(True)).order_by(Craft.display_order, Craft.slug))
    return {
        "crafts": [{"slug": craft.slug, "name": pick(craft.name, lang)} for craft in crafts],
        "languages": list(get_args(Spoken)),
        "pays": list(get_args(Pay)),
        "most_places": MOST_PLACES,
    }


@router.get("/apprenticeships")
def places(db: Db, lang: Lang, craft: str = ""):
    """The places a reviewer has let in, newest first, and the crafts they are in."""
    rows = db.scalars(
        select(Opening)
        .join(Craft, Craft.id == Opening.craft_id)
        .where(Opening.status == "approved", Craft.is_published.is_(True))
        .order_by(Opening.decided_at.desc())
    )
    cards = [_card(db, row, lang) for row in rows]
    crafts: dict[str, dict[str, Any]] = {}
    for card in cards:
        crafts.setdefault(card["craft"]["slug"], card["craft"] | {"count": 0})["count"] += 1
    return {
        "openings": [card for card in cards if not craft or card["craft"]["slug"] == craft],
        "crafts": sorted(crafts.values(), key=lambda c: c["name"]),
    }


@router.get("/apprenticeships/mine")
def mine(user: CurrentUser, db: Db, lang: Lang):
    """What this person opened, newest first."""
    opened = db.scalars(select(Opening).where(Opening.user_id == user.id).order_by(Opening.created_at.desc()))
    return {"openings": [_card(db, row, lang, private=True) for row in opened]}


@router.post("/apprenticeships", status_code=status.HTTP_201_CREATED)
def open_place(body: OpeningIn, user: CurrentUser, db: Db, lang: Lang, request: Request):
    limit(request, "place-open", 10, 3600, subject=user.id)
    craft = db.scalar(select(Craft).where(Craft.slug == body.craft, Craft.is_published.is_(True)))
    if craft is None:
        raise HTTPException(404, "Craft not found.")
    if len(set(body.languages)) != len(body.languages):
        raise HTTPException(422, "A language is named twice.")
    for field in PUBLIC:
        if tells_reach(getattr(body, field)):
            raise refuse(422, "A telephone number or an address belongs in the field for it.", "contact", field=field)
    held = db.scalar(
        select(func.count())
        .select_from(Opening)
        .where(Opening.user_id == user.id, Opening.status.in_(("submitted", "approved")))
    )
    if held >= MOST_OPEN:
        raise refuse(409, "Too many places. Close one to open another.", "many")
    row = Opening(
        user_id=user.id,
        craft_id=craft.id,
        maker=clean_text(body.maker, 160),
        city=clean_text(body.city, 80),
        languages=list(body.languages),
        teaches=clean_text(body.teaches, 1500),
        asks=clean_text(body.asks, 800),
        rhythm=clean_text(body.rhythm, 200),
        places=body.places,
        pay=body.pay,
        pay_note=clean_text(body.pay_note, 300),
        contact=clean_text(body.contact, 200),
        language=body.language,
        is_sample=bool(user.is_demo),
    )
    db.add(row)
    # whoever teaches is a contributor from then on, as with a recording
    if not user.has_role("artisan"):
        user.roles.append(db.scalars(select(Role).where(Role.name == "artisan")).one())
    db.flush()
    audit(db, "place.opened", "opening", row.id, user, request, craft=craft.slug, own=True, agreed=True)
    db.commit()
    return _card(db, row, lang, private=True)


# ------------------------------------------------- a place, by its address
# after the routes above: "form" and "mine" are not places


@router.get("/apprenticeships/{opening_id}")
def place(opening_id: str, db: Db, lang: Lang, user: MaybeUser):
    row = _place(db, opening_id)
    own = bool(user and row.user_id == user.id)
    if not (own or _staff(user) or _shown(row, db.get(Craft, row.craft_id))):
        raise HTTPException(404, "Place not found.")
    return _card(db, row, lang, private=own) | {
        "own": own,
        "works": _works(db, row, lang),
    }


@router.post("/apprenticeships/{opening_id}/close")
def close(opening_id: str, user: CurrentUser, db: Db, lang: Lang, request: Request):
    """No more requests. Those who already learn there go on, and those still waiting are told no."""
    row = _mine(db, user, opening_id)
    if row.status in ("submitted", "approved"):
        row.status = "closed"
        _answer_no(db, row)
        audit(db, "place.closed", "opening", row.id, user, request)
        db.commit()
    return _card(db, row, lang, private=True)


# -------------------------------------------------------------------- review


def _own(row: Opening, reviewer: User) -> bool:
    """Nobody lets their own place in. An administrator may, so that a small team is never stuck."""
    return row.user_id == reviewer.id and not reviewer.has_role("admin")


def waiting(db: Db, lang: str, reviewer: User) -> list[dict[str, Any]]:
    """The places nobody has read yet, oldest first, with the account each came from."""
    rows = db.scalars(select(Opening).where(Opening.status == "submitted").order_by(Opening.created_at))
    return [
        _card(db, row, lang, private=True)
        | {"contributor": db.get(User, row.user_id).full_name, "own": _own(row, reviewer)}
        for row in rows
    ]


@router.post("/review/openings/{opening_id}/decision")
def decide(opening_id: str, body: DecisionIn, db: Db, lang: Lang, reviewer: Reviewer, request: Request):
    row = db.get(Opening, opening_id)
    if row is None or row.status != "submitted":
        raise HTTPException(404, "Place not found.")
    if _own(row, reviewer):
        raise HTTPException(403, "Someone else has to look at your own place.")
    row.status, row.review_note, row.decided_at = body.decision, clean_text(body.note, 3000), utcnow()
    if body.decision == "declined":
        _answer_no(db, row)
    db.add(
        ContentReview(
            subject_type="opening",
            subject_id=row.id,
            reviewer_id=reviewer.id,
            decision=body.decision,
            notes=row.review_note,
        )
    )
    audit(db, f"place.{body.decision}", "opening", row.id, reviewer, request)
    db.commit()
    return _card(db, row, lang, private=True)
