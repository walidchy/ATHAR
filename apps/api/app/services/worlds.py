"""A craft seen as a place to learn: what is open in it, and where this learner stands.

Every craft gets the same ten-step cycle. For most of them the page mostly says
what is missing, which is the point: a world fills up as people contribute.
"""

from __future__ import annotations

import json
from functools import lru_cache
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import content_root
from app.core.i18n import Lang, pick, pick_all
from app.models.entities import (
    Craft,
    KnowledgeChunk,
    LearningPath,
    LessonProgress,
    SimulationDefinition,
    SimulationSession,
    User,
    WorkshopProject,
)
from app.services import learning, library
from app.services.simulations import registry

CYCLE = ("discover", "understand", "watch", "explore", "ask", "practise", "feedback", "challenge", "project", "track")


@lru_cache(maxsize=1)
def briefs() -> list[dict[str, Any]]:
    return json.loads((content_root() / "projects.json").read_text(encoding="utf-8"))["projects"]


def brief_for(workshop: str, lang: Lang) -> list[dict[str, Any]]:
    """Project briefs a studio can open, without the references the world page resolves."""
    return [
        pick_all(
            {
                k: b[k]
                for k in (
                    "slug",
                    "challenge",
                    "difficulty",
                    "minutes",
                    "title",
                    "brief",
                    "objectives",
                    "materials",
                    "steps",
                    "result",
                )
            },
            lang,
        )
        for b in briefs()
        if b["workshop"] == workshop
    ]


class Standing:
    """What one learner has finished. Empty for a visitor."""

    def __init__(self, db: Session, user: User | None) -> None:
        self.lessons: set[str] = set()
        self.sessions: dict[tuple[str, str], SimulationSession] = {}
        self.projects: dict[tuple[str, str], list[WorkshopProject]] = {}
        if user is None:
            return
        self.lessons = set(
            db.scalars(
                select(LessonProgress.lesson_id).where(
                    LessonProgress.user_id == user.id, LessonProgress.completed.is_(True)
                )
            )
        )
        for row, slug in db.execute(
            select(SimulationSession, SimulationDefinition.slug)
            .join(SimulationDefinition, SimulationDefinition.id == SimulationSession.simulation_id)
            .where(SimulationSession.user_id == user.id)
        ):
            self.sessions[(slug, row.challenge_id)] = row
        for p in db.scalars(
            select(WorkshopProject)
            .where(WorkshopProject.user_id == user.id)
            .order_by(WorkshopProject.updated_at.desc())
        ):
            self.projects.setdefault((p.simulation_slug, p.challenge_id), []).append(p)

    def passed(self, workshop: str, challenge: str) -> bool:
        row = self.sessions.get((workshop, challenge))
        return bool(row and row.passed)


def exercise_card(bench: str, exercise: dict[str, Any], standing: Standing, lang: Lang) -> dict[str, Any]:
    """An exercise in the list of its bench. Until it is tried there is no score to show."""
    session = standing.sessions.get((bench, exercise["id"]))
    tried = bool(session and session.attempts)
    return {
        "id": exercise["id"],
        "title": pick(exercise.get("title"), lang) or exercise["id"],
        "level": exercise.get("level", "beginner"),
        "minutes": exercise.get("minutes", 0),
        "gesture": exercise.get("gesture"),
        # whose gesture it follows, when a practitioner gave it
        "given": {k: exercise["given"][k] for k in ("maker", "sample", "language")} if exercise.get("given") else None,
        "passed": bool(session and session.passed),
        "best_score": round(session.best_score) if session and tried else None,
        "attempts": session.attempts if session else 0,
    }


def book_of(sim: SimulationDefinition, standing: Standing) -> dict[str, int]:
    """How many models the pattern book of a bench holds, and how many of them this learner has made."""
    names = registry.plates(sim.kind)
    return {"models": len(names), "made": sum(standing.passed(sim.slug, name) for name in names)}


