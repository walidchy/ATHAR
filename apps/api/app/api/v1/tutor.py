from __future__ import annotations

from typing import Annotated, Any, Literal

from fastapi import APIRouter, HTTPException, Request, status
from pydantic import BaseModel, StringConstraints
from sqlalchemy import select

from app.core.clock import aware, utcnow
from app.core.config import get_settings
from app.core.deps import CurrentUser, Db, Lang, MaybeUser, limit
from app.core.i18n import pick
from app.core.security import clean_text
from app.models.entities import Course, Craft, Lesson, TutorConversation, TutorMessage
from app.services import tutor
from app.services.retrieval.search import search

router = APIRouter(tags=["Tutor"])


class AskIn(BaseModel):
    question: Annotated[str, StringConstraints(strip_whitespace=True, max_length=600)] = ""
    mode: Literal["explain", "example", "guide", "quiz", "mistake", "source"] = "explain"
    conversation_id: str | None = None
    lesson_id: str | None = None
    course_slug: str | None = None
    craft_slug: str | None = None


class FeedbackIn(BaseModel):
    helpful: bool


def _message(m: TutorMessage) -> dict[str, Any]:
    return {
        "id": m.id,
        "role": m.role,
        "mode": m.mode,
        "content": m.content,
        "citations": m.citations,
        "grounding": m.grounding,
        "engine": m.engine,
        "payload": m.payload,
        "helpful": m.helpful,
        "created_at": aware(m.created_at),
    }


_UNASKED = ("quiz", "mistake")


def _own(db: Db, user: CurrentUser, conversation_id: str) -> TutorConversation:
    row = db.get(TutorConversation, conversation_id)
    if row is None or row.user_id != user.id:
        raise HTTPException(404, "Conversation not found.")
    return row


@router.post("/tutor/ask")
def ask(body: AskIn, user: CurrentUser, db: Db, lang: Lang, request: Request):
    limit(request, "tutor", get_settings().ai_requests_per_user_per_hour, 3600, subject=user.id)
    if body.mode in ("explain", "example", "guide", "source") and len(body.question) < 3:
        raise HTTPException(422, "Write a question first.")
    scope = tutor.Scope()
    if body.lesson_id and (lesson := db.get(Lesson, body.lesson_id)):
        course = db.get(Course, lesson.course_id)
        if course and course.status == "published":
            scope = tutor.Scope(course.craft_id, course.id, lesson.id)
    elif body.course_slug and (
        course := db.scalar(select(Course).where(Course.slug == body.course_slug, Course.status == "published"))
    ):
        scope = tutor.Scope(course.craft_id, course.id)
    elif body.craft_slug and (
        craft := db.scalar(select(Craft).where(Craft.slug == body.craft_slug, Craft.is_published.is_(True)))
    ):
        scope = tutor.Scope(craft.id)

    question = clean_text(body.question, 600)
    if body.conversation_id:
        conversation = _own(db, user, body.conversation_id)
        conversation.updated_at = utcnow()  # the list of conversations puts the one last spoken in first
    else:
        conversation = TutorConversation(
            user_id=user.id, course_id=scope.course_id, lesson_id=scope.lesson_id, title=question[:120] or body.mode
        )
        db.add(conversation)
        db.flush()
    asked = TutorMessage(conversation_id=conversation.id, role="user", mode=body.mode, content=question)
    db.add(asked)
    answer = tutor.reply(db, user, question, body.mode, lang, scope)
    payload = answer.payload | ({"question": question} if answer.grounding in ("not_found", "related") else {})
    message = TutorMessage(
        conversation_id=conversation.id,
        role="assistant",
        mode=body.mode,
        content=answer.content,
        citations=answer.citations,
        grounding=answer.grounding,
        engine=answer.engine,
        payload=payload,
    )
    db.add(message)
    db.commit()
    return {"conversation_id": conversation.id, "message": _message(message)}


@router.get("/tutor/conversations")
def conversations(user: CurrentUser, db: Db, lang: Lang):
    """A learner's own conversations, the one last spoken in first.

    Each says how it began (a typed question, or the mentor asked for a question or for the last mistake)
    and, when it was begun beside a lesson that can still be read, which lesson.
    """
    rows = db.execute(
        select(TutorConversation, Lesson, Course)
        .outerjoin(Lesson, Lesson.id == TutorConversation.lesson_id)
        .outerjoin(Course, Course.id == Lesson.course_id)
        .where(TutorConversation.user_id == user.id)
        .order_by(TutorConversation.updated_at.desc())
        .limit(60)
    ).all()
    out = []
    for talk, lesson, course in rows:
        began = "question"
        if talk.title in _UNASKED:
            # a conversation begun without a typed question was named after its mode; a typed word of the same spelling is still a question
            first = db.scalar(
                select(TutorMessage.content)
                .where(TutorMessage.conversation_id == talk.id, TutorMessage.role == "user")
                .order_by(TutorMessage.created_at)
                .limit(1)
            )
            began = "question" if first else talk.title
        readable = lesson is not None and course is not None and course.status == "published"
        out.append(
            {
                "id": talk.id,
                "title": talk.title if began == "question" else "",
                "began": began,
                "updated_at": aware(talk.updated_at),
                "lesson": {"title": pick(lesson.title, lang), "href": f"/learn/{course.slug}/{lesson.slug}"}
                if readable
                else None,
            }
        )
    return out


@router.get("/tutor/conversations/{conversation_id}")
def conversation(conversation_id: str, user: CurrentUser, db: Db):
    row = _own(db, user, conversation_id)
    messages = db.scalars(
        select(TutorMessage).where(TutorMessage.conversation_id == row.id).order_by(TutorMessage.created_at)
    )
    return {"id": row.id, "title": row.title, "messages": [_message(m) for m in messages]}


@router.delete("/tutor/conversations/{conversation_id}", status_code=status.HTTP_204_NO_CONTENT)
def forget(conversation_id: str, user: CurrentUser, db: Db):
    db.delete(_own(db, user, conversation_id))
    db.commit()


@router.post("/tutor/messages/{message_id}/feedback")
def feedback(message_id: str, body: FeedbackIn, user: CurrentUser, db: Db):
    message = db.get(TutorMessage, message_id)
    if message is None or message.role != "assistant":
        raise HTTPException(404, "Message not found.")
    _own(db, user, message.conversation_id)
    message.helpful = body.helpful
    db.commit()
    return {"saved": True}


@router.get("/search")
def search_all(q: str, db: Db, lang: Lang, request: Request, user: MaybeUser, craft: str | None = None):
    """Public search over crafts, lessons and approved recordings. `craft` keeps it inside one craft."""
    limit(request, "search", 60, 60, subject=user.id if user else None)
    query = clean_text(q, 200)
    craft_id = None
    if craft:
        craft_id = db.scalar(select(Craft.id).where(Craft.slug == craft, Craft.is_published.is_(True)))
        if craft_id is None:
            raise HTTPException(404, "Craft not found.")
    result = search(db, query, lang=lang, craft_id=craft_id, k=12)
    hits = tutor.cite(db, result.hits, lang)
    seen: set[str] = set()
    unique = [h for h in hits if h.get("href") and not (h["href"] in seen or seen.add(h["href"]))]
    return {"query": query, "grounded": result.grounded, "related": result.related, "hits": unique[:8]}
