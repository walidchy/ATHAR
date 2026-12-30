from __future__ import annotations

from datetime import timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Request, Response, status
from pydantic import BaseModel, EmailStr, Field, StringConstraints
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError

from app.core.clock import aware, utcnow
from app.core.config import get_settings
from app.core.deps import CurrentUser, Db, MaybeUser, audit, limit, session_token
from app.core.mailer import deliver_later, queue_mail
from app.core.security import (
    generate_token,
    hash_password,
    hash_token,
    needs_rehash,
    session_expiry,
    verify_password,
)
from app.models.entities import AuthToken, Role, User, UserProfile, UserSession
from app.services.ai.llm import model_configured

router = APIRouter(prefix="/auth", tags=["Accounts"])

Password = Annotated[str, Field(min_length=10, max_length=128)]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)]
Language = Literal["en", "fr", "ar"]


class RegisterIn(BaseModel):
    full_name: Name
    email: EmailStr
    password: Password
    language: Language = "en"
    is_artisan: bool = False


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class EmailIn(BaseModel):
    email: EmailStr
    language: Language = "en"


class TokenIn(BaseModel):
    token: str = Field(min_length=20, max_length=128)


class ResetIn(TokenIn):
    password: Password


class ChangePasswordIn(BaseModel):
    current_password: str = Field(max_length=128)
    new_password: Password


MAIL = {
    "verify_email": {
        "en": ("Confirm your ATHAR address", "Open this link to confirm your address. It works for 48 hours:"),
        "fr": (
            "Confirmez votre adresse ATHAR",
            "Ouvrez ce lien pour confirmer votre adresse. Il est valable 48 heures :",
        ),
        "ar": ("أكد عنوانك في أثر", "افتح هذا الرابط لتأكيد عنوانك. يبقى صالحاً 48 ساعة:"),
    },
    "reset_password": {
        "en": (
            "Choose a new ATHAR password",
            "Open this link to choose a new password. It works for one hour. If you did not ask for it, ignore this message:",
        ),
        "fr": (
            "Choisissez un nouveau mot de passe ATHAR",
            "Ouvrez ce lien pour choisir un nouveau mot de passe. Il est valable une heure. Si vous n'avez rien demandé, ignorez ce message :",
        ),
        "ar": (
            "اختر كلمة مرور جديدة في أثر",
            "افتح هذا الرابط لاختيار كلمة مرور جديدة. يبقى صالحاً ساعة واحدة. إن لم تطلب ذلك فتجاهل الرسالة:",
        ),
    },
}


def user_payload(user: User) -> dict:
    return {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "language": user.preferred_language,
        "roles": sorted(r.name for r in user.roles),
        "email_verified": user.email_verified,
        "is_demo": user.is_demo,
    }


def _open_session(db: Db, user: User, request: Request, response: Response) -> None:
    s = get_settings()
    token = generate_token()
    db.add(
        UserSession(
            user_id=user.id,
            token_hash=hash_token(token),
            expires_at=session_expiry(),
            user_agent=request.headers.get("user-agent", "")[:255],
        )
    )
    response.set_cookie(
        s.session_cookie_name,
        token,
        max_age=s.session_ttl_hours * 3600,
        httponly=True,
        secure=s.cookie_secure,
        samesite=s.cookie_samesite,
        path="/",  # type: ignore[arg-type]
    )


def _send_token(db: Db, user: User, purpose: str, lang: str) -> str:
    """Queue a mail with a single-use link; returns the outbox id."""
    lang = lang if lang in ("en", "fr", "ar") else "en"
    db.execute(
        update(AuthToken)
        .where(AuthToken.user_id == user.id, AuthToken.purpose == purpose, AuthToken.used_at.is_(None))
        .values(used_at=utcnow())
    )
    token = generate_token()
    life = timedelta(hours=48) if purpose == "verify_email" else timedelta(hours=1)
    db.add(AuthToken(user_id=user.id, purpose=purpose, token_hash=hash_token(token), expires_at=utcnow() + life))
    subject, body = MAIL[purpose][lang]
    page = "verify-email" if purpose == "verify_email" else "reset-password"
    # the token sits after '#', so it never reaches server logs or referrers
    link = f"{get_settings().frontend_url.rstrip('/')}/{page}#{token}"
    return queue_mail(db, user.email, subject, f"{body}\n\n{link}\n").id


def _redeem(db: Db, token: str, purpose: str) -> User:
    row = db.scalar(select(AuthToken).where(AuthToken.token_hash == hash_token(token), AuthToken.purpose == purpose))
    if row is None or row.used_at is not None or aware(row.expires_at) < utcnow():
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "This link has expired or was already used.")
    row.used_at = utcnow()
    user = db.get(User, row.user_id)
    if user is None or not user.is_active:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "This link has expired or was already used.")
    return user


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(body: RegisterIn, request: Request, response: Response, db: Db):
    limit(request, "register", 8, 3600)
    email = body.email.lower()
    taken = HTTPException(status.HTTP_409_CONFLICT, "An account already uses this address.")
    if db.scalar(select(User.id).where(User.email == email)):
        raise taken
    names = ["learner"] + (["artisan"] if body.is_artisan else [])
    user = User(
        email=email,
        password_hash=hash_password(body.password),
        full_name=body.full_name,
        preferred_language=body.language,
    )
    user.roles = list(db.scalars(select(Role).where(Role.name.in_(names))))
    user.profile = UserProfile()
    db.add(user)
    try:
        db.flush()
    except IntegrityError:  # the same address, sent a second time while the first was being written
        raise taken from None
    _open_session(db, user, request, response)
    mail = _send_token(db, user, "verify_email", body.language)
    audit(db, "auth.register", "user", user.id, user, request)
    db.commit()
    deliver_later(mail)
    return user_payload(user)


