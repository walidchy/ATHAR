"""Read models: what the public pages show, in one language."""

from __future__ import annotations

import json
from collections import Counter, defaultdict
from functools import lru_cache
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import content_root
from app.core.i18n import pick, pick_all, served
from app.models.entities import (
    Course,
    Craft,
    KnowledgeEntity,
    KnowledgeRelationship,
    MediaAsset,
    PlatformSetting,
    Quiz,
    SimulationDefinition,
    Skill,
    Source,
)
from app.services import films
from app.services.publishing import current_snapshot, usable

# How much of a craft is on the wall. Always counted, never typed in.
LEVELS = ("named", "sourced", "recorded", "taught")


@lru_cache(maxsize=1)
def lexicon() -> dict[str, Any]:
    return json.loads((content_root() / "lexicon" / "craft_terms.json").read_text(encoding="utf-8"))


@lru_cache(maxsize=1)
def lexicon_terms() -> dict[str, dict[str, Any]]:
    return {t["id"]: t for t in lexicon()["terms"]}


@lru_cache(maxsize=1)
def _environments() -> dict[str, Any]:
    return json.loads((content_root() / "atlas" / "environments.json").read_text(encoding="utf-8"))


def environment(craft: Craft, lang: str) -> dict[str, Any]:
    """The workshop a craft is shown in: its family's, with the craft's own touches on top."""
    data = _environments()
    spec = {**data["families"].get(craft.family, data["families"]["clay"]), **data["crafts"].get(craft.slug, {})}
    return pick_all(spec, lang) | {"key": craft.slug if craft.slug in data["crafts"] else craft.family}


def term_names(ids: list[str], lang: str) -> list[dict[str, str]]:
    known = lexicon_terms()
    return [{"id": i, "name": pick(known[i]["names"], lang)} for i in ids if i in known]


def craft_levels(db: Session) -> dict[str, int]:
    taught = set(db.scalars(select(Course.craft_id).where(Course.status == "published", Course.published_version > 0)))
    practised = set(
        db.scalars(select(SimulationDefinition.craft_id).where(SimulationDefinition.is_published.is_(True)))
    )
    recorded = set(
        db.scalars(
            select(Source.craft_id).where(
                Source.kind.in_(("video", "audio")),
                Source.review_status == "approved",
                Source.allow_publication.is_(True),
            )
        )
    )
    levels = {}
    for craft_id, facts in db.execute(select(Craft.id, Craft.facts)):
        if craft_id in taught and craft_id in practised:
            levels[craft_id] = 3
        elif craft_id in recorded or craft_id in taught:
            levels[craft_id] = 2
        else:
            levels[craft_id] = 1 if facts else 0
    return levels


def craft_card(craft: Craft, level: int, lang: str, film_count: int = 0) -> dict[str, Any]:
    return {
        "id": craft.id,
        "slug": craft.slug,
        "name": pick(craft.name, lang),
        "native_name": pick(craft.name, "ar"),
        "summary": pick(craft.summary, lang),
        "family": craft.family,
        "risk": craft.risk,
        "level": LEVELS[level],
        "place": pick(craft.place, lang),
        "latitude": craft.latitude,
        "longitude": craft.longitude,
        "programme_year": craft.programme_year,
        "is_flagship": craft.is_flagship,
        "origin": craft.origin,
        "film_count": film_count,
        "environment": environment(craft, lang),
    }


def atlas(db: Session, lang: str) -> dict[str, Any]:
    levels, shelf = craft_levels(db), films.by_craft(db)
    crafts = db.scalars(
        select(Craft).where(Craft.is_published.is_(True)).order_by(Craft.display_order, Craft.slug)
    ).all()
    cards = [craft_card(c, levels[c.id], lang, len(shelf[c.id])) for c in crafts]
    programme = db.get(PlatformSetting, "programme")
    return {
        "crafts": cards,
        "counts": {
            "total": len(cards),
            "by_level": {k: sum(1 for c in cards if c["level"] == k) for k in LEVELS},
            "by_family": dict(Counter(c["family"] for c in cards)),
            "by_risk": dict(Counter(c["risk"] for c in cards)),
            "on_film": sum(1 for c in cards if c["film_count"]),
        },
        "programme": pick_all(programme.value, lang) if programme else None,
    }


def on_film(db: Session, lang: str) -> list[dict[str, Any]]:
    """Every craft that can be watched, with its films, in the order of the atlas."""
    levels, shelf = craft_levels(db), films.by_craft(db)
    crafts = db.scalars(
        select(Craft).where(Craft.is_published.is_(True)).order_by(Craft.display_order, Craft.slug)
    ).all()
    return [
        craft_card(c, levels[c.id], lang, len(shelf[c.id])) | {"films": [films.card(f, lang) for f in shelf[c.id]]}
        for c in crafts
        if shelf[c.id]
    ]


