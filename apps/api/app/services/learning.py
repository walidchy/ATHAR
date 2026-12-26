"""Progress, proof and advice. Every number here is counted from stored results."""

from __future__ import annotations

from collections import defaultdict
from collections.abc import Iterable
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.clock import aware, utcnow
from app.core.i18n import pick, served
from app.models.entities import (
    Achievement,
    Course,
    Craft,
    Enrollment,
    LessonProgress,
    Question,
    Quiz,
    QuizAttempt,
    SimulationDefinition,
    SimulationSession,
    Skill,
    SkillEvidence,
    Source,
    User,
    WorkshopProject,
)
from app.services.publishing import current_snapshot, usable
from app.services.simulations import registry

PASS = 0.7


def add_evidence(db: Session, user_id: str, skill_ids: Iterable[str], kind: str, ref: str, score: float) -> None:
    """Keep one proof per exercise: repeating an easy one teaches the score nothing."""
    for skill_id in set(skill_ids):
        row = db.scalar(
            select(SkillEvidence).where(
                SkillEvidence.user_id == user_id,
                SkillEvidence.skill_id == skill_id,
                SkillEvidence.kind == kind,
                SkillEvidence.ref == ref,
            )
        )
        if row is None:
            row = SkillEvidence(user_id=user_id, skill_id=skill_id, kind=kind, ref=ref, best=0.0)
            db.add(row)
        row.score = max(0.0, min(1.0, score))
        row.best = max(row.best or 0.0, row.score)
    db.flush()


def _exercises(db: Session) -> dict[str, int]:
    """How many distinct exercises can prove each skill."""
    counts: dict[str, int] = defaultdict(int)
    live = select(Quiz.id).join(Course, Course.id == Quiz.course_id).where(Course.status == "published")
    for skill_id, n in db.execute(
        select(Question.skill_id, func.count()).where(Question.quiz_id.in_(live)).group_by(Question.skill_id)
    ):
        if skill_id:
            counts[skill_id] += n
    by_slug = {(s.craft_id, s.slug): s.id for s in db.scalars(select(Skill))}
    for sim in db.scalars(select(SimulationDefinition).where(SimulationDefinition.is_published.is_(True))):
        for slugs in (sim.challenge_skills or {}).values():
            for slug in slugs:
                if sid := by_slug.get((sim.craft_id, slug)):
                    counts[sid] += 1
    return counts


def skill_report(db: Session, user: User, lang: str) -> list[dict[str, Any]]:
    """Mastery = share of the available exercises of a skill you have shown you can do."""
    available = _exercises(db)
    shown: dict[str, list[SkillEvidence]] = defaultdict(list)
    for e in db.scalars(select(SkillEvidence).where(SkillEvidence.user_id == user.id)):
        shown[e.skill_id].append(e)
    crafts = {c.id: c for c in db.scalars(select(Craft))}
    report = []
    for skill in db.scalars(select(Skill).order_by(Skill.craft_id, Skill.order_index)):
        total = available.get(skill.id, 0)
        if not total:
            continue
        proofs = shown.get(skill.id, [])
        mastery = min(1.0, sum(p.best for p in proofs) / total)
        report.append(
            {
                "id": skill.id,
                "slug": skill.slug,
                "name": pick(skill.name, lang),
                "difficulty": skill.difficulty,
                # a skill drafted from a recording is named in the recording's language, whoever reads it
                "language": served(list(skill.name) if isinstance(skill.name, dict) else [], lang),
                "craft_slug": crafts[skill.craft_id].slug,
                "craft_name": pick(crafts[skill.craft_id].name, lang),
                "exercises": total,
                "proven": sum(1 for p in proofs if p.best >= PASS),
                "tried": len(proofs),
                "mastery": round(mastery, 3),
                "state": "solid" if mastery >= 0.8 else "growing" if proofs else "untouched",
                "mistakes": [
                    {"text": pick(m["text"], lang), "remedy": pick(m["remedy"], lang)} for m in skill.common_mistakes
                ],
            }
        )
    return report


# ----------------------------------------------------------------- exercises