@router.post("/login")
def login(body: LoginIn, request: Request, response: Response, db: Db):
    limit(request, "login", 20, 600)
    limit(request, "login-account", 8, 900, subject=body.email.lower())
    user = db.scalar(select(User).where(User.email == body.email.lower()))
    if not verify_password(body.password, user.password_hash if user else None) or not user or not user.is_active:
        audit(db, "auth.login_failed", "user", user.id if user else None, None, request)
        db.commit()
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Wrong address or password.")
    if needs_rehash(user.password_hash):
        user.password_hash = hash_password(body.password)
    _open_session(db, user, request, response)
    audit(db, "auth.login", "user", user.id, user, request)
    db.commit()
    return user_payload(user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(request: Request, response: Response, db: Db):
    token = session_token(request)
    if token:
        db.execute(update(UserSession).where(UserSession.token_hash == hash_token(token)).values(revoked_at=utcnow()))
        db.commit()
    response.delete_cookie(get_settings().session_cookie_name, path="/")


@router.get("/me")
def me(user: MaybeUser):
    return {"user": user_payload(user) if user else None}


@router.get("/options")
def options(db: Db):
    """What this install offers at its door, so the pages can say what will really happen.

    `mail` tells whether a link can be sent at all. `model` tells whether a language model is
    connected: without one the mentor quotes the lessons and no question leaves this server.
    `demo` lists the demo accounts of a local install; a production install refuses to start
    while they exist, and gets an empty list.
    """
    s = get_settings()
    demo: list[dict] = []
    if s.seed_demo_accounts and not s.is_production:
        from app.services.content import DEMO_ACCOUNTS

        # A demo account that recorded, gave a gesture or opened a place is a contributor from then on, and an
        # administrator can change its roles: the door names the ones it holds now. The role the account was
        # made for stays first, because the sign-in page calls the account by it.
        held = {u.email: {r.name for r in u.roles} for u in db.scalars(select(User).where(User.is_demo.is_(True)))}
        demo = [
            {
                "email": email,
                "password": password,
                "name": name,
                "roles": [r for r in made_for if r in held[email]] + sorted(held[email] - set(made_for)),
            }
            for email, password, name, made_for in DEMO_ACCOUNTS
            if email in held
        ]
    return {"mail": bool(s.smtp_host), "model": model_configured(), "demo": demo}


@router.post("/verify-email")
def verify_email(body: TokenIn, request: Request, db: Db):
    limit(request, "token", 20, 600)
    user = _redeem(db, body.token, "verify_email")
    user.email_verified = True
    audit(db, "auth.email_verified", "user", user.id, user, request)
    db.commit()
    return {"verified": True}


@router.post("/resend-verification", status_code=status.HTTP_202_ACCEPTED)
def resend_verification(request: Request, user: CurrentUser, db: Db):
    limit(request, "mail", 4, 3600, subject=user.id)
    if not user.email_verified:
        mail = _send_token(db, user, "verify_email", user.preferred_language)
        db.commit()
        deliver_later(mail)
    return {"queued": True}


@router.post("/forgot-password", status_code=status.HTTP_202_ACCEPTED)
def forgot_password(body: EmailIn, request: Request, db: Db):
    limit(request, "forgot", 6, 3600)
    user = db.scalar(select(User).where(User.email == body.email.lower(), User.is_active.is_(True)))
    if user:
        mail = _send_token(db, user, "reset_password", body.language)
        db.commit()
        deliver_later(mail)
    return {"queued": True}  # the same answer whether or not the account exists


@router.post("/reset-password")
def reset_password(body: ResetIn, request: Request, db: Db):
    limit(request, "token", 20, 600)
    user = _redeem(db, body.token, "reset_password")
    user.password_hash = hash_password(body.password)
    db.execute(
        update(UserSession)
        .where(UserSession.user_id == user.id, UserSession.revoked_at.is_(None))
        .values(revoked_at=utcnow())
    )
    audit(db, "auth.password_reset", "user", user.id, user, request)
    db.commit()
    return {"changed": True}


@router.post("/change-password")
def change_password(body: ChangePasswordIn, request: Request, user: CurrentUser, db: Db):
    limit(request, "change-password", 8, 900, subject=user.id)
    if user.is_demo:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Demo accounts keep their password.")
    if not verify_password(body.current_password, user.password_hash):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "The current password is wrong.")
    user.password_hash = hash_password(body.new_password)
    keep = hash_token(session_token(request) or "")
    db.execute(
        update(UserSession)
        .where(UserSession.user_id == user.id, UserSession.token_hash != keep, UserSession.revoked_at.is_(None))
        .values(revoked_at=utcnow())
    )
    audit(db, "auth.password_changed", "user", user.id, user, request)
    db.commit()
    return {"changed": True}


@router.get("/sessions")
def sessions(request: Request, user: CurrentUser, db: Db):
    here = hash_token(session_token(request) or "")
    rows = db.scalars(
        select(UserSession)
        .where(UserSession.user_id == user.id, UserSession.revoked_at.is_(None))
        .order_by(UserSession.created_at.desc())
    )
    return [
        {"id": r.id, "user_agent": r.user_agent, "created_at": aware(r.created_at), "current": r.token_hash == here}
        for r in rows
        if aware(r.expires_at) > utcnow()
    ]


@router.delete("/sessions/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
def revoke_session(session_id: str, user: CurrentUser, db: Db):
    row = db.get(UserSession, session_id)
    if row is None or row.user_id != user.id:
        raise HTTPException(404, "Session not found.")
    row.revoked_at = utcnow()
    db.commit()
