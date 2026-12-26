from __future__ import annotations

from typing import Annotated

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.clock import aware, utcnow
from app.core.config import get_settings
from app.core.database import get_db
from app.core.i18n import request_language
from app.core.security import hash_token, rate_limiter
from app.models.entities import AuditLog, User, UserSession

Db = Annotated[Session, Depends(get_db)]
Lang = Annotated[str, Depends(request_language)]


def client_ip(request: Request) -> str:
    """The visitor's address, for the rate limits and the audit log.

    The web app passes X-Forwarded-For on exactly as it arrived. Behind a proxy that is
    whatever the visitor chose to send, followed by one entry per proxy. Only those last
    entries can be believed, so the address is counted from the end and the first entry,
    which anyone can write, is never used.
    """
    settings = get_settings()
    if settings.trust_proxy_headers:
        entries = [part.strip() for part in request.headers.get("x-forwarded-for", "").split(",") if part.strip()]
        if len(entries) >= settings.trusted_proxy_count >= 1:
            return entries[-settings.trusted_proxy_count][:64]
    return request.client.host if request.client else "unknown"


def session_token(request: Request) -> str | None:
    token = request.cookies.get(get_settings().session_cookie_name)
    if token:
        return token
    header = request.headers.get("authorization", "")
    return header[7:].strip() or None if header.lower().startswith("bearer ") else None


def optional_user(request: Request, db: Db) -> User | None:
    token = session_token(request)
    if not token:
        return None
    row = db.execute(
        select(User, UserSession)
        .join(UserSession, UserSession.user_id == User.id)
        .where(UserSession.token_hash == hash_token(token), UserSession.revoked_at.is_(None), User.is_active.is_(True))
    ).first()
    if not row or aware(row.UserSession.expires_at) < utcnow():
        return None
    return row.User


MaybeUser = Annotated[User | None, Depends(optional_user)]


def current_user(user: MaybeUser) -> User:
    if not user:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Authentication required.")
    return user


CurrentUser = Annotated[User, Depends(current_user)]


def require_roles(*allowed: str):
    def check(user: CurrentUser) -> User:
        if not user.has_role(*allowed):
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Insufficient permissions for this operation.")
        return user

    return check


Reviewer = Annotated[User, Depends(require_roles("reviewer", "admin"))]
Admin = Annotated[User, Depends(require_roles("admin"))]


def limit(request: Request, bucket: str, max_requests: int, window_seconds: int, subject: str | None = None) -> None:
    key = f"{bucket}:{subject or client_ip(request)}"
    if not rate_limiter.allow(key, max_requests, window_seconds):
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            "Too many requests. Please wait a moment and try again.",
            headers={"Retry-After": str(min(window_seconds, 900))},
        )


def audit(
    db: Session,
    action: str,
    entity_type: str,
    entity_id: str | None = None,
    actor: User | None = None,
    request: Request | None = None,
    **details: object,
) -> None:
    db.add(
        AuditLog(
            actor_id=actor.id if actor else None,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            details=details,
            ip_address=client_ip(request) if request else None,
        )
    )
