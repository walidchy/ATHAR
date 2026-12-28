from __future__ import annotations

import json
from typing import Annotated, Any

from fastapi import APIRouter, HTTPException, Query, Request, status
from pydantic import BaseModel, Field, StringConstraints
from sqlalchemy import func, select

from app.core.clock import aware
from app.core.database import find_or_add
from app.core.deps import CurrentUser, Db, Lang, MaybeUser, limit
from app.core.i18n import pick, pick_all
from app.core.security import clean_text
from app.models.entities import Craft, SimulationDefinition, SimulationSession, Skill, WorkshopProject
from app.services import learning, library, worlds
from app.services.simulations import book, coach, registry

router = APIRouter(tags=["Workshops"])


class AttemptIn(BaseModel):
    challenge_id: Annotated[str, StringConstraints(min_length=1, max_length=80)]
    state: dict[str, Any]
    hints_used: int = Field(default=0, ge=0, le=20)


class DraftIn(BaseModel):
    challenge_id: Annotated[str, StringConstraints(min_length=1, max_length=80)]
    state: dict[str, Any]


class ProjectIn(BaseModel):
    workshop: Annotated[str, StringConstraints(min_length=1, max_length=80)]
    challenge_id: Annotated[str, StringConstraints(min_length=1, max_length=80)] = "free"
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
    state: dict[str, Any]
    is_public: bool = False


class ProjectEdit(BaseModel):
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)] | None = None
    state: dict[str, Any] | None = None
    is_public: bool | None = None


def live(db: Db, slug: str) -> SimulationDefinition:
    sim = db.scalar(select(SimulationDefinition).where(SimulationDefinition.slug == slug))
    if sim is None or not library.bench_open(db, sim):
        raise HTTPException(404, "Workshop not found.")
    return sim


def bounded(state: dict[str, Any]) -> dict[str, Any]:
    if len(json.dumps(state, separators=(",", ":"))) > registry.MAX_STATE_BYTES:
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, "This piece of work is too large to save.")
    return state


def judge(sim: SimulationDefinition, challenge_id: str, state: dict[str, Any], hints: int = 0) -> dict[str, Any]:
    if registry.work(sim, challenge_id) is None:
        raise HTTPException(404, "Challenge not found.")
    try:
        return registry.validate(sim, challenge_id, state, hints)
    except (ValueError, KeyError, TypeError) as exc:
        raise HTTPException(422, f"This piece of work cannot be read: {exc}") from exc


@router.get("/workshops")
def workshops(db: Db, lang: Lang, user: MaybeUser):
    """The benches with their exercises in order, and for a learner where they stand on each."""
    standing = worlds.Standing(db, user)
    return [
        library.workshop_card(sim, lang)
        | {
            "challenges": [
                worlds.exercise_card(sim.slug, c, standing, lang) for c in registry.definition(sim)["challenges"]
            ],
            "book": worlds.book_card(sim, standing, lang),
        }
        for sim in library.published_benches(db)
    ]


@router.get("/workshops/{slug}/models")
def models(slug: str, db: Db, lang: Lang, user: MaybeUser):
    """The pattern book of a bench, plate after plate, with those this learner has already made."""
    sim = live(db, slug)
    plates = registry.plates(sim.kind)
    if not plates:
        raise HTTPException(404, "This bench has no pattern book.")
    standing = worlds.Standing(db, user)
    craft = db.get(Craft, sim.craft_id)
    return library.workshop_card(sim, lang) | {
        "craft": library.craft_card(craft, library.craft_levels(db)[craft.id], lang) if craft else None,
        "cover": book.load(sim.kind)["cover"],
        "families": [
            pick_all(family, lang)
            | {
                "models": [
                    worlds.exercise_card(sim.slug, m, standing, lang) | {"pieces": m["pieces"], "picture": m["picture"]}
                    for m in plates.values()
                    if m["family"] == family["id"]
                ]
            }
            for family in book.load(sim.kind)["families"]
        ],
    }


