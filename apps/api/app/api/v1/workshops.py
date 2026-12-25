from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user, get_current_user_optional
from app.core.security import utcnow
from app.models.entities import (
    Achievement,
    SimulationDefinition,
    SimulationSession,
    User,
    WorkshopProject,
)
from app.schemas.api_schemas import ProjectSaveRequest, SimulationValidateRequest
from app.services.simulations.engine import validate_woodworking_state, validate_zellige_state

router = APIRouter(tags=["workshops"])


@router.get("/workshops")
def list_workshops(db: Session = Depends(get_db)):
    sims = db.query(SimulationDefinition).filter(SimulationDefinition.is_public.is_(True)).all()
    return [
        {
            "id": s.id,
            "slug": s.slug,
            "title": s.title,
            "workshop_type": s.workshop_type,
            "description": s.description,
            "limitation_notice": s.limitation_notice,
            "challenges": s.challenges,
            "version": s.version,
        }
        for s in sims
    ]


@router.get("/workshops/{slug}")
def get_workshop(slug: str, db: Session = Depends(get_db)):
    sim = db.query(SimulationDefinition).filter(SimulationDefinition.slug == slug).first()
    if not sim:
        raise HTTPException(status_code=404, detail="Workshop not found.")
    return {
        "id": sim.id,
        "slug": sim.slug,
        "title": sim.title,
        "workshop_type": sim.workshop_type,
        "description": sim.description,
        "limitation_notice": sim.limitation_notice,
        "challenges": sim.challenges,
        "version": sim.version,
    }


@router.post("/workshops/{slug}/validate")
def validate_workshop(
    slug: str,
    payload: SimulationValidateRequest,
    user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    sim = db.query(SimulationDefinition).filter(SimulationDefinition.slug == slug).first()
    if not sim:
        raise HTTPException(status_code=404, detail="Workshop not found.")

    if sim.workshop_type == "zellige_2d":
        report = validate_zellige_state(payload.challenge_id, payload.state_json, payload.hints_used)
    elif sim.workshop_type == "woodworking_3d":
        report = validate_woodworking_state(payload.challenge_id, payload.state_json, payload.hints_used)
    else:
        raise HTTPException(status_code=400, detail="Unsupported workshop type.")

    if user:
        sess = (
            db.query(SimulationSession)
            .filter(
                SimulationSession.simulation_id == sim.id,
                SimulationSession.user_id == user.id,
                SimulationSession.challenge_id == payload.challenge_id,
            )
            .first()
        )
        if not sess:
            sess = SimulationSession(
                simulation_id=sim.id,
                user_id=user.id,
                challenge_id=payload.challenge_id,
                attempts=0,
                hints_used=0,
            )
            db.add(sess)
        sess.state_json = payload.state_json
        sess.score = report["score"]
        sess.passed = report["passed"]
        sess.validation_report = report
        sess.attempts = (sess.attempts or 0) + 1
        sess.hints_used = payload.hints_used
        if report["passed"] and not sess.completed_at:
            sess.completed_at = utcnow()
            code = f"workshop_{sim.slug}_{payload.challenge_id}"[:64]
            if not db.query(Achievement).filter(Achievement.user_id == user.id, Achievement.code == code).first():
                db.add(
                    Achievement(
                        user_id=user.id,
                        code=code,
                        title=f"Workshop Practice: {sim.title} ({payload.challenge_id})",
                        description=f"Completed digital practice challenge with score {report['score']}%.",
                    )
                )
        db.commit()

    return report


@router.get("/projects")
def list_my_projects(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(WorkshopProject).filter(WorkshopProject.user_id == user.id).order_by(WorkshopProject.updated_at.desc()).all()
    return [
        {
            "id": p.id,
            "simulation_slug": p.simulation_slug,
            "title": p.title,
            "challenge_id": p.challenge_id,
            "score": p.score,
            "state_json": p.state_json,
            "is_public": p.is_public,
            "updated_at": p.updated_at.isoformat(),
        }
        for p in rows
    ]


@router.post("/projects", status_code=201)
def save_project(payload: ProjectSaveRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    proj = WorkshopProject(
        user_id=user.id,
        simulation_slug=payload.simulation_slug,
        title=payload.title.strip(),
        challenge_id=payload.challenge_id,
        state_json=payload.state_json,
        score=payload.score,
        is_public=payload.is_public,
    )
    db.add(proj)
    db.commit()
    db.refresh(proj)
    return {"id": proj.id, "title": proj.title, "score": proj.score, "simulation_slug": proj.simulation_slug}


@router.delete("/projects/{project_id}")
def delete_project(project_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    proj = db.query(WorkshopProject).filter(WorkshopProject.id == project_id, WorkshopProject.user_id == user.id).first()
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found.")
    db.delete(proj)
    db.commit()
    return {"status": "deleted"}
