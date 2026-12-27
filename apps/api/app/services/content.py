"""Loads the versioned ``content/`` folder into the database.

Files are compared by hash, one entry at a time. An entry whose file did not
change is left alone, so what a reviewer edited in the app is kept.
"""

from __future__ import annotations

import hashlib
import json
import logging
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import content_root, get_settings
from app.core.security import hash_password
from app.models.entities import (
    Course,
    CourseModule,
    Craft,
    LearningPath,
    Lesson,
    LessonSource,
    PlatformSetting,
    Question,
    Quiz,
    Role,
    SimulationDefinition,
    Skill,
    Source,
    User,
    UserProfile,
)
from app.services import youtube
from app.services.graph import rebuild_graph
from app.services.publishing import publish
from app.services.retrieval.index import index_craft

log = logging.getLogger("athar.content")

ROLES = {
    "learner": "Follows lessons and works in the studios",
    "artisan": "Contributes recordings of a craft",
    "reviewer": "Checks recordings, lessons and nominations",
    "admin": "Runs the platform",
}
# Local demo only. SEED_DEMO_ACCOUNTS must be false in production, and is checked.
DEMO_ACCOUNTS = (
    ("admin@athar.example", "AtharAdmin!2026", "Demo administrator", ("admin", "reviewer", "learner")),
    ("reviewer@athar.example", "AtharReview!2026", "Demo reviewer", ("reviewer", "learner")),
    ("artisan@athar.example", "AtharCraft!2026", "Demo contributor", ("artisan", "learner")),
    ("learner@athar.example", "AtharLearn!2026", "Demo learner", ("learner",)),
)
EMPTY = {"en": "", "fr": "", "ar": ""}


