"""Learning beside a practitioner: a place is opened, asked for, given, and followed in a notebook.

ATHAR introduces two people and keeps what they write to each other. It is no party to what they agree, it employs
nobody and no money goes through it: a payment in a notebook is something one of them says happened, and the other
confirms. A reviewer reads a place before anybody else does, and how to reach a practitioner is told to the learners
that practitioner has said yes to, and to nobody else.
"""

from __future__ import annotations

import re
from datetime import date, timedelta
from decimal import Decimal
from typing import Annotated, Any, Literal, get_args

from fastapi import APIRouter, HTTPException, Request, status
from pydantic import BaseModel, Field, StringConstraints, model_validator
from sqlalchemy import func, select

from app.core.clock import aware, utcnow
from app.core.config import get_settings
from app.core.deps import CurrentUser, Db, Lang, MaybeUser, Reviewer, audit, limit
from app.core.i18n import pick
from app.core.mailer import deliver_later, queue_mail
from app.core.security import clean_text
from app.models.entities import (
    ContentReview,
    Craft,
    GivenGesture,
    NotebookEntry,
    Opening,
    PlaceRequest,
    Report,
    Role,
    SimulationDefinition,
    Source,
    User,
    WorkshopProject,
)
from app.services import library
from app.services.learning import benches, piece_card
from app.services.simulations import example

router = APIRouter(tags=["Apprenticeships"])

#: The languages a workshop is taught in: Darija and Tamazight first, as in most of them.
Spoken = Literal["ary", "zgh", "ar", "fr", "en", "es"]
Pay = Literal["stipend", "none", "fee", "agree"]
Currency = Literal["MAD", "EUR", "USD"]
#: A workshop is not a school: a practitioner follows a few learners at a time.
MOST_PLACES = 12
#: Places one account keeps open or waiting for a reviewer.
MOST_OPEN = 3
#: Requests a learner may have waiting for an answer.
MOST_WAITING = 5
#: A notebook is kept by two people over months, not filled by a program.
MOST_ENTRIES = 600
#: How far back a payment may be written down.
OLDEST_PAYMENT = timedelta(days=366 * 3)

#: A telephone number, a mailbox or a site, in a text everybody reads.
_CONTACT = re.compile(r"@|https?://|www\.|(?:\d[\s.\-/]?){8,}")
#: A day written in figures has as many of them as a short telephone number, and is none.
_DAY = re.compile(r"(^|[^\d/.\-])(?:\d{1,2}[/.\-]\d{1,2}[/.\-]\d{2,4}|\d{4}[/.\-]\d{1,2}[/.\-]\d{1,2})(?![/.\-]?\d)")
#: What everybody reads of a place. How to reach its practitioner is not among them.
PUBLIC = ("maker", "city", "teaches", "asks", "rhythm", "pay_note")

MAIL = {
    "asked": {
        "en": (
            "Somebody asks for a place in your workshop",
            "A learner wrote to you on ATHAR. Read what they say, then answer yes or no:",
        ),
        "fr": (
            "Quelqu'un demande une place dans votre atelier",
            "Un apprenant vous a écrit sur ATHAR. Lisez sa demande, puis répondez oui ou non :",
        ),
        "ar": ("أحدهم يطلب مكاناً في ورشتك", "كتب إليك متعلّم على أثر. اقرأ طلبه ثم أجب بنعم أو لا:"),
    },
    "answered": {
        "en": ("An answer to your request on ATHAR", "The practitioner you wrote to has answered. Read it here:"),
        "fr": (
            "Une réponse à votre demande sur ATHAR",
            "Le praticien à qui vous avez écrit a répondu. Lisez sa réponse ici :",
        ),
        "ar": ("جواب على طلبك في أثر", "أجاب الحِرفيّ الذي كتبت إليه. اقرأ جوابه هنا:"),
    },
}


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


class AskIn(BaseModel):
    message: words(40, 1500)
    reach: words(5, 200)
    adult: bool


class AnswerIn(BaseModel):
    decision: Literal["accepted", "declined"]
    answer: words(0, 800) = ""


