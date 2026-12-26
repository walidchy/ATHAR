"""A draft lesson, quiz and workshop made from reviewed steps.

Everything a learner will read here was said in the recording, or comes from the
hand-written lexicon. Templates only frame it. Drafts stay drafts until a person
approves them.
"""

from __future__ import annotations

from typing import Any

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.i18n import ui_language
from app.models.entities import (
    Course,
    CourseModule,
    Lesson,
    LessonSource,
    ProcessStep,
    Question,
    Quiz,
    SimulationDefinition,
    Skill,
    Source,
)
from app.services.ingestion.extract import find_measures
from app.services.library import lexicon_terms
from app.services.simulations import process

T = {
    "description": {
        "en": "A lesson made from a recording by {who}. Every step opens the moment where it is shown.",
        "fr": "Une leçon tirée d'un enregistrement de {who}. Chaque étape ouvre le moment où elle est montrée.",
        "ar": "درس مأخوذ من تسجيل لـ{who}. كل خطوة تفتح اللحظة التي تظهر فيها.",
    },
    "intro": {
        "en": "{who} shows the work in a recording of {length}. The steps below are in their own words. Press one to watch it.",
        "fr": "{who} montre le travail dans un enregistrement de {length}. Les étapes ci-dessous reprennent ses mots. Touchez-en une pour la regarder.",
        "ar": "يعرض {who} العمل في تسجيل مدته {length}. الخطوات أدناه بكلماته. المس واحدة لمشاهدتها.",
    },
    "objective": {
        "en": "Put the gestures of this recording back in order and name the tool of each one",
        "fr": "Remettre dans l'ordre les gestes de cet enregistrement et nommer l'outil de chacun",
        "ar": "ترتيب حركات هذا التسجيل وتسمية أداة كل واحدة",
    },
    "safety": {
        "en": "Watching a recording is not training. Real tools and materials are learned beside a craftsperson.",
        "fr": "Regarder un enregistrement n'est pas une formation. Les vrais outils et matériaux s'apprennent auprès d'un artisan.",
        "ar": "مشاهدة تسجيل ليست تكويناً. الأدوات والمواد الحقيقية تُتعلم بجانب صانع.",
    },
    "skill": {
        "en": "Following the gestures: {title}",
        "fr": "Suivre les gestes : {title}",
        "ar": "تتبع الحركات: {title}",
    },
    "q_order": {
        "en": "Put the gestures in the order shown in the recording.",
        "fr": "Remettez les gestes dans l'ordre de l'enregistrement.",
        "ar": "رتّب الحركات كما ظهرت في التسجيل.",
    },
    "q_order_why": {
        "en": "This is the order in which they are shown.",
        "fr": "C'est l'ordre dans lequel ils sont montrés.",
        "ar": "هذا هو الترتيب الذي ظهرت به.",
    },
    "q_tool": {
        "en": "Which tool is used here: “{step}”?",
        "fr": "Quel outil sert ici : « {step} » ?",
        "ar": "أي أداة تُستعمل هنا: «{step}»؟",
    },
    "q_tool_why": {
        "en": "It is named at this moment of the recording.",
        "fr": "Il est nommé à ce moment de l'enregistrement.",
        "ar": "ذُكرت في هذه اللحظة من التسجيل.",
    },
    "q_number": {
        "en": "Complete what is said in the recording: “{sentence}”",
        "fr": "Complétez ce qui est dit dans l'enregistrement : « {sentence} »",
        "ar": "أكمل ما قيل في التسجيل: «{sentence}»",
    },
    "bench": {"en": "Bench: {title}", "fr": "Établi : {title}", "ar": "طاولة: {title}"},
    "bench_about": {
        "en": "Put the gestures of the recording back in order, then choose the tool of each one.",
        "fr": "Remettez dans l'ordre les gestes de l'enregistrement, puis choisissez l'outil de chacun.",
        "ar": "رتّب حركات التسجيل ثم اختر أداة كل واحدة.",
    },
    "bench_limit": {
        "en": "It checks that you remember the sequence. It cannot check your hands.",
        "fr": "Il vérifie que vous retenez l'enchaînement. Il ne peut pas vérifier vos mains.",
        "ar": "تتحقق من أنك تتذكر التسلسل، ولا تستطيع التحقق من يديك.",
    },
    "bench_go": {
        "en": "Now put the gestures back in order.",
        "fr": "À vous de remettre les gestes dans l'ordre.",
        "ar": "الآن رتّب الحركات.",
    },
    "cite": {"en": "The recording itself", "fr": "L'enregistrement lui-même", "ar": "التسجيل نفسه"},
}
EDITABLE = ("draft", "changes_requested")


