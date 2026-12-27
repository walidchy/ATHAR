from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import select

from app.core.deps import CurrentUser, Db, Lang, MaybeUser, limit
from app.core.i18n import pick
from app.models.entities import Course, Question, Quiz, QuizAttempt
from app.services import learning
from app.services.publishing import current_snapshot
from app.services.quizzes import is_correct
from app.services.tutor import public_question

router = APIRouter(prefix="/quizzes", tags=["Assessments"])


class SubmitIn(BaseModel):
    answers: dict[str, Any] = Field(max_length=60)


class CheckIn(BaseModel):
    answer: Any = None


def _live_quiz(db: Db, quiz_id: str) -> tuple[Quiz, Course]:
    quiz = db.get(Quiz, quiz_id)
    course = db.get(Course, quiz.course_id) if quiz else None
    if quiz is None or course is None or course.status != "published":
        raise HTTPException(404, "Quiz not found.")
    snap = current_snapshot(db, course)
    if quiz.lesson_id and (snap is None or quiz.lesson_id not in learning.lesson_ids(snap)):
        raise HTTPException(404, "Quiz not found.")
    return quiz, course


def solution(q: Question, lang: str) -> dict[str, Any]:
    labels = {o["key"]: pick(o["label"], lang) for o in q.options}
    if q.question_type == "match":
        # the arrow points the way the sentence is read
        arrow = "←" if lang == "ar" else "→"
        shown: Any = [f"{labels[o['key']]} {arrow} {pick(o['match'], lang)}" for o in q.options]
    elif q.question_type in ("multiple", "order"):
        shown = [labels[k] for k in q.answer]
    elif q.question_type == "number":
        # a degree sign touches its figure, a unit written in letters does not
        shown = [f"{q.answer:g}°" if q.unit == "°" else f"{q.answer:g} {q.unit}".strip()]
    else:
        shown = [labels.get(q.answer, str(q.answer))]
    return {"solution": shown, "explanation": pick(q.explanation, lang), "evidence_seconds": q.evidence_seconds}


@router.get("/{quiz_id}")
def quiz(quiz_id: str, db: Db, lang: Lang, user: MaybeUser):
    row, _ = _live_quiz(db, quiz_id)
    best = None
    if user:
        best = db.scalar(
            select(QuizAttempt.score_percent)
            .where(QuizAttempt.quiz_id == row.id, QuizAttempt.user_id == user.id)
            .order_by(QuizAttempt.score_percent.desc())
        )
    return {
        "id": row.id,
        "title": pick(row.title, lang),
        "passing_score": row.passing_score,
        "best_score": best,
        "questions": [public_question(q, lang) for q in row.questions],
    }


@router.post("/{quiz_id}/submit")
def submit(quiz_id: str, body: SubmitIn, user: CurrentUser, db: Db, lang: Lang, request: Request):
    limit(request, "quiz", 60, 600, subject=user.id)
    row, course = _live_quiz(db, quiz_id)
    questions = row.questions
    if not questions:
        raise HTTPException(409, "This quiz has no questions.")
    results, stored = [], []
    for q in questions:
        given = body.answers.get(q.id)
        ok = is_correct(q, given)
        results.append({"question_id": q.id, "correct": ok, **solution(q, lang)})
        stored.append({"question_id": q.id, "answer": given if len(str(given)) < 500 else None, "correct": ok})
        if q.skill_id:
            learning.add_evidence(db, user.id, [q.skill_id], "question", q.id, 1.0 if ok else 0.0)
    right = sum(1 for r in results if r["correct"])
    score = round(100 * right / len(questions), 1)
    attempt = QuizAttempt(
        quiz_id=row.id,
        user_id=user.id,
        score_percent=score,
        passed=score >= row.passing_score,
        total_questions=len(questions),
        correct_count=right,
        answers=stored,
    )
    db.add(attempt)
    db.flush()
    percent = None
    if row.lesson_id:
        if attempt.passed:
            learning.progress_row(db, user, course, row.lesson_id).completed = True
            db.flush()
        percent = learning.refresh_course_progress(db, user, course, row.lesson_id).progress_percent
    earned = learning.award(db, user)
    db.commit()
    return {
        "score": score,
        "passed": attempt.passed,
        "correct": right,
        "total": len(questions),
        "results": results,
        "course_percent": percent,
        "earned": earned,
    }


@router.post("/questions/{question_id}/check")
def check_one(question_id: str, body: CheckIn, user: CurrentUser, db: Db, lang: Lang, request: Request):
    """Practice with the tutor. Nothing is recorded and no skill moves."""
    limit(request, "quiz", 60, 600, subject=user.id)
    q = db.get(Question, question_id)
    if q is None:
        raise HTTPException(404, "Question not found.")
    _live_quiz(db, q.quiz_id)
    return {"correct": is_correct(q, body.answer), **solution(q, lang)}