def book_card(sim: SimulationDefinition, standing: Standing, lang: Lang, most: int = 4) -> dict[str, Any]:
    """The book as a list of benches shows it: with a few plates taken evenly through its pages."""
    plates = list(registry.plates(sim.kind).values())
    chosen = [plates[(2 * i + 1) * len(plates) // (2 * most)] for i in range(min(most, len(plates)))]
    samples = [{"id": m["id"], "title": pick(m["title"], lang), "picture": m["picture"]} for m in chosen]
    return book_of(sim, standing) | {"samples": samples}


def neighbours(sim: SimulationDefinition, model_id: str, lang: Lang) -> dict[str, dict[str, str] | None]:
    """The plates before and after a model, in the order of the book."""
    plates = list(registry.plates(sim.kind).values())
    at = next(i for i, m in enumerate(plates) if m["id"] == model_id)

    def name(i: int) -> dict[str, str] | None:
        return {"id": plates[i]["id"], "title": pick(plates[i]["title"], lang)} if 0 <= i < len(plates) else None

    return {"previous": name(at - 1), "next": name(at + 1)}


def _lessons(db: Session) -> dict[tuple[str, str], dict[str, Any]]:
    return {
        (c.slug, each["slug"]): each
        for c, s in library.published_courses(db)
        for m in s["modules"]
        for each in m["lessons"]
    }


def _challenges(db: Session) -> dict[tuple[str, str], dict[str, Any]]:
    found = {}
    for sim in library.published_benches(db):
        for c in registry.definition(sim)["challenges"]:
            found[(sim.slug, c["id"])] = c
    return found


def _item(it: dict[str, Any], lessons: dict, challenges: dict, standing: Standing, lang: Lang) -> dict[str, Any] | None:
    """A step of a path or a prerequisite, with its title, its link and whether this learner has done it."""
    key = (it["course"], it["ref"])
    if it["type"] == "lesson":
        lesson = lessons.get(key)
        if lesson is None:
            return None
        return {
            "type": "lesson",
            "title": pick(lesson["title"], lang),
            "minutes": lesson["minutes"],
            "href": f"/learn/{it['course']}/{it['ref']}",
            "done": lesson["id"] in standing.lessons,
        }
    challenge = challenges.get(key)
    if challenge is None:
        return None
    return {
        "type": "challenge",
        "title": pick(challenge.get("title"), lang) or it["ref"],
        "minutes": challenge.get("minutes", 0),
        "level": challenge.get("level", "beginner"),
        "workshop": it["course"],
        "challenge": it["ref"],
        "href": f"/workshops/{it['course']}?challenge={it['ref']}",
        "done": standing.passed(*key),
    }


def world(db: Session, craft: Craft, lang: Lang, user: User | None) -> dict[str, Any]:
    base = library.craft_detail(db, craft, lang)
    standing = Standing(db, user)
    lessons, challenges = _lessons(db), _challenges(db)

    courses = []
    for card in base["courses"]:
        mine = [each for (slug, _), each in lessons.items() if slug == card["slug"]]
        done = sum(1 for each in mine if each["id"] in standing.lessons)
        first = next((each for each in mine if each["id"] not in standing.lessons), mine[0] if mine else None)
        courses.append(
            card
            | {
                "done": done,
                "outline": [each | {"done": each["id"] in standing.lessons} for each in card["outline"]],
                "resume": f"/learn/{card['slug']}/{first['slug']}" if first else None,
                "figures": sum(1 for each in mine for b in each["blocks"] if b.get("type") == "figure"),
            }
        )

    taught_by = {
        (each["workshop_slug"], each["challenge_id"]): (slug, each)
        for (slug, _), each in lessons.items()
        if each.get("workshop_slug")
    }
    workshops = []
    for sim, card in zip(library.published_benches(db, craft.id), base["workshops"], strict=True):
        rows = []
        for c in registry.definition(sim)["challenges"]:
            lesson = taught_by.get((sim.slug, c["id"]))
            rows.append(
                exercise_card(sim.slug, c, standing, lang)
                | {
                    "lesson": {
                        "title": pick(lesson[1]["title"], lang),
                        "href": f"/learn/{lesson[0]}/{lesson[1]['slug']}",
                    }
                    if lesson
                    else None,
                }
            )
        workshops.append(card | {"challenges": rows, "book": book_card(sim, standing, lang)})

    paths = []
    for p in db.scalars(
        select(LearningPath).where(LearningPath.craft_id == craft.id).order_by(LearningPath.order_index)
    ):
        items = [i for i in (_item(it, lessons, challenges, standing, lang) for it in p.items) if i]
        paths.append(
            {
                "slug": p.slug,
                "title": pick(p.title, lang),
                "description": pick(p.description, lang),
                "difficulty": p.difficulty,
                "items": items,
                "done": sum(1 for i in items if i["done"]),
                "minutes": sum(i["minutes"] for i in items),
            }
        )

    projects = []
    for b in briefs():
        if b["craft"] != craft.slug or (b["workshop"], b["challenge"]) not in challenges:
            continue
        kept = standing.projects.get((b["workshop"], b["challenge"]), [])
        projects.append(
            pick_all(
                {
                    k: b[k]
                    for k in ("slug", "difficulty", "minutes", "title", "brief", "objectives", "materials", "result")
                },
                lang,
            )
            | {
                "workshop": b["workshop"],
                "challenge": b["challenge"],
                "steps": len(b["steps"]),
                "href": f"/workshops/{b['workshop']}?challenge={b['challenge']}&project={b['slug']}",
                "prerequisites": [
                    i for i in (_item(it, lessons, challenges, standing, lang) for it in b["prerequisites"]) if i
                ],
                "kept": len(kept),
                "passed": any(p.passed for p in kept),
            }
        )

    report = {s["id"]: s for s in learning.skill_report(db, user, lang)} if user else {}
    skills = [
        s
        | (
            {k: report[s["id"]][k] for k in ("mastery", "state", "exercises", "proven", "tried")}
            if s["id"] in report
            else {}
        )
        for s in base["skills"]
    ]

    passages = (
        db.scalar(
            select(func.count())
            .select_from(KnowledgeChunk)
            .where(KnowledgeChunk.craft_id == craft.id, KnowledgeChunk.kind.in_(("lesson", "transcript")))
        )
        or 0
    )
    guided = [c for w in workshops for c in w["challenges"] if c["level"] in ("beginner", "intermediate")]
    free = [c for w in workshops for c in w["challenges"] if c["level"] in ("advanced", "creative")]
    figures = sum(c["figures"] for c in courses)
    first_lesson = next((c["resume"] for c in courses if c["resume"]), None)
    first_shop = f"/workshops/{workshops[0]['slug']}" if workshops else None
    counts = {
        "discover": len(base["facts"]),
        "understand": sum(c["lesson_count"] for c in courses),
        "watch": len(base["films"]) + len(base["recordings"]),
        "explore": figures,
        "ask": passages,
        "practise": len(guided),
        "feedback": len(workshops),
        "challenge": len(free),
        "project": len(projects),
        "track": len(skills),
    }
    links = {
        "discover": "#story",
        "understand": first_lesson,
        "watch": "#watch" if base["films"] else "#recordings",
        "explore": first_lesson,
        "ask": "#mentor",
        "practise": first_shop,
        "feedback": first_shop,
        "challenge": first_shop,
        "project": projects[0]["href"] if projects else None,
        "track": "#skills",
    }
    cycle = [
        {"step": s, "count": counts[s], "open": counts[s] > 0, "href": links[s] if counts[s] > 0 else None}
        for s in CYCLE
    ]

    return base | {
        "courses": courses,
        "workshops": workshops,
        "paths": paths,
        "projects": projects,
        "skills": skills,
        "cycle": cycle,
        "open_steps": sum(1 for c in cycle if c["open"]),
        "mentor": {"passages": passages, "open": passages > 0},
        "next": _next(paths, projects, courses, bool(user)),
        "signed_in": user is not None,
    }


def _next(
    paths: list[dict[str, Any]], projects: list[dict[str, Any]], courses: list[dict[str, Any]], signed_in: bool
) -> dict[str, Any] | None:
    """The one thing to do next here, with the reason. First unfinished step of the first unfinished path, then the project."""
    for path in paths:
        step = next((i for i in path["items"] if not i["done"]), None)
        if step:
            started = path["done"] > 0
            return {
                "reason": "continue_path" if started else "start_path",
                "path": path["title"],
                "title": step["title"],
                "type": step["type"],
                "href": step["href"],
                "position": path["done"] + 1,
                "of": len(path["items"]),
            }
    for project in projects:
        if not project["passed"]:
            return {"reason": "project", "title": project["title"], "type": "project", "href": project["href"]}
    for course in courses:
        if course["resume"] and course["done"] < course["lesson_count"]:
            return {"reason": "course", "title": course["title"], "type": "lesson", "href": course["resume"]}
    if signed_in and (paths or projects):
        return {"reason": "all_done", "title": "", "type": "done", "href": None}
    return None