class EntryIn(BaseModel):
    kind: Literal["note", "piece", "remark", "payment"]
    text: words(0, 1500) = ""
    piece_id: str | None = None
    parent_id: str | None = None
    amount: Decimal | None = Field(default=None, gt=0, le=1_000_000, decimal_places=2)
    currency: Currency | None = None
    paid_on: date | None = None
    payer: Literal["practitioner", "learner"] | None = None


class ReportIn(BaseModel):
    reason: words(20, 1500)


class DecisionIn(BaseModel):
    decision: Literal["approved", "declined"]
    note: words(0, 3000) = ""


class ReportDecisionIn(BaseModel):
    decision: Literal["dismissed", "upheld"]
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


def _tell(db: Db, user: User | None, about: str, path: str) -> str | None:
    """Queue a mail that says something waits, and where. What was written stays on ATHAR."""
    # a demonstration account has no mailbox behind it
    if user is None or user.is_demo or not user.is_active:
        return None
    lang = user.preferred_language if user.preferred_language in MAIL[about] else "en"
    subject, body = MAIL[about][lang]
    link = f"{get_settings().frontend_url.rstrip('/')}{path}"
    return queue_mail(db, user.email, subject, f"{body}\n\n{link}\n").id


@router.get("/apprenticeships/form")
def form(db: Db, lang: Lang):
    """What a place is made of: the crafts of the atlas, the languages taught in, the ways of paying."""
    crafts = db.scalars(select(Craft).where(Craft.is_published.is_(True)).order_by(Craft.display_order, Craft.slug))
    return {
        "crafts": [{"slug": craft.slug, "name": pick(craft.name, lang)} for craft in crafts],
        "languages": list(get_args(Spoken)),
        "pays": list(get_args(Pay)),
        "currencies": list(get_args(Currency)),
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
    """What this person opened, what they were asked, and what they asked for themselves."""
    opened = db.scalars(select(Opening).where(Opening.user_id == user.id).order_by(Opening.created_at.desc())).all()
    received = db.scalars(
        select(PlaceRequest)
        .where(PlaceRequest.opening_id.in_([row.id for row in opened]))
        .order_by(PlaceRequest.created_at.desc())
    ).all()
    sent = db.scalars(
        select(PlaceRequest).where(PlaceRequest.user_id == user.id).order_by(PlaceRequest.created_at.desc())
    )
    waiting = {row.id: sum(1 for r in received if r.opening_id == row.id and r.status == "sent") for row in opened}
    return {
        "openings": [_card(db, row, lang, private=True) | {"waiting": waiting[row.id]} for row in opened],
        "received": [_request(db, row, user, lang) for row in received],
        "sent": [_request(db, row, user, lang) for row in sent],
    }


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
        .where(Opening.user_id == user.id, Opening.status.in_(("submitted", "approved", "suspended")))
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


# ------------------------------------------------------------------ requests


def _request(db: Db, row: PlaceRequest, viewer: User, lang: str) -> dict[str, Any]:
    """A request as one of its two people reads it. Each learns how to reach the other once the answer is yes."""
    opening = db.get(Opening, row.opening_id)
    asker = row.user_id == viewer.id
    together = row.status in ("accepted", "ended")
    return {
        "id": row.id,
        "status": row.status,
        "role": "learner" if asker else "practitioner",
        "learner": db.get(User, row.user_id).full_name,
        "message": row.message,
        "answer": row.answer,
        "created_at": aware(row.created_at),
        "decided_at": aware(row.decided_at) if row.decided_at else None,
        "ended_at": aware(row.ended_at) if row.ended_at else None,
        "opening": _card(db, opening, lang),
        # what the asker wrote of themselves is theirs to read again; the practitioner gets it with their yes
        "reach": row.reach if asker or together else None,
        "contact": opening.contact if together else None,
    }


def _between(db: Db, user: User, request_id: str) -> tuple[PlaceRequest, Opening]:
    """A request, for one of the two people it is between. Nobody else learns that it exists."""
    row = db.get(PlaceRequest, request_id)
    opening = db.get(Opening, row.opening_id) if row else None
    if row is None or user.id not in (row.user_id, opening.user_id):
        raise HTTPException(404, "Request not found.")
    return row, opening


@router.post("/apprenticeships/{opening_id}/requests", status_code=status.HTTP_201_CREATED)
def ask(opening_id: str, body: AskIn, user: CurrentUser, db: Db, lang: Lang, request: Request):
    limit(request, "place-ask", 10, 3600, subject=user.id)
    opening = _place(db, opening_id)
    if not _shown(opening, db.get(Craft, opening.craft_id)):
        raise HTTPException(404, "Place not found.")
    if opening.user_id == user.id:
        raise refuse(409, "This place is your own.", "own")
    # ATHAR cannot check an age. It asks, keeps the answer, and tells practitioners that it was only asked
    if not body.adult:
        raise refuse(422, "For now a place can only be asked for by an adult.", "adult")
    row = db.scalar(select(PlaceRequest).where(PlaceRequest.opening_id == opening.id, PlaceRequest.user_id == user.id))
    if row is not None and row.status != "withdrawn":
        raise refuse(409, "You have already asked for this place.", "asked")
    if opening.places - _taken(db, opening.id) <= 0:
        raise refuse(409, "Every place is taken.", "full")
    waiting = db.scalar(
        select(func.count())
        .select_from(PlaceRequest)
        .where(PlaceRequest.user_id == user.id, PlaceRequest.status == "sent")
    )
    if waiting >= MOST_WAITING:
        raise refuse(409, "Too many requests are waiting for an answer.", "many")
    message, reach = clean_text(body.message, 1500), clean_text(body.reach, 200)
    if row is None:
        row = PlaceRequest(opening_id=opening.id, user_id=user.id, message=message, reach=reach)
        db.add(row)
    else:
        # taken back, then asked again: the same request, written anew
        row.message, row.reach, row.status, row.created_at = message, reach, "sent", utcnow()
    db.flush()
    audit(db, "place.asked", "place_request", row.id, user, request, adult=True)
    mail = _tell(db, db.get(User, opening.user_id), "asked", f"/apprenticeships/{opening.id}")
    db.commit()
    if mail:
        deliver_later(mail)
    return _request(db, row, user, lang)


@router.get("/apprenticeships/requests/{request_id}")
def notebook(request_id: str, user: CurrentUser, db: Db, lang: Lang):
    """A request with, once the answer was yes, the notebook its two people keep."""
    row, _ = _between(db, user, request_id)
    together = row.status in ("accepted", "ended")
    entries = (
        db.scalars(
            select(NotebookEntry).where(NotebookEntry.request_id == row.id).order_by(NotebookEntry.created_at)
        ).all()
        if together
        else []
    )
    names = benches(db, lang) if any(entry.piece_id for entry in entries) else {}
    return _request(db, row, user, lang) | {
        "entries": [_entry(db, entry, row, user, names) for entry in entries],
        "paid": _paid(entries),
        # the learner's kept pieces, to choose one to show
        "pieces": [
            {"id": piece.id, "title": piece.title}
            for piece in db.scalars(
                select(WorkshopProject)
                .where(WorkshopProject.user_id == user.id)
                .order_by(WorkshopProject.created_at.desc())
            )
        ]
        if together and row.user_id == user.id
        else [],
    }


@router.post("/apprenticeships/requests/{request_id}/answer")
def answer(request_id: str, body: AnswerIn, user: CurrentUser, db: Db, lang: Lang, request: Request):
    row, opening = _between(db, user, request_id)
    if opening.user_id != user.id:
        raise HTTPException(403, "Only the practitioner answers a request.")
    if row.status != "sent":
        raise refuse(409, "This request was already answered or taken back.", "settled")
    if body.decision == "accepted":
        if opening.status != "approved":
            raise refuse(409, "This place is not open.", "closed")
        if opening.places - _taken(db, opening.id) <= 0:
            raise refuse(409, "Every place is taken.", "full")
    row.status, row.answer, row.decided_at = body.decision, clean_text(body.answer, 800), utcnow()
    audit(db, f"place.{body.decision}", "place_request", row.id, user, request)
    mail = _tell(db, db.get(User, row.user_id), "answered", f"/apprenticeships/notebook/{row.id}")
    db.commit()
    if mail:
        deliver_later(mail)
    return _request(db, row, user, lang)


@router.post("/apprenticeships/requests/{request_id}/withdraw")
def withdraw(request_id: str, user: CurrentUser, db: Db, lang: Lang, request: Request):
    row, _ = _between(db, user, request_id)
    if row.user_id != user.id:
        raise HTTPException(403, "Only the person who asked takes a request back.")
    if row.status == "sent":
        row.status = "withdrawn"
        audit(db, "place.withdrawn", "place_request", row.id, user, request)
        db.commit()
    return _request(db, row, user, lang)


@router.post("/apprenticeships/requests/{request_id}/end")
def end(request_id: str, user: CurrentUser, db: Db, lang: Lang, request: Request):
    """Either of the two ends it. The notebook stays, to be read, and the place is free again."""
    row, _ = _between(db, user, request_id)
    if row.status == "accepted":
        row.status, row.ended_at = "ended", utcnow()
        audit(db, "place.ended", "place_request", row.id, user, request)
        db.commit()
    return _request(db, row, user, lang)


# ------------------------------------------------------------------ notebook


def _entry(
    db: Db, row: NotebookEntry, between: PlaceRequest, viewer: User, names: dict[str, dict[str, Any]]
) -> dict[str, Any]:
    piece = db.get(WorkshopProject, row.piece_id) if row.piece_id else None
    return {
        "id": row.id,
        "kind": row.kind,
        "by": "learner" if row.author_id == between.user_id else "practitioner",
        "mine": row.author_id == viewer.id,
        "text": row.text,
        "parent": row.parent_id,
        # the work itself, so that the practitioner sees it without the learner making it public
        "piece": piece_card(piece, names, full=True) if piece else None,
        "amount": row.amount / 100 if row.amount is not None else None,
        "currency": row.currency,
        "paid_on": row.paid_on,
        "payer": row.payer,
        "confirmed_at": aware(row.confirmed_at) if row.confirmed_at else None,
        "created_at": aware(row.created_at),
    }


def _paid(entries: list[NotebookEntry]) -> list[dict[str, Any]]:
    """What the two of them say was paid, by whom and in which money: what both agree on, and what only one said."""
    sums: dict[tuple[str, str], dict[str, int]] = {}
    for entry in entries:
        if entry.kind == "payment":
            held = sums.setdefault((entry.currency, entry.payer), {"agreed": 0, "said": 0})
            held["agreed" if entry.confirmed_at else "said"] += entry.amount
    return [
        {"currency": currency, "payer": payer, "agreed": held["agreed"] / 100, "said": held["said"] / 100}
        for (currency, payer), held in sorted(sums.items())
    ]


@router.post("/apprenticeships/requests/{request_id}/entries", status_code=status.HTTP_201_CREATED)
def write(request_id: str, body: EntryIn, user: CurrentUser, db: Db, lang: Lang, request: Request):
    limit(request, "notebook-write", 60, 3600, subject=user.id)
    row, _ = _between(db, user, request_id)
    if row.status != "accepted":
        raise refuse(409, "This notebook is closed.", "closed")
    count = db.scalar(select(func.count()).select_from(NotebookEntry).where(NotebookEntry.request_id == row.id))
    if count >= MOST_ENTRIES:
        raise refuse(409, "This notebook is full.", "many")
    learner = row.user_id == user.id
    entry = NotebookEntry(request_id=row.id, author_id=user.id, kind=body.kind, text=clean_text(body.text, 1500))
    if body.kind in ("note", "remark") and not entry.text:
        raise HTTPException(422, "There is nothing written.")
    if body.kind == "piece":
        piece = db.get(WorkshopProject, body.piece_id) if body.piece_id else None
        # a piece is shown by the person who made it, and by nobody else
        if not learner or piece is None or piece.user_id != user.id:
            raise HTTPException(404, "Piece not found.")
        entry.piece_id = piece.id
    if body.kind == "remark":
        parent = db.get(NotebookEntry, body.parent_id) if body.parent_id else None
        if parent is None or parent.request_id != row.id or parent.kind != "piece":
            raise HTTPException(404, "Piece not found.")
        entry.parent_id = parent.id
    if body.kind == "payment":
        if body.amount is None or body.currency is None or body.paid_on is None or body.payer is None:
            raise HTTPException(422, "A payment says how much, in which money, on which day and by whom.")
        today = utcnow().date()
        # a day ahead, for the person who writes from further east than the server
        if not today - OLDEST_PAYMENT <= body.paid_on <= today + timedelta(days=1):
            raise refuse(422, "That day cannot be right.", "day")
        entry.amount, entry.currency = int(body.amount * 100), body.currency
        entry.paid_on, entry.payer = body.paid_on.isoformat(), body.payer
    db.add(entry)
    db.flush()
    audit(db, f"notebook.{body.kind}", "notebook_entry", entry.id, user, request)
    db.commit()
    return _entry(db, entry, row, user, benches(db, lang) if entry.piece_id else {})


def _line(db: Db, user: User, entry_id: str) -> tuple[NotebookEntry, PlaceRequest]:
    entry = db.get(NotebookEntry, entry_id)
    if entry is None:
        raise HTTPException(404, "Entry not found.")
    row, _ = _between(db, user, entry.request_id)
    return entry, row


@router.post("/apprenticeships/entries/{entry_id}/confirm")
def confirm(entry_id: str, user: CurrentUser, db: Db, lang: Lang, request: Request):
    """The other person says that the payment written down did happen."""
    entry, row = _line(db, user, entry_id)
    if entry.kind != "payment":
        raise HTTPException(404, "Entry not found.")
    if entry.author_id == user.id:
        raise HTTPException(403, "A payment is confirmed by the other person.")
    if entry.confirmed_at is None:
        entry.confirmed_at = utcnow()
        audit(db, "notebook.confirmed", "notebook_entry", entry.id, user, request)
        db.commit()
    return _entry(db, entry, row, user, {})


@router.delete("/apprenticeships/entries/{entry_id}", status_code=status.HTTP_204_NO_CONTENT)
def erase(entry_id: str, user: CurrentUser, db: Db, request: Request):
    entry, _ = _line(db, user, entry_id)
    if entry.author_id != user.id:
        raise HTTPException(403, "Only the person who wrote a line takes it out.")
    if entry.confirmed_at is not None:
        raise refuse(409, "Both of you have agreed on this payment.", "agreed")
    answered = db.scalar(
        select(func.count())
        .select_from(NotebookEntry)
        .where(NotebookEntry.parent_id == entry.id, NotebookEntry.author_id != user.id)
    )
    if answered:
        raise refuse(409, "The other person has written under this piece.", "answered")
    audit(db, "notebook.erased", "notebook_entry", entry.id, user, request)
    db.delete(entry)
    db.commit()


# ------------------------------------------------- a place, by its address
# after the routes above: "form", "mine", "requests" and "entries" are not places


@router.get("/apprenticeships/{opening_id}")
def place(opening_id: str, db: Db, lang: Lang, user: MaybeUser):
    row = _place(db, opening_id)
    own = bool(user and row.user_id == user.id)
    if not (own or _staff(user) or _shown(row, db.get(Craft, row.craft_id))):
        raise HTTPException(404, "Place not found.")
    asked = (
        db.scalar(select(PlaceRequest).where(PlaceRequest.opening_id == row.id, PlaceRequest.user_id == user.id))
        if user and not own
        else None
    )
    told = bool(
        user
        and db.scalar(
            select(Report.id).where(Report.opening_id == row.id, Report.user_id == user.id, Report.status == "open")
        )
    )
    return _card(db, row, lang, private=own) | {
        "own": own,
        "works": _works(db, row, lang),
        "request": _request(db, asked, user, lang) if asked else None,
        "reported": told,
    }


@router.post("/apprenticeships/{opening_id}/close")
def close(opening_id: str, user: CurrentUser, db: Db, lang: Lang, request: Request):
    """No more requests. Those who already learn there go on, and those still waiting are told no."""
    row = _mine(db, user, opening_id)
    if row.status in ("submitted", "approved", "suspended"):
        row.status = "closed"
        _answer_no(db, row)
        audit(db, "place.closed", "opening", row.id, user, request)
        db.commit()
    return _card(db, row, lang, private=True)


@router.delete("/apprenticeships/{opening_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove(opening_id: str, user: CurrentUser, db: Db, request: Request):
    row = _mine(db, user, opening_id)
    # a notebook belongs to two people: one of them does not delete it on the way
    if _shared(db, row.id):
        raise refuse(409, "Somebody learns or has learned here. Close the place instead.", "shared")
    audit(db, "place.deleted", "opening", row.id, user, request)
    db.delete(row)
    db.commit()


@router.post("/apprenticeships/{opening_id}/reports", status_code=status.HTTP_201_CREATED)
def report(opening_id: str, body: ReportIn, user: CurrentUser, db: Db, request: Request):
    limit(request, "place-report", 5, 3600, subject=user.id)
    row = _place(db, opening_id)
    asked = db.scalar(select(PlaceRequest.id).where(PlaceRequest.opening_id == row.id, PlaceRequest.user_id == user.id))
    # whoever can read a place can report it, and so can a learner of a place that has since been closed
    if row.user_id == user.id or not (asked or _shown(row, db.get(Craft, row.craft_id))):
        raise HTTPException(404, "Place not found.")
    if db.scalar(
        select(Report.id).where(Report.opening_id == row.id, Report.user_id == user.id, Report.status == "open")
    ):
        raise refuse(409, "The reviewers already have your report.", "reported")
    told = Report(opening_id=row.id, user_id=user.id, reason=clean_text(body.reason, 1500))
    db.add(told)
    db.flush()
    audit(db, "place.reported", "opening", row.id, user, request, report=told.id)
    db.commit()
    return {"id": told.id}


# -------------------------------------------------------------------- review


def _own(row: Opening, reviewer: User) -> bool:
    """Nobody lets their own place in. An administrator may, so that a small team is never stuck."""
    return row.user_id == reviewer.id and not reviewer.has_role("admin")


def waiting(db: Db, lang: str, reviewer: User) -> list[dict[str, Any]]:
    """The places a reviewer has to decide on, oldest first, with the account each came from: those nobody has read
    yet, then those taken off the list after a report, which are put back or refused for good."""
    rows = [
        row
        for state in ("submitted", "suspended")
        for row in db.scalars(select(Opening).where(Opening.status == state).order_by(Opening.created_at))
    ]
    return [
        _card(db, row, lang, private=True)
        | {"contributor": db.get(User, row.user_id).full_name, "own": _own(row, reviewer)}
        for row in rows
    ]


def reported(db: Db, lang: str, reviewer: User) -> list[dict[str, Any]]:
    """What people told the reviewers about a place, oldest first."""
    rows = db.scalars(select(Report).where(Report.status == "open").order_by(Report.created_at))
    cards = []
    for row in rows:
        opening = db.get(Opening, row.opening_id)
        teller = db.get(User, row.user_id) if row.user_id else None
        cards.append(
            {
                "id": row.id,
                "reason": row.reason,
                "created_at": aware(row.created_at),
                # an account that was deleted since leaves its report behind, without a name
                "reporter": teller.full_name if teller else None,
                "opening": _card(db, opening, lang, private=True),
                "contributor": db.get(User, opening.user_id).full_name,
                "own": _own(opening, reviewer),
            }
        )
    return cards


@router.post("/review/openings/{opening_id}/decision")
def decide(opening_id: str, body: DecisionIn, db: Db, lang: Lang, reviewer: Reviewer, request: Request):
    row = db.get(Opening, opening_id)
    # a place taken off the list after a report can be let in again, or refused for good
    if row is None or row.status not in ("submitted", "suspended"):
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


@router.post("/review/reports/{report_id}/decision")
def settle(report_id: str, body: ReportDecisionIn, db: Db, lang: Lang, reviewer: Reviewer, request: Request):
    """A report is put aside, or upheld: the place then leaves the list until a reviewer lets it in again."""
    told = db.get(Report, report_id)
    if told is None or told.status != "open":
        raise HTTPException(404, "Report not found.")
    row = db.get(Opening, told.opening_id)
    if _own(row, reviewer):
        raise HTTPException(403, "Someone else has to look at a report about your own place.")
    told.status, told.resolution, told.closed_at = body.decision, clean_text(body.note, 3000), utcnow()
    if body.decision == "upheld" and row.status in ("submitted", "approved"):
        row.status, row.review_note, row.decided_at = "suspended", told.resolution, utcnow()
    audit(db, f"report.{body.decision}", "opening", row.id, reviewer, request, report=told.id)
    db.commit()
    return _card(db, row, lang, private=True)