@router.get("/workshops/{slug}")
def workshop(slug: str, db: Db, lang: Lang, user: MaybeUser, challenge: Annotated[str, Query(max_length=80)] = ""):
    """A bench with its exercises. `challenge` may name a model of its book: only that one comes with the page."""
    sim = live(db, slug)
    data = registry.definition(sim)
    asked = registry.plates(sim.kind).get(challenge)
    standing = worlds.Standing(db, user)
    sessions = {
        exercise: {
            "state": s.state,
            "best_score": s.best_score,
            "passed": s.passed,
            "attempts": s.attempts,
            "hints_used": s.hints_used,
            "kept_at": aware(s.updated_at).isoformat(),
        }
        for (bench, exercise), s in standing.sessions.items()
        if bench == sim.slug
    }
    skills = {s.slug: s for s in db.scalars(select(Skill).where(Skill.craft_id == sim.craft_id))}
    return library.workshop_card(sim, lang) | {
        "definition": pick_all(data, lang),
        "model": pick_all(asked, lang) if asked else None,
        "neighbours": worlds.neighbours(sim, challenge, lang) if asked else None,
        "book": worlds.book_of(sim, standing),
        "sessions": sessions,
        "challenge_skills": {
            ch: [pick_all(skills[s].name, lang) for s in slugs if s in skills]
            for ch, slugs in (sim.challenge_skills or {}).items()
        },
        "source_id": sim.source_id,
        "labels": coach.labels(sim.kind, lang) | coach.labels("gesture", lang),
        "projects": worlds.brief_for(sim.slug, lang),
        "craft": library.craft_card(craft, library.craft_levels(db)[craft.id], lang)
        if (craft := db.get(Craft, sim.craft_id))
        else None,
        "lessons": taught_in(db, sim, lang),
    }


def taught_in(db: Db, sim: SimulationDefinition, lang: str) -> dict[str, dict[str, str]]:
    """For each challenge, the lesson that teaches it."""
    found: dict[str, dict[str, str]] = {}
    for course, snap in library.published_courses(db, sim.craft_id):
        for lesson in (each for m in snap["modules"] for each in m["lessons"]):
            if lesson.get("workshop_slug") == sim.slug and lesson.get("challenge_id"):
                found.setdefault(
                    lesson["challenge_id"],
                    {"title": pick(lesson["title"], lang), "href": f"/learn/{course.slug}/{lesson['slug']}"},
                )
    return found


def _session(db: Db, user_id: str, sim: SimulationDefinition, challenge_id: str) -> SimulationSession:
    key = {"user_id": user_id, "simulation_id": sim.id, "challenge_id": challenge_id}
    return find_or_add(db, SimulationSession, key)


@router.put("/workshops/{slug}/draft")
def save_draft(slug: str, body: DraftIn, user: CurrentUser, db: Db):
    """Autosave, so work can be picked up on another device."""
    sim = live(db, slug)
    if registry.work(sim, body.challenge_id) is None:
        raise HTTPException(404, "Challenge not found.")
    row = _session(db, user.id, sim, body.challenge_id)
    row.state = registry.kept(sim, body.challenge_id, bounded(body.state))
    db.commit()
    # a browser that keeps a copy can tell which of the two is the later one
    return {"saved": True, "kept_at": aware(row.updated_at).isoformat()}


def explain(
    db: Db, sim: SimulationDefinition, challenge_id: str, verdict: dict[str, Any], lang: str, state: dict[str, Any]
) -> dict[str, Any]:
    """The verdict put into words by the coach, with the lesson that teaches this exercise."""
    challenge = registry.work(sim, challenge_id)
    return coach.read(sim.kind, challenge, verdict, lang, state) | {
        "lesson": taught_in(db, sim, lang).get(challenge_id),
        "learn": pick(challenge.get("learn"), lang) if verdict["passed"] else "",
    }


