from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import func, text
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.deps import require_roles
from app.models.entities import (
    AIUsageRecord,
    AuditLog,
    Course,
    IngestionJob,
    KnowledgeChunk,
    KnowledgeRelationship,
    SimulationSession,
    Source,
    User,
    WorkshopProject,
)
from app.services.evaluation.evaluator import run_eval_suite

router = APIRouter(tags=["admin-health"])


@router.get("/health")
def health_check(db: Session = Depends(get_db)):
    settings = get_settings()
    db_ok = True
    try:
        db.execute(text("SELECT 1"))
    except Exception:
        db_ok = False
    return {
        "status": "ok" if db_ok else "degraded",
        "service": "athar-api",
        "environment": settings.app_env,
        "database": "connected" if db_ok else "error",
        "ai_llm_provider": settings.ai_llm_provider,
        "ai_embedding_provider": settings.ai_embedding_provider,
        "youtube_api_configured": bool(settings.youtube_api_key.strip()),
    }


@router.get("/admin/overview")
def admin_overview(
    admin: User = Depends(require_roles("admin", "reviewer")),
    db: Session = Depends(get_db),
):
    total_cost = db.query(func.coalesce(func.sum(AIUsageRecord.estimated_cost_usd), 0.0)).scalar() or 0.0
    return {
        "users_count": db.query(User).count(),
        "courses_published": db.query(Course).filter(Course.status == "published").count(),
        "courses_pending_review": db.query(Course).filter(Course.status.in_(["review_required", "draft", "generated"])).count(),
        "sources_count": db.query(Source).count(),
        "sources_blocked": db.query(Source).filter(Source.rights_status.in_(["RESTRICTED", "REVIEW_REQUIRED", "EMBED_ONLY"])).count(),
        "ingestion_jobs_active": db.query(IngestionJob).filter(IngestionJob.status.in_(["queued", "running"])).count(),
        "ingestion_jobs_failed": db.query(IngestionJob).filter(IngestionJob.status == "failed").count(),
        "knowledge_chunks": db.query(KnowledgeChunk).count(),
        "knowledge_edges": db.query(KnowledgeRelationship).count(),
        "ai_requests_total": db.query(AIUsageRecord).count(),
        "ai_estimated_cost_usd": round(float(total_cost), 6),
        "workshop_sessions": db.query(SimulationSession).count(),
        "workshop_projects_saved": db.query(WorkshopProject).count(),
    }


@router.get("/admin/users")
def list_users(
    admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    users = db.query(User).order_by(User.created_at.desc()).limit(100).all()
    return [
        {
            "id": u.id,
            "email": u.email,
            "full_name": u.full_name,
            "roles": [r.name for r in u.roles],
            "is_active": u.is_active,
            "preferred_language": u.preferred_language,
            "created_at": u.created_at.isoformat(),
        }
        for u in users
    ]


@router.get("/admin/audit")
def list_audit_logs(
    admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    rows = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(100).all()
    return [
        {
            "id": a.id,
            "actor_id": a.actor_id,
            "action": a.action,
            "entity_type": a.entity_type,
            "entity_id": a.entity_id,
            "details": a.details,
            "created_at": a.created_at.isoformat(),
        }
        for a in rows
    ]


@router.get("/admin/ai-usage")
def list_ai_usage(
    admin: User = Depends(require_roles("admin", "reviewer")),
    db: Session = Depends(get_db),
):
    rows = db.query(AIUsageRecord).order_by(AIUsageRecord.created_at.desc()).limit(100).all()
    return [
        {
            "id": r.id,
            "provider": r.provider,
            "model": r.model,
            "operation": r.operation,
            "duration_ms": r.duration_ms,
            "input_tokens": r.input_tokens,
            "output_tokens": r.output_tokens,
            "estimated_cost_usd": r.estimated_cost_usd,
            "success": r.success,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ]


@router.post("/admin/evaluation/run")
def run_evaluation(
    admin: User = Depends(require_roles("admin", "reviewer")),
    db: Session = Depends(get_db),
):
    return run_eval_suite(db, k=3)
