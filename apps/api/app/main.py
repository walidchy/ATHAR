from __future__ import annotations

import logging
import uuid
from contextlib import asynccontextmanager
from urllib.parse import urlparse

from fastapi import APIRouter, FastAPI
from fastapi.responses import JSONResponse
from sqlalchemy import text
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.api.v1 import (
    admin,
    apprenticeships,
    assessments,
    atlas,
    auth,
    contributions,
    courses,
    gestures,
    learning,
    media,
    review,
    tutor,
    users,
    workshops,
)
from app.core.config import get_settings
from app.core.database import SessionLocal, migrate
from app.core.logging import configure_logging
from app.services.content import load_content
from app.services.ingestion.worker import worker

log = logging.getLogger("athar")
JSON_LIMIT = 256 * 1024
UPLOAD_LIMIT = contributions.CHUNK + 4096
UNSAFE = {"POST", "PUT", "PATCH", "DELETE"}


class _TooLarge(Exception):
    pass


class Guard:
    """Request ids, body limits, a same-origin check and response headers, in one ASGI layer."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app
        self.settings = get_settings()

    async def _refuse(
        self, scope: Scope, receive: Receive, send: Send, code: int, detail: str, request_id: str
    ) -> None:
        response = JSONResponse({"detail": detail, "request_id": request_id}, status_code=code)
        self._headers(response.raw_headers, request_id)
        await response(scope, receive, send)

    def _headers(self, headers: list[tuple[bytes, bytes]], request_id: str) -> None:
        have = {k.lower() for k, _ in headers}
        extra = {
            b"x-request-id": request_id.encode(),
            b"x-content-type-options": b"nosniff",
            b"x-frame-options": b"DENY",
            b"referrer-policy": b"strict-origin-when-cross-origin",
            b"permissions-policy": b"camera=(), microphone=(), geolocation=()",
            b"content-security-policy": b"default-src 'none'; frame-ancestors 'none'",
            b"cross-origin-resource-policy": b"same-site",
        }
        if self.settings.cookie_secure:
            extra[b"strict-transport-security"] = b"max-age=31536000; includeSubDomains"
        headers.extend((k, v) for k, v in extra.items() if k not in have)

    def _foreign(self, headers: dict[bytes, bytes]) -> bool:
        """A browser on another site is trying to act with this visitor's cookie."""
        origin = headers.get(b"origin", b"").decode("latin-1")
        if not origin:
            referer = headers.get(b"referer", b"").decode("latin-1")
            if not referer:
                return False  # not a browser form or script: cookies are SameSite=Lax anyway
            parsed = urlparse(referer)
            origin = f"{parsed.scheme}://{parsed.netloc}"
        host = headers.get(b"host", b"").decode("latin-1")
        return origin.rstrip("/") not in self.settings.origins and urlparse(origin).netloc != host

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        headers = dict(scope["headers"])
        given = headers.get(b"x-request-id", b"").decode("latin-1")
        request_id = given if 8 <= len(given) <= 64 and given.replace("-", "").isalnum() else uuid.uuid4().hex
        method, path = scope["method"], scope["path"]
        if method in UNSAFE:
            if self._foreign(headers):
                return await self._refuse(scope, receive, send, 403, "This request came from another site.", request_id)
            limit = UPLOAD_LIMIT if method == "PUT" and path.startswith("/api/v1/uploads/") else JSON_LIMIT
            declared = headers.get(b"content-length", b"")
            if declared.isdigit() and int(declared) > limit:
                return await self._refuse(scope, receive, send, 413, "The request is too large.", request_id)
        else:
            limit = JSON_LIMIT
        seen, started = 0, False

        async def counted() -> Message:
            nonlocal seen
            message = await receive()
            if message["type"] == "http.request":
                seen += len(message.get("body", b""))
                if seen > limit:
                    raise _TooLarge()
            return message

        async def tagged(message: Message) -> None:
            nonlocal started
            if message["type"] == "http.response.start":
                started = True
                self._headers(message.setdefault("headers", []), request_id)
            await send(message)

        try:
            await self.app(scope, counted, tagged)
        except _TooLarge:
            if not started:
                await self._refuse(scope, receive, send, 413, "The request is too large.", request_id)
        except Exception:
            log.exception("unhandled error on %s %s (%s)", method, path, request_id)
            if not started:
                await self._refuse(scope, receive, send, 500, "Something went wrong on our side.", request_id)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    configure_logging(settings.log_level)
    migrate()
    with SessionLocal() as db:
        load_content(db)
    if settings.worker_enabled:
        worker.start()
    yield
    worker.stop()


def create_app() -> FastAPI:
    settings = get_settings()
    docs = None if settings.is_production else "/docs"
    app = FastAPI(
        title="ATHAR — أثر",
        version="1.0.0",
        lifespan=lifespan,
        docs_url=docs,
        redoc_url=None,
        openapi_url=None if settings.is_production else "/openapi.json",
        description="Atlas of crafts, lessons, studios and the road from an artisan's recording to a reviewed lesson.",
    )
    api = APIRouter(prefix="/api/v1")

    @api.get("/health", tags=["System"])
    def health():
        with SessionLocal() as db:
            db.execute(text("SELECT 1"))
        return {
            "status": "ok",
            "database": "connected",
            "worker": worker.alive() if settings.worker_enabled else None,
            "version": app.version,
        }

    for module in (
        auth,
        users,
        atlas,
        courses,
        learning,
        assessments,
        workshops,
        tutor,
        contributions,
        gestures,
        apprenticeships,
        media,
        review,
        admin,
    ):
        api.include_router(module.router)
    app.include_router(api)

    @app.get("/", include_in_schema=False)
    def root():
        return {"name": "ATHAR — أثر", "tagline": "Human knowledge should never be lost.", "health": "/api/v1/health"}

    app.add_middleware(Guard)
    return app


app = create_app()