@router.post("/workshops/{slug}/validate")
def validate(slug: str, body: AttemptIn, db: Db, lang: Lang, user: MaybeUser, request: Request):
    """Anyone can have their work checked. Only a signed-in learner keeps the result."""
    limit(request, "validate", 120, 60, subject=user.id if user else None)
    sim = live(db, slug)
    state = bounded(body.state)
    if user is None:
        verdict = judge(sim, body.challenge_id, state, body.hints_used)
        return verdict | {
            "saved": False,
            "earned": [],
            "coach": explain(db, sim, body.challenge_id, verdict, lang, state),
        }
    row = _session(db, user.id, sim, body.challenge_id)
    # hints are remembered here, so reloading the page does not erase them
    row.hints_used = max(row.hints_used, body.hints_used)
    verdict = judge(sim, body.challenge_id, state, row.hints_used)
    row.state = registry.kept(sim, body.challenge_id, state)
    # the strokes of a gesture are read out of its trace, and are forgotten with it
    measured = {k: v for k, v in verdict["report"].items() if k != "strokes"}
    row.last_score, row.last_verdict = verdict["score"], verdict | {"report": measured}
    row.best_score = max(row.best_score, verdict["score"])
    row.passed = row.passed or verdict["passed"]
    row.attempts += 1
    db.flush()
    slugs = (sim.challenge_skills or {}).get(body.challenge_id, [])
    ids = (
        list(db.scalars(select(Skill.id).where(Skill.craft_id == sim.craft_id, Skill.slug.in_(slugs)))) if slugs else []
    )
    learning.add_evidence(
        db,
        user.id,
        ids,
        "challenge",
        f"{sim.slug}:{body.challenge_id}",
        verdict["score"] / 100 if verdict["passed"] else min(0.6, verdict["score"] / 100),
    )
    earned = learning.award(db, user)
    db.commit()
    return verdict | {
        "saved": True,
        "best_score": row.best_score,
        "attempts": row.attempts,
        "kept_at": aware(row.updated_at).isoformat(),
        "earned": earned,
        "coach": explain(db, sim, body.challenge_id, verdict, lang, state),
    }


@router.post("/workshops/{slug}/coach")
def coach_me(slug: str, body: AttemptIn, db: Db, lang: Lang, user: MaybeUser, request: Request):
    """The engine's verdict on this exact work, put into words. Nothing is recorded: asking is free."""
    limit(request, "coach", 120, 60, subject=user.id if user else None)
    sim = live(db, slug)
    state = bounded(body.state)
    verdict = judge(sim, body.challenge_id, state, body.hints_used)
    return explain(db, sim, body.challenge_id, verdict, lang, state) | {"verdict": verdict}


# ------------------------------------------------------------------ projects


def _own(db: Db, user: CurrentUser, project_id: str) -> WorkshopProject:
    row = db.get(WorkshopProject, project_id)
    if row is None or row.user_id != user.id:
        raise HTTPException(404, "Project not found.")
    return row


@router.get("/projects")
def projects(user: CurrentUser, db: Db, lang: Lang):
    names = learning.benches(db, lang)
    rows = db.scalars(
        select(WorkshopProject).where(WorkshopProject.user_id == user.id).order_by(WorkshopProject.updated_at.desc())
    )
    return [learning.piece_card(p, names, True) for p in rows]


@router.post("/projects", status_code=status.HTTP_201_CREATED)
def create_project(body: ProjectIn, user: CurrentUser, db: Db, lang: Lang):
    if (
        db.scalar(select(func.count()).select_from(WorkshopProject).where(WorkshopProject.user_id == user.id)) or 0
    ) >= 200:
        raise HTTPException(409, "Too many projects.")
    sim = live(db, body.workshop)
    if registry.by_hand(sim, body.challenge_id):
        raise HTTPException(422, "A gesture leaves no piece to keep.")
    verdict = judge(sim, body.challenge_id, bounded(body.state))
    row = WorkshopProject(
        user_id=user.id,
        simulation_slug=sim.slug,
        challenge_id=body.challenge_id,
        title=clean_text(body.title, 120),
        state=body.state,
        score=verdict["score"],
        passed=verdict["passed"],
        is_public=body.is_public,
    )
    db.add(row)
    db.commit()
    return learning.piece_card(row, learning.benches(db, lang), True)


@router.get("/projects/{project_id}")
def project(project_id: str, user: CurrentUser, db: Db, lang: Lang):
    return learning.piece_card(_own(db, user, project_id), learning.benches(db, lang), True)


@router.patch("/projects/{project_id}")
def edit_project(project_id: str, body: ProjectEdit, user: CurrentUser, db: Db, lang: Lang):
    row = _own(db, user, project_id)
    if body.title is not None:
        row.title = clean_text(body.title, 120)
    if body.is_public is not None:
        row.is_public = body.is_public
    if body.state is not None:
        verdict = judge(live(db, row.simulation_slug), row.challenge_id, bounded(body.state))
        row.state, row.score, row.passed = body.state, verdict["score"], verdict["passed"]
    db.commit()
    return learning.piece_card(row, learning.benches(db, lang), True)


@router.delete("/projects/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(project_id: str, user: CurrentUser, db: Db):
    db.delete(_own(db, user, project_id))
    db.commit()
