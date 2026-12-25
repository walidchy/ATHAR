from __future__ import annotations

from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.deps import get_current_user, log_audit
from app.core.security import (
    generate_session_token,
    hash_password,
    hash_token,
    rate_limiter,
    session_expiry,
    utcnow,
    verify_password,
)
from app.models.entities import Role, User, UserProfile, UserRole, UserSession
from app.schemas.api_schemas import LoginRequest, RegisterRequest, UserOut

router = APIRouter(prefix="/auth", tags=["auth"])


def _user_out(user: User) -> UserOut:
    return UserOut(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        preferred_language=user.preferred_language,
        is_active=user.is_active,
        email_verified=user.email_verified,
        roles=[r.name for r in user.roles],
        created_at=user.created_at,
    )


def _issue_session_cookie(response: Response, db: Session, user: User, user_agent: str = "") -> str:
    settings = get_settings()
    raw_token = generate_session_token()
    db.add(
        UserSession(
            user_id=user.id,
            token_hash=hash_token(raw_token),
            expires_at=session_expiry(),
            user_agent=user_agent[:250],
        )
    )
    db.commit()
    response.set_cookie(
        key=settings.session_cookie_name,
        value=raw_token,
        httponly=True,
        samesite=settings.cookie_samesite,
        secure=settings.cookie_secure,
        max_age=settings.session_ttl_hours * 3600,
        path="/",
    )
    return raw_token


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register(
    payload: RegisterRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    ip = request.client.host if request.client else "unknown"
    if not rate_limiter.allow(f"reg:{ip}", max_requests=20, window_seconds=3600):
        raise HTTPException(status_code=429, detail="Too many registration attempts. Please try again later.")

    email_norm = payload.email.lower().strip()
    if db.query(User).filter(User.email == email_norm).first():
        raise HTTPException(status_code=409, detail="An account with this email already exists.")

    user = User(
        email=email_norm,
        password_hash=hash_password(payload.password),
        full_name=payload.full_name.strip(),
        preferred_language=payload.preferred_language,
        is_active=True,
        email_verified=False,
    )
    db.add(user)
    db.flush()

    learner_role = db.query(Role).filter(Role.name == "learner").first()
    if not learner_role:
        learner_role = Role(name="learner", description="Default learner account")
        db.add(learner_role)
        db.flush()
    db.add(UserRole(user_id=user.id, role_id=learner_role.id))
    db.add(UserProfile(user_id=user.id))
    log_audit(db, "auth.register", "user", user.id, actor=user, ip_address=ip)
    db.commit()
    db.refresh(user)

    _issue_session_cookie(response, db, user, request.headers.get("User-Agent", ""))
    return _user_out(user)


@router.post("/login", response_model=UserOut)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    ip = request.client.host if request.client else "unknown"
    if not rate_limiter.allow(f"login:{ip}", max_requests=30, window_seconds=900):
        raise HTTPException(status_code=429, detail="Too many login attempts. Please wait a few minutes.")

    email_norm = payload.email.lower().strip()
    user = db.query(User).filter(User.email == email_norm).first()
    if not user or not user.is_active or not verify_password(payload.password, user.password_hash):
        log_audit(db, "auth.login_failed", "user", email_norm, ip_address=ip)
        db.commit()
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    log_audit(db, "auth.login", "user", user.id, actor=user, ip_address=ip)
    db.commit()
    _issue_session_cookie(response, db, user, request.headers.get("User-Agent", ""))
    return _user_out(user)


@router.post("/logout")
def logout(
    response: Response,
    db: Session = Depends(get_db),
    athar_session: str | None = Cookie(default=None),
):
    settings = get_settings()
    if athar_session:
        token_hash = hash_token(athar_session)
        sess = db.query(UserSession).filter(UserSession.token_hash == token_hash).first()
        if sess:
            sess.revoked_at = utcnow()
            db.commit()
    response.delete_cookie(key=settings.session_cookie_name, path="/")
    return {"status": "signed_out"}


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return _user_out(user)