def exercises(db: Session, lang: str) -> list[dict[str, Any]]:
    """Every graded exercise of every bench a learner can open, bench after bench. An open bench has nothing to pass."""
    out = []
    for sim in db.scalars(
        select(SimulationDefinition)
        .where(SimulationDefinition.is_published.is_(True))
        .order_by(SimulationDefinition.display_order)
    ):
        if sim.source_id is not None and not usable(db.get(Source, sim.source_id)):
            continue
        for ch in registry.definition(sim)["challenges"]:
            if ch.get("level") == "creative":
                continue
            out.append(
                {
                    "workshop": sim.slug,
                    "challenge": ch["id"],
                    "title": pick(ch.get("title"), lang) or ch["id"],
                    "language": served(list(ch["title"]) if isinstance(ch.get("title"), dict) else [], lang),
                    "bench": pick(sim.title, lang),
                    "bench_language": served(list(sim.title or {}), lang),
                    "level": ch.get("level", "beginner"),
                    "minutes": ch.get("minutes") or 0,
                    "craft_id": sim.craft_id,
                    "href": f"/workshops/{sim.slug}?challenge={ch['id']}",
                }
            )
    return out


def benches(db: Session, lang: str) -> dict[str, dict[str, Any]]:
    """Every bench by its slug: its name, its kind, its craft, and the name of each of its exercises, the open one included."""
    crafts = {c.id: c.slug for c in db.scalars(select(Craft))}
    return {
        sim.slug: {
            "title": pick(sim.title, lang),
            "kind": sim.kind,
            "craft_slug": crafts.get(sim.craft_id),
            "exercises": {
                ch["id"]: pick(ch.get("title"), lang) or ch["id"] for ch in registry.definition(sim)["challenges"]
            },
        }
        for sim in db.scalars(select(SimulationDefinition))
    }


def piece_card(piece: WorkshopProject, names: dict[str, dict[str, Any]], full: bool = False) -> dict[str, Any]:
    """A piece of work somebody kept, with the bench and the exercise it was made on. `full` adds the work itself."""
    bench = names.get(piece.simulation_slug, {})
    data = {
        "id": piece.id,
        "title": piece.title,
        "workshop": piece.simulation_slug,
        "challenge_id": piece.challenge_id,
        "bench": bench.get("title", piece.simulation_slug),
        "exercise": bench.get("exercises", {}).get(piece.challenge_id, piece.challenge_id),
        "kind": bench.get("kind"),
        "craft_slug": bench.get("craft_slug"),
        "score": piece.score,
        "passed": piece.passed,
        "is_public": piece.is_public,
        "updated_at": aware(piece.updated_at),
    }
    return data | {"state": piece.state} if full else data


def passed_exercises(db: Session, user: User) -> dict[tuple[str, str], SimulationSession]:
    return {
        (slug, session.challenge_id): session
        for session, slug in db.execute(
            select(SimulationSession, SimulationDefinition.slug)
            .join(SimulationDefinition, SimulationDefinition.id == SimulationSession.simulation_id)
            .where(SimulationSession.user_id == user.id, SimulationSession.passed.is_(True))
        )
    }


def wall(db: Session, user: User, lang: str) -> list[dict[str, Any]]:
    """Everything a learner can prove today, lesson after lesson then exercise after exercise, with what they have proved.

    `within` names the course or the bench a piece belongs to. `language` is the language `title` is written in and
    `within_language` the one `within` is: a bench cut from a recording keeps the recording's language, while the names
    of its two exercises are ATHAR's own words, in the reader's.
    """
    crafts = {c.id: c.slug for c in db.scalars(select(Craft))}
    finished = {
        p.lesson_id: p
        for p in db.scalars(
            select(LessonProgress).where(LessonProgress.user_id == user.id, LessonProgress.completed.is_(True))
        )
    }
    passed = passed_exercises(db, user)
    pieces = []
    for course in db.scalars(
        select(Course)
        .where(Course.status == "published", Course.published_version > 0)
        .order_by(Course.display_order, Course.created_at)
    ):
        snap = current_snapshot(db, course)
        for lesson in (each for m in (snap or {"modules": []})["modules"] for each in m["lessons"]):
            done = finished.get(lesson["id"])
            pieces.append(
                {
                    "kind": "lesson",
                    "craft_slug": crafts.get(course.craft_id),
                    "title": pick(lesson["title"], lang),
                    "within": pick(snap["title"], lang),
                    "language": served(snap["languages"], lang),
                    "within_language": served(snap["languages"], lang),
                    "href": f"/learn/{course.slug}/{lesson['slug']}",
                    "done": done is not None,
                    "at": aware(done.updated_at) if done else None,
                    "score": 100.0 if done else None,
                }
            )
    for ex in exercises(db, lang):
        done = passed.get((ex["workshop"], ex["challenge"]))
        pieces.append(
            {
                "kind": "challenge",
                "craft_slug": crafts.get(ex["craft_id"]),
                "title": ex["title"],
                "within": ex["bench"],
                "language": ex["language"],
                "within_language": ex["bench_language"],
                "href": ex["href"],
                "done": done is not None,
                "at": aware(done.updated_at) if done else None,
                "score": done.best_score if done else None,
            }
        )
    return pieces


