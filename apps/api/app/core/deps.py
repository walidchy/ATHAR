from __future__ import annotations

from typing import Iterable, Optional

from fastapi import Cookie, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import hash_token, utcnow
from app.models.entities import AuditLog, User, UserSession


def get_current_user_optional(
    request: Request,
    db: Session = Depends(get_db),
    athar_session: Optional[str] = Cookie(default=None),
) -> Optional[User]:
    settings = get_settings()
    token = athar_session or request.cookies.get(settings.session_cookie_name)
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.lower().startswith("bearer "):
            token = auth_header[7:].strip()
    if not token:
        return None
    token_hash = hash_token(token)
    sess = (
        db.query(UserSession)
        .filter(
            UserSession.token_hash == token_hash,
            UserSession.revoked_at.is_(None),
        )
        .first()
    )
    if not sess:
        return None
    exp = sess.expires_at
    if exp.tzinfo is None:
        from datetime import timezone
        exp = exp.replace(tzinfo=timezone.utc)
    if exp < utcnow():
        return None
    user = db.query(User).filter(User.id == sess.user_id, User.is_active.is_(True)).first()
    return user


def get_current_user(user: Optional[User] = Depends(get_current_user_optional)) -> User:
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
        )
    return user


def user_has_any_role(user: User, allowed_roles: Iterable[str]) -> bool:
    role_names = {r.name for r in user.roles}
    return bool(role_names.intersection(set(allowed_roles)))


def require_roles(*allowed_roles: str):
    def _dep(user: User = Depends(get_current_user)) -> User:
        if not user_has_any_role(user, allowed_roles):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient permissions for this operation.",
            )
        return user
    return _dep


def log_audit(
    db: Session,
    action: str,
    entity_type: str,
    entity_id: Optional[str] = None,
    actor: Optional[User] = None,
    metadata: Optional[dict] = None,
    ip_address: Optional[str] = None,
) -> None:
    entry = AuditLog(
        actor_id=actor.id if actor else None,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        details=metadata or {},
        ip_address=ip_address,
    )
    db.add(entry)
