from __future__ import annotations

import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.v1 import admin, assessments, auth, courses, crafts, learning, sources, tutor, users, workshops
from app.core.config import get_settings
from app.core.database import init_db
from app.core.logging import configure_logging


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    configure_logging(settings.log_level)
    init_db()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="ATHAR — أثر API",
        description="AI-powered Human Knowledge Transfer and Interactive Vocational Learning Platform.",
        version="0.1.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization", "X-Request-ID"],
    )

    @app.middleware("http")
    async def security_and_request_id_middleware(request: Request, call_next):
        req_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
        try:
            response = await call_next(request)
        except Exception:
            return JSONResponse(
                status_code=500,
                content={"detail": "An internal error occurred.", "request_id": req_id},
            )
        response.headers["X-Request-ID"] = req_id
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
        return response

    api_prefix = "/api/v1"
    app.include_router(admin.router, prefix=api_prefix)
    app.include_router(auth.router, prefix=api_prefix)
    app.include_router(users.router, prefix=api_prefix)
    app.include_router(crafts.router, prefix=api_prefix)
    app.include_router(courses.router, prefix=api_prefix)
    app.include_router(sources.router, prefix=api_prefix)
    app.include_router(learning.router, prefix=api_prefix)
    app.include_router(assessments.router, prefix=api_prefix)
    app.include_router(tutor.router, prefix=api_prefix)
    app.include_router(workshops.router, prefix=api_prefix)

    @app.get("/")
    def root():
        return {
            "name": "ATHAR — أثر",
            "tagline": "Human knowledge should never be lost.",
            "api_docs": "/docs",
            "health": "/api/v1/health",
        }

    return app


app = create_app()