def _clock(seconds: float) -> str:
    return f"{int(seconds // 60)}:{int(seconds % 60):02d}"


def _spread(items: list[Any], count: int) -> list[Any]:
    if len(items) <= count:
        return items
    return [items[round(i * (len(items) - 1) / (count - 1))] for i in range(count)]


def draft_course(db: Session, source: Source) -> Course:
    """Create or refresh the draft made from a recording. Refuses to touch a lesson under review or published."""
    lang = ui_language(source.language)
    steps = db.scalars(
        select(ProcessStep).where(ProcessStep.source_id == source.id).order_by(ProcessStep.order_index)
    ).all()
    who = source.creator or source.title
    course = db.scalar(select(Course).where(Course.source_id == source.id))
    if course is None:
        course = Course(
            slug=f"recording-{source.id[:8]}",
            craft_id=source.craft_id,
            source_id=source.id,
            origin="recording",
            status="draft",
            display_order=500,
        )
        db.add(course)
    elif course.status not in EDITABLE:
        raise ValueError("This lesson is under review or published; it can no longer be rebuilt.")
    course.title = {lang: source.title}
    course.description = {lang: T["description"][lang].format(who=who)}
    course.languages, course.difficulty = [lang], "beginner"
    course.objectives = [{lang: T["objective"][lang]}]
    course.safety_notice = T["safety"]
    course.estimated_minutes = max(3, round(source.duration_seconds / 60) + 3)
    db.flush()

    skill = db.scalar(select(Skill).where(Skill.craft_id == source.craft_id, Skill.slug == f"follow-{source.id[:8]}"))
    if skill is None:
        skill = Skill(craft_id=source.craft_id, slug=f"follow-{source.id[:8]}", order_index=900, review_status="draft")
        db.add(skill)
    skill.name = {lang: T["skill"][lang].format(title=source.title)}
    skill.description, skill.common_mistakes = {}, []

    module = course.modules[0] if course.modules else CourseModule(course_id=course.id)
    module.title = {lang: source.title}
    db.add(module)
    db.flush()
    lesson = module.lessons[0] if module.lessons else Lesson(module_id=module.id, course_id=course.id, slug="recording")
    lesson.title, lesson.summary = (
        {lang: source.title},
        {lang: source.description or T["description"][lang].format(who=who)},
    )
    lesson.video_source_id = source.id if source.kind in ("video", "audio") else None
    lesson.minutes, lesson.skill_slugs = course.estimated_minutes, [skill.slug]
    lesson.chapters = [{"title": {lang: s.title}, "start_seconds": s.start_seconds} for s in steps]

    terms = lexicon_terms()
    blocks: list[dict[str, Any]] = [
        {"type": "text", "body": {lang: T["intro"][lang].format(who=who, length=_clock(source.duration_seconds))}}
    ]
    for s in steps:
        blocks.append(
            {
                "type": "clip",
                "step": s.id,
                "title": {lang: s.title},
                "body": {lang: s.detail},
                "start_seconds": s.start_seconds,
                "end_seconds": s.end_seconds,
                "keyframe": s.keyframe_id,
                "tools": s.tools,
                "materials": s.materials,
            }
        )
        blocks += [
            {"type": "warning", "origin": "said", "at_seconds": s.start_seconds, "body": {lang: quote}}
            for quote in s.cautions
        ]
    named = list(dict.fromkeys(t for s in steps for t in [*s.tools, *s.materials]))
    # cautions written by people in the lexicon, shown as such; never generated
    blocks += [
        {"type": "warning", "origin": "lexicon", "body": terms[t]["caution"]}
        for t in named
        if terms.get(t, {}).get("caution")
    ]
    if named:
        blocks.append({"type": "terms", "ids": named})

    bench = _draft_bench(db, source, steps, lang)
    if bench is not None:
        blocks.append(
            {"type": "workshop", "slug": bench.slug, "challenge": "order", "body": {lang: T["bench_go"][lang]}}
        )
        lesson.workshop_slug, lesson.challenge_id = bench.slug, "order"
        course.workshop_slug = bench.slug
    else:
        lesson.workshop_slug = lesson.challenge_id = course.workshop_slug = None
    lesson.blocks = blocks
    db.add(lesson)
    db.flush()
    db.execute(delete(LessonSource).where(LessonSource.lesson_id == lesson.id))
    db.add(LessonSource(lesson_id=lesson.id, source_id=source.id, note={lang: T["cite"][lang]}))
    _draft_quiz(db, course, lesson, skill, steps, lang)
    db.flush()
    db.refresh(course)
    return course