def _hash(value: Any) -> str:
    return hashlib.sha256(json.dumps(value, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]


def _read(path: str) -> Any:
    return json.loads((content_root() / path).read_text(encoding="utf-8"))


class Loader:
    def __init__(self, db: Session) -> None:
        self.db = db
        row = db.get(PlatformSetting, "content")
        self.seen: dict[str, str] = dict((row.value or {}) if row else {})
        self.changed: list[str] = []

    def fresh(self, key: str, value: Any) -> bool:
        digest = _hash(value)
        if self.seen.get(key) == digest:
            return False
        self.seen[key] = digest
        self.changed.append(key)
        return True

    def save(self) -> None:
        self.db.merge(PlatformSetting(key="content", value=self.seen))

    # ------------------------------------------------------------------ parts

    def crafts(self) -> None:
        data = _read("atlas/crafts.json")
        if self.fresh("programme", data["programme"]):
            self.db.merge(PlatformSetting(key="programme", value=data["programme"]))
        for order, entry in enumerate(data["crafts"]):
            if not self.fresh(f"craft:{entry['slug']}", [order, entry]):
                continue
            craft = self.db.scalar(select(Craft).where(Craft.slug == entry["slug"])) or Craft(slug=entry["slug"])
            for key in (
                "family",
                "name",
                "summary",
                "place",
                "latitude",
                "longitude",
                "risk",
                "programme_year",
                "origin",
                "facts",
                "open_questions",
                "sources",
                "tools",
                "materials",
                "is_flagship",
            ):
                setattr(craft, key, entry[key])
            craft.display_order = order
            self.db.add(craft)
            self.db.flush()
            index_craft(self.db, craft)

    def sources(self, entries: dict[str, dict[str, str]]) -> dict[str, Source]:
        found = {}
        for key, e in entries.items():
            source = self.db.scalar(select(Source).where(Source.external_id == f"ref:{key}")) or Source(
                external_id=f"ref:{key}"
            )
            # Cited and linked, never copied or processed.
            source.kind, source.title, source.creator, source.original_url = (
                "document",
                e["title"],
                e["creator"],
                e["url"],
            )
            source.license_info, source.language = e["license"], e["language"]
            source.attribution_text = f"{e['creator']}, “{e['title']}”, {e['license']}"
            source.rights_status, source.review_status = "EMBED_ONLY", "approved"
            self.db.add(source)
            found[key] = source
        self.db.flush()
        return found

    def films(self, entries: list[dict[str, Any]]) -> None:
        """Films of a craft published on YouTube. The file holds the choice, the credit and our words, nothing else."""
        kept = set()
        for order, e in enumerate(entries):
            key = f"film:{e['craft']}:{e['id']}"
            kept.add(key)
            if not self.fresh(key, [order, e]):
                continue
            craft = self._craft(e["craft"])
            film = self._film(craft, e["id"])
            if film is None:
                # its status is set once: what an administrator decides about it later is kept
                film = Source(kind="youtube", craft_id=craft.id, external_id=e["id"], title="")
                film.rights_status, film.review_status = "EMBED_ONLY", "approved"
            film.original_url, film.creator, film.about = youtube.address(e["id"]), e["by"], e["about"]
            film.language, film.subtitles = e.get("spoken", ""), e.get("subtitles", "")
            film.attribution_text, film.display_order = f"{e['by']}, YouTube", order
            self.db.add(film)
        for key in [k for k in self.seen if k.startswith("film:") and k not in kept]:
            _, slug, video = key.split(":")
            film = self._film(self._craft(slug), video)
            if film is not None and film.created_by_id is None:
                self.db.delete(film)
            del self.seen[key]
            self.changed.append(key)
        self.db.flush()

    def _film(self, craft: Craft, video: str) -> Source | None:
        return self.db.scalar(
            select(Source).where(Source.kind == "youtube", Source.craft_id == craft.id, Source.external_id == video)
        )

    def workshops(self, entries: list[dict[str, Any]]) -> None:
        for e in entries:
            if not self.fresh(f"workshop:{e['slug']}", e):
                continue
            sim = self.db.scalar(
                select(SimulationDefinition).where(SimulationDefinition.slug == e["slug"])
            ) or SimulationDefinition(slug=e["slug"])
            sim.craft_id = self._craft(e["craft"]).id
            sim.kind, sim.title, sim.description, sim.limitation = (
                e["kind"],
                e["title"],
                e["description"],
                e["limitation"],
            )
            sim.challenge_skills, sim.display_order, sim.is_published = e["skills"], e["order"], True
            self.db.add(sim)
        self.db.flush()

    def course(self, e: dict[str, Any], sources: dict[str, Source]) -> None:
        if not self.fresh(f"course:{e['slug']}", e):
            return
        craft = self._craft(e["craft"])
        skills = self._skills(craft, e["skills"])
        course = self.db.scalar(select(Course).where(Course.slug == e["slug"])) or Course(
            slug=e["slug"], craft_id=craft.id
        )
        course.title, course.description, course.difficulty = e["title"], e["description"], e["difficulty"]
        course.languages, course.objectives, course.safety_notice = e["languages"], e["objectives"], e["safety"]
        course.workshop_slug, course.origin, course.display_order = e["workshop"], "editorial", e["order"]
        course.estimated_minutes = sum(each["minutes"] for each in e["lessons"])
        craft.safety_notice = e["safety"]
        self.db.add(course)
        self.db.flush()
        module = course.modules[0] if course.modules else CourseModule(course_id=course.id, title=e["title"])
        self.db.add(module)
        self.db.flush()
        kept = {each.slug: each for each in module.lessons}
        for i, item in enumerate(e["lessons"]):
            shop = next((b for b in item["blocks"] if b["type"] == "workshop"), None)
            lesson = kept.pop(item["slug"], None) or Lesson(slug=item["slug"], module_id=module.id, course_id=course.id)
            lesson.title, lesson.summary, lesson.blocks, lesson.minutes = (
                item["title"],
                item["summary"],
                item["blocks"],
                item["minutes"],
            )
            lesson.order_index, lesson.skill_slugs = i, item["skills"]
            lesson.workshop_slug, lesson.challenge_id = (shop["slug"], shop["challenge"]) if shop else (None, None)
            self.db.add(lesson)
            self.db.flush()
            lesson.citations = [
                LessonSource(source_id=sources[key].id, order_index=n, note=note)
                for n, (key, note) in enumerate(item["sources"])
            ]
            self._quiz(course, lesson, item, skills)
        for gone in kept.values():
            self.db.delete(gone)
        self.db.flush()
        self.db.refresh(course)
        self.db.refresh(module)
        publish(self.db, course, None, "Loaded from content files")

    def _quiz(self, course: Course, lesson: Lesson, item: dict[str, Any], skills: dict[str, Skill]) -> None:
        quiz = self.db.scalar(select(Quiz).where(Quiz.lesson_id == lesson.id)) or Quiz(
            course_id=course.id, lesson_id=lesson.id
        )
        quiz.title = item["title"]
        self.db.add(quiz)
        self.db.flush()
        # questions are matched by position, so past attempts keep pointing at them
        old = list(quiz.questions)
        for i, entry in enumerate(item["quiz"]):
            question = old[i] if i < len(old) else Question(quiz_id=quiz.id)
            question.question_type, question.prompt, question.explanation = (
                entry["type"],
                entry["prompt"],
                entry["explanation"],
            )
            question.options, question.answer, question.tolerance = (
                entry["options"],
                entry["answer"],
                entry["tolerance"],
            )
            question.unit, question.figure, question.order_index = entry["unit"], entry["figure"], i
            question.skill_id = skills[entry["skill"]].id
            self.db.add(question)
        for extra in old[len(item["quiz"]) :]:
            self.db.delete(extra)

    def _skills(self, craft: Craft, entries: list[dict[str, Any]]) -> dict[str, Skill]:
        out = {}
        for i, e in enumerate(entries):
            skill = self.db.scalar(select(Skill).where(Skill.craft_id == craft.id, Skill.slug == e["slug"])) or Skill(
                craft_id=craft.id, slug=e["slug"]
            )
            skill.name, skill.difficulty, skill.common_mistakes, skill.order_index = (
                e["name"],
                e["difficulty"],
                e["mistakes"],
                i,
            )
            skill.description = EMPTY
            self.db.add(skill)
            out[e["slug"]] = skill
        self.db.flush()
        return out

    def paths(self, entries: list[dict[str, Any]]) -> None:
        for i, e in enumerate(entries):
            if not self.fresh(f"path:{e['slug']}", e):
                continue
            path = self.db.scalar(select(LearningPath).where(LearningPath.slug == e["slug"])) or LearningPath(
                slug=e["slug"]
            )
            path.craft_id = self._craft(e["craft"]).id
            path.title, path.description, path.difficulty, path.items, path.order_index = (
                e["title"],
                e["description"],
                e["difficulty"],
                e["items"],
                i,
            )
            self.db.add(path)

    def _craft(self, slug: str) -> Craft:
        craft = self.db.scalar(select(Craft).where(Craft.slug == slug))
        if craft is None:
            raise LookupError(f"content refers to an unknown craft: {slug}")
        return craft


def seed_roles(db: Session) -> dict[str, Role]:
    roles = {r.name: r for r in db.scalars(select(Role))}
    for name, description in ROLES.items():
        if name not in roles:
            roles[name] = Role(name=name, description=description)
            db.add(roles[name])
    db.flush()
    return roles


def seed_demo_accounts(db: Session) -> None:
    roles = seed_roles(db)
    for email, password, name, names in DEMO_ACCOUNTS:
        if db.scalar(select(User.id).where(User.email == email)):
            continue
        user = User(
            email=email, password_hash=hash_password(password), full_name=name, email_verified=True, is_demo=True
        )
        user.roles = [roles[n] for n in names]
        user.profile = UserProfile()
        db.add(user)
    db.flush()


def load_content(db: Session) -> list[str]:
    seed_roles(db)
    loader = Loader(db)
    shared = _read("courses/_shared.json")
    loader.crafts()
    loader.films(_read("atlas/films.json")["films"])
    loader.workshops(shared["workshops"])
    sources = loader.sources(shared["sources"])
    for path in sorted((content_root() / "courses").glob("*.json")):
        if not path.name.startswith("_"):
            loader.course(json.loads(path.read_text(encoding="utf-8")), sources)
    loader.paths(shared["paths"])
    if loader.changed:
        touched = {k.split(":")[0] for k in loader.changed}
        if touched & {"craft", "course", "workshop"}:
            for craft in db.scalars(select(Craft)):
                rebuild_graph(db, craft)
        log.info("content: %d entries updated", len(loader.changed))
    loader.save()
    if get_settings().seed_demo_accounts:
        seed_demo_accounts(db)
    db.commit()
    return loader.changed
