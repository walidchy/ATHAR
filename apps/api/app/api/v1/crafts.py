from __future__ import annotations

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import log_audit, require_roles
from app.models.entities import Course, Craft, KnowledgeEntity, KnowledgeRelationship, Skill, User
from app.schemas.api_schemas import CraftCreateRequest, CraftOut

router = APIRouter(prefix="/crafts", tags=["crafts"])


@router.get("", response_model=List[CraftOut])
def list_crafts(include_unpublished: bool = False, db: Session = Depends(get_db)):
    q = db.query(Craft)
    if not include_unpublished:
        q = q.filter(Craft.is_published.is_(True))
    return q.order_by(Craft.display_order, Craft.name_en).all()


@router.get("/{slug}")
def get_craft(slug: str, db: Session = Depends(get_db)):
    craft = db.query(Craft).filter(Craft.slug == slug).first()
    if not craft:
        raise HTTPException(status_code=404, detail="Craft not found.")
    courses = (
        db.query(Course)
        .filter(Course.craft_id == craft.id, Course.status == "published")
        .all()
    )
    skills = db.query(Skill).filter(Skill.craft_id == craft.id).all()
    return {
        "craft": CraftOut.model_validate(craft),
        "courses": [
            {
                "id": c.id,
                "slug": c.slug,
                "title": c.title,
                "title_ar": c.title_ar,
                "description": c.description,
                "difficulty": c.difficulty,
                "estimated_minutes": c.estimated_minutes,
                "workshop_slug": c.workshop_slug,
                "is_fixture": c.is_fixture,
            }
            for c in courses
        ],
        "skills": [
            {
                "id": s.id,
                "slug": s.slug,
                "name": s.name,
                "name_ar": s.name_ar,
                "description": s.description,
                "difficulty": s.difficulty,
                "related_tools": s.related_tools,
                "related_materials": s.related_materials,
                "safety_constraints": s.safety_constraints,
                "common_mistakes": s.common_mistakes,
            }
            for s in skills
        ],
    }


@router.post("", response_model=CraftOut, status_code=201)
def create_craft(
    payload: CraftCreateRequest,
    admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    if db.query(Craft).filter(Craft.slug == payload.slug).first():
        raise HTTPException(status_code=409, detail="Craft slug already exists.")
    craft = Craft(**payload.model_dump())
    db.add(craft)
    db.flush()
    db.add(
        KnowledgeEntity(
            craft_id=craft.id,
            entity_type="craft",
            slug=craft.slug,
            label=craft.name_en,
            description=craft.summary_en,
        )
    )
    log_audit(db, "craft.create", "craft", craft.id, actor=admin)
    db.commit()
    db.refresh(craft)
    return craft


@router.get("/{slug}/knowledge-graph")
def get_craft_knowledge_graph(slug: str, db: Session = Depends(get_db)):
    craft = db.query(Craft).filter(Craft.slug == slug).first()
    if not craft:
        raise HTTPException(status_code=404, detail="Craft not found.")
    nodes = db.query(KnowledgeEntity).filter(KnowledgeEntity.craft_id == craft.id).all()
    edges = db.query(KnowledgeRelationship).filter(KnowledgeRelationship.craft_id == craft.id).all()
    return {
        "craft": {"slug": craft.slug, "name_en": craft.name_en, "name_ar": craft.name_ar},
        "nodes": [
            {
                "id": n.id,
                "type": n.entity_type,
                "slug": n.slug,
                "label": n.label,
                "description": n.description,
                "meta": n.meta,
            }
            for n in nodes
        ],
        "edges": [
            {
                "id": e.id,
                "source": e.source_entity_id,
                "target": e.target_entity_id,
                "relation": e.relation_type,
                "evidence_note": e.evidence_note,
            }
            for e in edges
        ],
    }