# ------------------------------------------------------------------- lessons


def lesson_ids(snapshot: dict[str, Any]) -> list[str]:
    return [each["id"] for m in snapshot["modules"] for each in m["lessons"]]


def enroll(db: Session, user: User, course: Course) -> Enrollment:
    row = db.scalar(select(Enrollment).where(Enrollment.user_id == user.id, Enrollment.course_id == course.id))
    if row is None:
        row = Enrollment(user_id=user.id, course_id=course.id)
        db.add(row)
        db.flush()
    return row


def quiz_passed(db: Session, user_id: str, lesson_id: str) -> bool | None:
    """None when the lesson has no quiz."""
    quiz_id = db.scalar(select(Quiz.id).where(Quiz.lesson_id == lesson_id))
    if quiz_id is None:
        return None
    return bool(
        db.scalar(
            select(func.count())
            .select_from(QuizAttempt)
            .where(QuizAttempt.quiz_id == quiz_id, QuizAttempt.user_id == user_id, QuizAttempt.passed.is_(True))
        )
    )


def progress_row(db: Session, user: User, course: Course, lesson_id: str) -> LessonProgress:
    row = db.scalar(
        select(LessonProgress).where(LessonProgress.user_id == user.id, LessonProgress.lesson_id == lesson_id)
    )
    if row is None:
        row = LessonProgress(user_id=user.id, course_id=course.id, lesson_id=lesson_id)
        db.add(row)
        db.flush()
    return row


def refresh_course_progress(db: Session, user: User, course: Course, last_lesson_id: str | None = None) -> Enrollment:
    enrollment = enroll(db, user, course)
    snap = current_snapshot(db, course)
    ids = lesson_ids(snap) if snap else []
    done = (
        db.scalar(
            select(func.count())
            .select_from(LessonProgress)
            .where(
                LessonProgress.user_id == user.id, LessonProgress.lesson_id.in_(ids), LessonProgress.completed.is_(True)
            )
        )
        or 0
    )
    enrollment.progress_percent = round(100 * done / len(ids), 1) if ids else 0.0
    enrollment.last_accessed_at = utcnow()
    if last_lesson_id:
        enrollment.last_lesson_id = last_lesson_id
    if ids and done == len(ids) and enrollment.completed_at is None:
        enrollment.completed_at = utcnow()
    db.flush()
    return enrollment


# --------------------------------------------------------------- achievements

ACHIEVEMENTS = ("first_star", "first_cloth", "first_joint", "every_challenge", "course_finished", "curious", "keeper")


def award(db: Session, user: User) -> list[str]:
    have = set(db.scalars(select(Achievement.code).where(Achievement.user_id == user.id)))
    passed = {
        (slug, ch)
        for slug, ch in db.execute(
            select(SimulationDefinition.slug, SimulationSession.challenge_id)
            .join(SimulationDefinition, SimulationDefinition.id == SimulationSession.simulation_id)
            .where(SimulationSession.user_id == user.id, SimulationSession.passed.is_(True))
        )
    }
    finished = (
        db.scalar(
            select(func.count())
            .select_from(Enrollment)
            .where(Enrollment.user_id == user.id, Enrollment.completed_at.is_not(None))
        )
        or 0
    )
    crafts_touched = {slug for slug, _ in passed}
    kept = (
        db.scalar(
            select(func.count())
            .select_from(Source)
            .where(
                Source.created_by_id == user.id, Source.kind.in_(("video", "audio")), Source.review_status == "approved"
            )
        )
        or 0
    )
    earned = {
        "first_star": ("zellige", "almond-ring") in passed,
        "first_cloth": ("loom", "plain-weave") in passed,
        "first_joint": ("woodworking", "stool") in passed,
        "every_challenge": sum(1 for s, _ in passed if s == "zellige") >= 6,
        "course_finished": finished > 0,
        "curious": len(crafts_touched) >= 3,
        "keeper": kept > 0,
    }
    new = [code for code, ok in earned.items() if ok and code not in have]
    db.add_all(Achievement(user_id=user.id, code=code) for code in new)
    db.flush()
    return new