def _draft_bench(db: Session, source: Source, steps: list[ProcessStep], lang: str) -> SimulationDefinition | None:
    slug = f"bench-{source.id[:8]}"
    bench = db.scalar(select(SimulationDefinition).where(SimulationDefinition.slug == slug))
    config = {
        "steps": [
            {
                "id": s.id,
                "title": s.title,
                "start_seconds": s.start_seconds,
                "end_seconds": s.end_seconds,
                "keyframe": s.keyframe_id,
                "tools": s.tools,
            }
            for s in steps
        ]
    }
    used = {t for s in steps for t in s.tools}
    # a few tools of the same craft that were not used make the choice a real one
    config["distractors"] = [t["id"] for t in lexicon_terms().values() if t["kind"] == "tool" and t["id"] not in used][
        : max(0, 4 - len(used))
    ]
    if not process.challenges(config):
        if bench is not None:
            bench.is_published = False
            bench.config = config
        return None
    if bench is None:
        bench = SimulationDefinition(
            slug=slug,
            kind="process",
            craft_id=source.craft_id,
            source_id=source.id,
            is_published=False,
            display_order=500,
        )
        db.add(bench)
    bench.title = {lang: T["bench"][lang].format(title=source.title)}
    bench.description, bench.limitation = {lang: T["bench_about"][lang]}, {lang: T["bench_limit"][lang]}
    bench.config = config
    bench.challenge_skills = {c["id"]: [f"follow-{source.id[:8]}"] for c in process.challenges(config)}
    db.flush()
    return bench


def _draft_quiz(db: Session, course: Course, lesson: Lesson, skill: Skill, steps: list[ProcessStep], lang: str) -> None:
    quiz = db.scalar(select(Quiz).where(Quiz.lesson_id == lesson.id))
    if quiz is None:
        quiz = Quiz(course_id=course.id, lesson_id=lesson.id)
        db.add(quiz)
    quiz.title = lesson.title
    db.flush()
    # questions a person wrote or corrected are kept; machine drafts are replaced
    db.execute(delete(Question).where(Question.quiz_id == quiz.id, Question.origin == "draft"))
    kept = len(db.scalars(select(Question.id).where(Question.quiz_id == quiz.id)).all())
    terms = lexicon_terms()
    drafts: list[Question] = []

    def add(
        kind: str, prompt: str, why: str, options: list[dict[str, Any]], answer: Any, at: float, **extra: Any
    ) -> None:
        drafts.append(
            Question(
                quiz_id=quiz.id,
                question_type=kind,
                prompt={lang: prompt},
                explanation={lang: why},
                options=options,
                answer=answer,
                skill_id=skill.id,
                evidence_seconds=at,
                origin="draft",
                order_index=kept + len(drafts),
                **extra,
            )
        )

    if len(steps) >= 3:
        chosen = _spread(steps, 5)
        shuffled = process.shuffled([s.id for s in chosen], quiz.id)
        by_id = {s.id: s for s in chosen}
        add(
            "order",
            T["q_order"][lang],
            T["q_order_why"][lang],
            [{"key": i, "label": {lang: by_id[i].title}} for i in shuffled],
            [s.id for s in chosen],
            chosen[0].start_seconds,
        )

    used = list(dict.fromkeys(t for s in steps for t in s.tools))
    pool = used + [t["id"] for t in terms.values() if t["kind"] == "tool" and t["id"] not in used]
    for s in [s for s in steps if len(s.tools) == 1][:2]:
        right = s.tools[0]
        choices = [right, *[t for t in pool if t != right][:2]]
        if len(choices) == 3:
            order = process.shuffled(choices, s.id)
            add(
                "single",
                T["q_tool"][lang].format(step=s.title),
                T["q_tool_why"][lang],
                [{"key": t, "label": terms[t]["names"]} for t in order],
                right,
                s.start_seconds,
            )

    seen: set[tuple[float, str]] = set()
    for s in steps:
        for m in find_measures(s.detail, s.start_seconds):
            if (m["value"], m["unit"]) in seen or len(seen) >= 2 or m["number"] not in m["sentence"]:
                continue
            seen.add((m["value"], m["unit"]))
            blank = m["sentence"].replace(m["number"], "…", 1)
            add(
                "number",
                T["q_number"][lang].format(sentence=blank),
                m["sentence"],
                [],
                m["value"],
                s.start_seconds,
                unit=m["unit"],
                tolerance=0.0 if float(m["value"]).is_integer() else 0.05,
            )
    db.add_all(drafts)