def source_card(source: Source) -> dict[str, Any]:
    return {
        "id": source.id,
        "kind": source.kind,
        "title": source.title,
        "creator": source.creator,
        "url": source.original_url,
        "license": source.license_info,
        "language": source.language,
        "rights_status": source.rights_status,
        "duration_seconds": source.duration_seconds,
        "external_id": source.external_id,
        "is_fixture": source.is_fixture,
        "attribution": source.attribution_text,
    }


def posters(db: Session, sources: list[Source]) -> dict[str, str]:
    """The still picture of each recording that has one, by the recording's id."""
    rows = db.execute(
        select(MediaAsset.source_id, MediaAsset.id).where(
            MediaAsset.source_id.in_({s.id for s in sources}), MediaAsset.kind == "poster"
        )
    )
    return {source_id: f"/api/v1/media/{asset_id}" for source_id, asset_id in rows}


def lesson_card(lesson: dict[str, Any], lang: str) -> dict[str, Any]:
    """A lesson in a list: its name, its length, and what its small drawing is made from."""
    return {
        "id": lesson["id"],
        "slug": lesson["slug"],
        "title": pick(lesson["title"], lang),
        "minutes": lesson["minutes"],
        "has_video": bool(lesson["video_source_id"]),
        "figure": next((b["figure"] for b in lesson["blocks"] if b.get("type") == "figure"), None),
    }


def course_card(course: Course, snap: dict[str, Any], lang: str) -> dict[str, Any]:
    lessons = [each for m in snap["modules"] for each in m["lessons"]]
    return {
        "id": course.id,
        "slug": course.slug,
        "title": pick(snap["title"], lang),
        "description": pick(snap["description"], lang),
        "difficulty": snap["difficulty"],
        "minutes": sum(each["minutes"] for each in lessons),
        "lesson_count": len(lessons),
        "languages": snap["languages"],
        "served_language": served(snap["languages"], lang),
        "origin": course.origin,
        # the recording this course was drafted from, when there is one
        "source_id": course.source_id,
        "version": course.published_version,
        "workshop_slug": snap.get("workshop_slug"),
        "craft_id": course.craft_id,
        # the lessons in order, so a list of courses can open any of them and send a learner back to theirs
        "outline": [lesson_card(each, lang) for each in lessons],
    }


def published_courses(db: Session, craft_id: str | None = None) -> list[tuple[Course, dict[str, Any]]]:
    query = select(Course).where(Course.status == "published", Course.published_version > 0)
    if craft_id:
        query = query.where(Course.craft_id == craft_id)
    found = []
    for course in db.scalars(query.order_by(Course.display_order, Course.created_at)):
        snap = current_snapshot(db, course)
        if snap:
            found.append((course, snap))
    return found


def bench_open(db: Session, sim: SimulationDefinition | None) -> bool:
    """May anyone sit at this bench? One cut from a recording lives only as long as that recording may be shown."""
    return bool(sim and sim.is_published and (sim.source_id is None or usable(db.get(Source, sim.source_id))))


def published_benches(db: Session, craft_id: str | None = None) -> list[SimulationDefinition]:
    query = select(SimulationDefinition).where(SimulationDefinition.is_published.is_(True))
    if craft_id:
        query = query.where(SimulationDefinition.craft_id == craft_id)
    return [sim for sim in db.scalars(query.order_by(SimulationDefinition.display_order)) if bench_open(db, sim)]


def published_skills(
    db: Session, craft_id: str, snapshots: list[dict[str, Any]], benches: list[SimulationDefinition]
) -> list[Skill]:
    """The skills a published lesson teaches or an open bench checks. One drafted with a recording waits for it."""
    open_slugs = {
        slug for snap in snapshots for m in snap["modules"] for each in m["lessons"] for slug in each["skill_slugs"]
    }
    open_slugs |= {slug for sim in benches for slugs in (sim.challenge_skills or {}).values() for slug in slugs}
    skills = db.scalars(select(Skill).where(Skill.craft_id == craft_id).order_by(Skill.order_index))
    return [skill for skill in skills if skill.slug in open_slugs]


def workshop_card(sim: SimulationDefinition, lang: str) -> dict[str, Any]:
    return {
        "id": sim.id,
        "slug": sim.slug,
        "kind": sim.kind,
        "title": pick(sim.title, lang),
        # a bench cut from a recording keeps the recording's language
        "language": served(list(sim.title or {}), lang),
        "description": pick(sim.description, lang),
        "limitation": pick(sim.limitation, lang),
        "craft_id": sim.craft_id,
        "source_id": sim.source_id,
    }


