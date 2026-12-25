from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.entities import LearnerSkill, Question, QuestionAnswer, QuestionOption, Quiz, QuizAttempt, User
from app.schemas.api_schemas import QuizSubmitRequest

router = APIRouter(prefix="/assessments", tags=["assessments"])


@router.get("/quizzes/{quiz_id}")
def get_quiz(quiz_id: str, db: Session = Depends(get_db)):
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found.")
    questions = db.query(Question).filter(Question.quiz_id == quiz.id).order_by(Question.order_index).all()
    q_out = []
    for q in questions:
        opts = db.query(QuestionOption).filter(QuestionOption.question_id == q.id).order_by(QuestionOption.order_index).all()
        q_out.append({
            "id": q.id,
            "question_type": q.question_type,
            "prompt": q.prompt,
            "options": [{"value_key": o.value_key, "label": o.label} for o in opts],
        })
    return {
        "id": quiz.id,
        "course_id": quiz.course_id,
        "title": quiz.title,
        "description": quiz.description,
        "passing_score": quiz.passing_score,
        "questions": q_out,
    }


@router.post("/quizzes/{quiz_id}/submit")
def submit_quiz(
    quiz_id: str,
    payload: QuizSubmitRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found.")
    questions = db.query(Question).filter(Question.quiz_id == quiz.id).order_by(Question.order_index).all()
    if not questions:
        raise HTTPException(status_code=400, detail="Quiz has no questions.")

    correct_count = 0
    feedback = []
    attempt = QuizAttempt(quiz_id=quiz.id, user_id=user.id, total_questions=len(questions))
    db.add(attempt)
    db.flush()

    for q in questions:
        submitted = payload.answers.get(q.id)
        expected = q.correct_answer_json
        is_correct = False
        if q.question_type in ("mcq", "true_false"):
            is_correct = str(submitted).strip().lower() == str(expected).strip().lower()
        elif q.question_type == "multi_answer":
            sub_set = set(submitted) if isinstance(submitted, list) else set()
            exp_set = set(expected) if isinstance(expected, list) else set()
            is_correct = sub_set == exp_set and len(exp_set) > 0
        elif q.question_type == "ordering":
            is_correct = isinstance(submitted, list) and submitted == expected
        elif q.question_type == "numeric":
            try:
                is_correct = abs(float(submitted) - float(expected)) <= float(q.numeric_tolerance or 0.5)
            except (TypeError, ValueError):
                is_correct = False

        if is_correct:
            correct_count += 1
            if q.skill_id:
                ls = db.query(LearnerSkill).filter(LearnerSkill.user_id == user.id, LearnerSkill.skill_id == q.skill_id).first()
                if not ls:
                    ls = LearnerSkill(user_id=user.id, skill_id=q.skill_id, status="practicing", mastery_score=50.0, evidence_count=1)
                    db.add(ls)
                else:
                    ls.mastery_score = min(100.0, round(ls.mastery_score + 20.0, 1))
                    ls.evidence_count += 1
                    ls.status = "completed" if ls.mastery_score >= 85.0 else "practicing"

        db.add(QuestionAnswer(attempt_id=attempt.id, question_id=q.id, answer_json=submitted, is_correct=is_correct))
        feedback.append({
            "question_id": q.id,
            "is_correct": is_correct,
            "correct_answer": expected,
            "explanation": q.explanation,
        })

    score_pct = round((correct_count / len(questions)) * 100.0, 1)
    attempt.correct_count = correct_count
    attempt.score_percent = score_pct
    attempt.passed = score_pct >= quiz.passing_score
    db.commit()

    return {
        "attempt_id": attempt.id,
        "score_percent": score_pct,
        "passed": attempt.passed,
        "correct_count": correct_count,
        "total_questions": len(questions),
        "passing_score": quiz.passing_score,
        "feedback": feedback,
        "disclaimer": "Theoretical knowledge check only — does not certify real-world physical craft mastery.",
    }