# ------------------------------------------------------------ recommendations


def recommend(db: Session, user: User, lang: str, limit: int = 3) -> list[dict[str, Any]]:
    """Plain rules, each returned with its reason so the page can say why."""
    out: list[dict[str, Any]] = []
    courses = [
        (c, current_snapshot(db, c))
        for c in db.scalars(select(Course).where(Course.status == "published").order_by(Course.display_order))
    ]
    enrolled = {
        e.course_id: e
        for e in db.scalars(
            select(Enrollment).where(Enrollment.user_id == user.id).order_by(Enrollment.last_accessed_at.desc())
        )
    }
    done = set(
        db.scalars(
            select(LessonProgress.lesson_id).where(
                LessonProgress.user_id == user.id, LessonProgress.completed.is_(True)
            )
        )
    )

    # 1. a skill where answers were wrong
    weak = [s for s in skill_report(db, user, lang) if s["tried"] and s["mastery"] < 0.5 and s["proven"] < s["tried"]]
    for skill in sorted(weak, key=lambda s: s["mastery"])[:1]:
        for course, snap in courses:
            lesson = next(
                (
                    each
                    for m in (snap or {"modules": []})["modules"]
                    for each in m["lessons"]
                    if skill["slug"] in each["skill_slugs"]
                ),
                None,
            )
            if lesson:
                out.append(
                    {
                        "reason": "weak_skill",
                        "skill": skill["name"],
                        "title": pick(lesson["title"], lang),
                        "language": served(snap["languages"], lang),
                        "href": f"/learn/{course.slug}/{lesson['slug']}",
                    }
                )
                break
    # 2. the next lesson of what was started
    for course, snap in sorted(courses, key=lambda x: x[0].id not in enrolled):
        if snap is None or course.id not in enrolled:
            continue
        lesson = next((each for m in snap["modules"] for each in m["lessons"] if each["id"] not in done), None)
        if lesson:
            out.append(
                {
                    "reason": "continue",
                    "course": pick(snap["title"], lang),
                    "title": pick(lesson["title"], lang),
                    "language": served(snap["languages"], lang),
                    "href": f"/learn/{course.slug}/{lesson['slug']}",
                }
            )
    # 3. a challenge that was started and not passed
    open_session = db.execute(
        select(SimulationSession, SimulationDefinition.slug)
        .join(SimulationDefinition, SimulationDefinition.id == SimulationSession.simulation_id)
        .where(
            SimulationSession.user_id == user.id, SimulationSession.passed.is_(False), SimulationSession.attempts > 0
        )
        .order_by(SimulationSession.updated_at.desc())
    ).first()
    if open_session:
        session, slug = open_session
        names = {(ex["workshop"], ex["challenge"]): ex["title"] for ex in exercises(db, lang)}
        out.append(
            {
                "reason": "unfinished_challenge",
                "title": names.get((slug, session.challenge_id), session.challenge_id),
                "score": session.best_score,
                "href": f"/workshops/{slug}?challenge={session.challenge_id}",
            }
        )
    # 4. something new
    for course, snap in courses:
        if snap and course.id not in enrolled:
            out.append(
                {
                    "reason": "new_course",
                    "title": pick(snap["title"], lang),
                    "language": served(snap["languages"], lang),
                    "href": f"/courses/{course.slug}",
                }
            )
    seen: set[str] = set()
    return [r for r in out if not (r["href"] in seen or seen.add(r["href"]))][:limit]