def craft_detail(db: Session, craft: Craft, lang: str) -> dict[str, Any]:
    level = craft_levels(db)[craft.id]
    courses = published_courses(db, craft.id)
    benches = published_benches(db, craft.id)
    # what is held here, and the pages an administrator registered beside the craft
    beside = [
        s
        for s in db.scalars(
            select(Source)
            .where(Source.craft_id == craft.id, Source.kind.in_(("video", "audio", "document")))
            .order_by(Source.created_at)
        )
        if usable(s)
    ]
    recordings = [s for s in beside if s.kind in ("video", "audio")]
    stills = posters(db, recordings)
    shelf = films.by_craft(db)
    siblings = db.scalars(
        select(Craft)
        .where(Craft.family == craft.family, Craft.id != craft.id, Craft.is_published.is_(True))
        .order_by(Craft.display_order)
        .limit(4)
    ).all()
    levels = craft_levels(db)
    return {
        **craft_card(craft, level, lang, len(shelf[craft.id])),
        "films": [films.card(f, lang) for f in shelf[craft.id]],
        "facts": [{"text": pick(f["text"], lang), "source": f["source"]} for f in craft.facts],
        "open_questions": [pick(q, lang) for q in craft.open_questions],
        "sources": craft.sources,
        "tools": term_names(craft.tools, lang),
        "materials": term_names(craft.materials, lang),
        "safety_notice": pick(craft.safety_notice, lang),
        "courses": [course_card(c, s, lang) for c, s in courses],
        "workshops": [workshop_card(b, lang) for b in benches],
        "recordings": [source_card(s) | {"poster": stills.get(s.id)} for s in recordings],
        "links": [source_card(s) for s in beside if s.kind == "document"],
        "skills": [
            {
                "id": s.id,
                "slug": s.slug,
                "name": pick(s.name, lang),
                # a skill drafted from a recording is named in the recording's language, whoever reads it
                "language": served(list(s.name or {}), lang),
                "difficulty": s.difficulty,
            }
            for s in published_skills(db, craft.id, [snap for _, snap in courses], benches)
        ],
        "siblings": [craft_card(c, levels[c.id], lang, len(shelf[c.id])) for c in siblings],
    }


def course_detail(db: Session, course: Course, snap: dict[str, Any], lang: str) -> dict[str, Any]:
    craft = db.get(Craft, course.craft_id)
    ids = {c["source_id"] for m in snap["modules"] for each in m["lessons"] for c in each["citations"]}
    sources = db.scalars(select(Source).where(Source.id.in_(ids))).all() if ids else []
    quizzed = set(db.scalars(select(Quiz.lesson_id).where(Quiz.course_id == course.id)))
    return {
        **course_card(course, snap, lang),
        "objectives": [pick(o, lang) for o in snap["objectives"]],
        "safety_notice": pick(snap["safety_notice"], lang),
        # the craft comes with its workshop, so a course and its lessons are shown inside it
        "craft": {
            "slug": craft.slug,
            "name": pick(craft.name, lang),
            "family": craft.family,
            "environment": environment(craft, lang),
        }
        if craft
        else None,
        "modules": [
            {
                "id": m["id"],
                "title": pick(m["title"], lang),
                "lessons": [
                    lesson_card(each, lang)
                    | {
                        "summary": pick(each["summary"], lang),
                        # what the lesson asks of the learner, so the course page can say it before they open it
                        "workshop": {"slug": each["workshop_slug"], "challenge": each["challenge_id"]}
                        if each.get("workshop_slug")
                        else None,
                        "has_quiz": each["id"] in quizzed,
                    }
                    for each in m["lessons"]
                ],
            }
            for m in snap["modules"]
        ],
        "sources": [source_card(s) for s in sources if usable(s)],
    }


def lesson_blocks(blocks: list[dict[str, Any]], lang: str) -> list[dict[str, Any]]:
    out = []
    for block in blocks:
        shown = pick_all(block, lang)
        if block.get("type") == "terms":
            shown["terms"] = term_names(block.get("ids", []), lang)
        out.append(shown)
    return out


def knowledge_graph(db: Session, craft: Craft, lang: str) -> dict[str, Any]:
    entities = db.scalars(select(KnowledgeEntity).where(KnowledgeEntity.craft_id == craft.id)).all()
    edges = db.scalars(select(KnowledgeRelationship).where(KnowledgeRelationship.craft_id == craft.id)).all()
    titles = dict(
        db.execute(
            select(Source.id, Source.title).where(Source.id.in_({e.source_id for e in edges if e.source_id}))
        ).all()
    )
    degree: dict[str, int] = defaultdict(int)
    for e in edges:
        degree[e.source_entity_id] += 1
        degree[e.target_entity_id] += 1
    return {
        "nodes": [
            {
                "id": e.id,
                "type": e.entity_type,
                "slug": e.slug,
                "label": pick(e.label, lang),
                "ref_type": e.ref_type,
                "ref_id": e.ref_id,
                "degree": degree[e.id],
            }
            for e in entities
        ],
        "edges": [
            {
                "id": e.id,
                "from": e.source_entity_id,
                "to": e.target_entity_id,
                "type": e.relation_type,
                "source": titles.get(e.source_id),
                "at_seconds": e.at_seconds,
            }
            for e in edges
        ],
    }


def count_published(db: Session) -> int:
    return db.scalar(select(func.count()).select_from(Course).where(Course.status == "published")) or 0
