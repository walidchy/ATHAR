from __future__ import annotations

import time
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.deps import get_current_user
from app.core.security import rate_limiter
from app.models.entities import AIUsageRecord, Course, TutorConversation, TutorMessage, User
from app.schemas.api_schemas import TutorAskRequest
from app.services.ai.providers import get_llm_provider
from app.services.evaluation.evaluator import retrieve_chunks

router = APIRouter(prefix="/tutor", tags=["tutor"])


@router.get("/conversations")
def list_conversations(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = (
        db.query(TutorConversation)
        .filter(TutorConversation.user_id == user.id)
        .order_by(TutorConversation.created_at.desc())
        .limit(30)
        .all()
    )
    return [
        {"id": c.id, "title": c.title, "course_id": c.course_id, "lesson_id": c.lesson_id, "created_at": c.created_at.isoformat()}
        for c in rows
    ]


@router.get("/conversations/{conversation_id}/messages")
def get_messages(conversation_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    convo = db.query(TutorConversation).filter(TutorConversation.id == conversation_id, TutorConversation.user_id == user.id).first()
    if not convo:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    msgs = db.query(TutorMessage).filter(TutorMessage.conversation_id == convo.id).order_by(TutorMessage.created_at).all()
    return [
        {
            "id": m.id,
            "role": m.role,
            "mode": m.mode,
            "content": m.content,
            "citations": m.citations,
            "ai_mode": m.ai_mode,
            "grounding_status": m.grounding_status,
            "created_at": m.created_at.isoformat(),
        }
        for m in msgs
    ]


@router.post("/ask")
def ask_tutor(
    payload: TutorAskRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    if not rate_limiter.allow(f"tutor:{user.id}", max_requests=settings.ai_requests_per_user_per_hour, window_seconds=3600):
        raise HTTPException(status_code=429, detail="Hourly AI Tutor quota reached. Please try again later.")

    convo: Optional[TutorConversation] = None
    if payload.conversation_id:
        convo = (
            db.query(TutorConversation)
            .filter(TutorConversation.id == payload.conversation_id, TutorConversation.user_id == user.id)
            .first()
        )
    if not convo:
        convo = TutorConversation(
            user_id=user.id,
            course_id=payload.course_id,
            lesson_id=payload.lesson_id,
            title=payload.question.strip()[:80],
        )
        db.add(convo)
        db.flush()

    db.add(TutorMessage(conversation_id=convo.id, role="user", mode=payload.mode, content=payload.question.strip()))
    db.flush()

    craft_id = None
    if payload.course_id:
        course = db.query(Course).filter(Course.id == payload.course_id).first()
        if course:
            craft_id = course.craft_id

    t0 = time.monotonic()
    chunks = retrieve_chunks(
        db,
        query=payload.question,
        craft_id=craft_id,
        course_id=payload.course_id,
        top_k=settings.ai_max_context_chunks,
    )
    llm = get_llm_provider()
    try:
        answer_text, grounding_status, in_tok, out_tok = llm.generate_grounded_answer(
            question=payload.question,
            mode=payload.mode,
            context_chunks=chunks,
            workshop_context=payload.workshop_context,
        )
        success = True
    except Exception as exc:
        answer_text = f"External AI provider failed ({type(exc).__name__}). Verify LLM configuration or switch AI_LLM_PROVIDER=local."
        grounding_status = "provider_error"
        in_tok, out_tok = 0, 0
        success = False
    duration_ms = int((time.monotonic() - t0) * 1000)

    citations = [
        {
            "source_id": c["source_id"],
            "source_title": c["source_title"],
            "creator": c["source_creator"],
            "chapter_title": c["chapter_title"],
            "start_seconds": c["start_seconds"],
            "end_seconds": c["end_seconds"],
            "score": c["score"],
            "excerpt": c["content"][:220],
        }
        for c in chunks[:3]
    ] if grounding_status in ("grounded", "partial") else []

    msg = TutorMessage(
        conversation_id=convo.id,
        role="assistant",
        mode=payload.mode,
        content=answer_text,
        citations=citations,
        ai_mode=f"{llm.name}:{llm.model}",
        grounding_status=grounding_status,
    )
    db.add(msg)
    db.add(
        AIUsageRecord(
            user_id=user.id,
            provider=llm.name,
            model=llm.model,
            operation=f"tutor_{payload.mode}",
            duration_ms=duration_ms,
            input_tokens=in_tok,
            output_tokens=out_tok,
            estimated_cost_usd=0.0 if llm.name == "local" else round((in_tok * 0.0000005) + (out_tok * 0.0000015), 6),
            success=success,
        )
    )
    db.commit()
    db.refresh(msg)

    return {
        "conversation_id": convo.id,
        "message_id": msg.id,
        "content": msg.content,
        "mode": msg.mode,
        "ai_mode": msg.ai_mode,
        "grounding_status": msg.grounding_status,
        "citations": citations,
        "duration_ms": duration_ms,
    }
