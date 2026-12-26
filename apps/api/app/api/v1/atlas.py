from __future__ import annotations

from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Request, status
from pydantic import BaseModel, StringConstraints
from sqlalchemy import select

from app.core.deps import Db, Lang, MaybeUser, audit, limit
from app.core.security import clean_text, validate_external_url
from app.models.entities import Craft, CraftNomination
from app.services import library, worlds

router = APIRouter(tags=["Atlas"])


class NominationIn(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=160)]
    place: Annotated[str, StringConstraints(strip_whitespace=True, max_length=160)] = ""
    description: Annotated[str, StringConstraints(strip_whitespace=True, min_length=20, max_length=3000)]
    relation: Literal["practitioner", "family", "witness", "research"] = "witness"
    evidence_url: str = ""
    language: Literal["en", "fr", "ar"] = "fr"


def published_craft(db: Db, slug: str) -> Craft:
    craft = db.scalar(select(Craft).where(Craft.slug == slug, Craft.is_published.is_(True)))
    if craft is None:
        raise HTTPException(404, "Craft not found.")
    return craft


@router.get("/atlas")
def atlas(db: Db, lang: Lang):
    return library.atlas(db, lang)


@router.get("/crafts/{slug}")
def craft(slug: str, db: Db, lang: Lang):
    return library.craft_detail(db, published_craft(db, slug), lang)


@router.get("/crafts/{slug}/world")
def world(slug: str, db: Db, lang: Lang, user: MaybeUser):
    """The craft as a place to learn, with this learner's standing in it when signed in."""
    return worlds.world(db, published_craft(db, slug), lang, user)


@router.get("/crafts/{slug}/graph")
def graph(slug: str, db: Db, lang: Lang):
    return library.knowledge_graph(db, published_craft(db, slug), lang)


@router.post("/nominations", status_code=status.HTTP_201_CREATED)
def nominate(body: NominationIn, request: Request, db: Db, user: MaybeUser):
    limit(request, "nominate", 5, 3600)
    if body.evidence_url:
        ok, reason = validate_external_url(body.evidence_url)
        if not ok:
            raise HTTPException(422, reason)
    row = CraftNomination(
        name=clean_text(body.name, 160),
        place=clean_text(body.place, 160),
        description=clean_text(body.description, 3000),
        relation=body.relation,
        evidence_url=body.evidence_url.strip(),
        language=body.language,
        submitted_by_id=user.id if user else None,
    )
    db.add(row)
    db.flush()
    audit(db, "nomination.created", "nomination", row.id, user, request)
    db.commit()
    return {"id": row.id, "status": row.status}
