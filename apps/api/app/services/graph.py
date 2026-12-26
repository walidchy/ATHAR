"""Knowledge graph built from what is stored: skills, lessons, terms, workshops.

No edge is invented. Each one is derived from a published lesson, a workshop
definition or a reviewed step, and keeps a pointer to it.
"""

from __future__ import annotations

from typing import Any

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models.entities import (
    Course,
    Craft,
    KnowledgeEntity,
    KnowledgeRelationship,
    ProcessStep,
    SimulationDefinition,
    Skill,
    Source,
)
from app.services.library import lexicon_terms
from app.services.publishing import current_snapshot


def rebuild_graph(db: Session, craft: Craft) -> int:
    db.execute(delete(KnowledgeRelationship).where(KnowledgeRelationship.craft_id == craft.id))
    db.execute(delete(KnowledgeEntity).where(KnowledgeEntity.craft_id == craft.id))
    db.flush()
    nodes: dict[tuple[str, str], KnowledgeEntity] = {}
    edges: dict[tuple[str, str, str], KnowledgeRelationship] = {}
    terms = lexicon_terms()

    def node(kind: str, slug: str, label: dict[str, str], ref_type: str = "", ref_id: str = "") -> KnowledgeEntity:
        key = (kind, slug)
        if key not in nodes:
            nodes[key] = KnowledgeEntity(
                craft_id=craft.id, entity_type=kind, slug=slug, label=label, ref_type=ref_type, ref_id=ref_id
            )
            db.add(nodes[key])
            db.flush()
        return nodes[key]

    def edge(
        a: KnowledgeEntity, relation: str, b: KnowledgeEntity, source_id: str | None = None, at: float | None = None
    ) -> None:
        key = (a.id, relation, b.id)
        if key not in edges:
            edges[key] = KnowledgeRelationship(
                craft_id=craft.id,
                source_entity_id=a.id,
                relation_type=relation,
                target_entity_id=b.id,
                source_id=source_id,
                at_seconds=at,
            )

    def term(tid: str) -> KnowledgeEntity | None:
        t = terms.get(tid)
        return node(t["kind"], tid, t["names"], "term", tid) if t else None

    root = node("craft", craft.slug, craft.name, "craft", craft.slug)
    for tid in craft.tools:
        if (n := term(tid)) is not None:
            edge(root, "uses", n)
    for tid in craft.materials:
        if (n := term(tid)) is not None:
            edge(root, "made_of", n)
    skills = {
        s.slug: node("skill", s.slug, s.name, "skill", s.id)
        for s in db.scalars(select(Skill).where(Skill.craft_id == craft.id))
    }
    for s in skills.values():
        edge(root, "requires", s)

    for course in db.scalars(select(Course).where(Course.craft_id == craft.id, Course.status == "published")):
        snap = current_snapshot(db, course)
        if not snap:
            continue
        previous: KnowledgeEntity | None = None
        for lesson in (each for m in snap["modules"] for each in m["lessons"]):
            n = node("lesson", lesson["slug"], lesson["title"], "lesson", f"{course.slug}/{lesson['slug']}")
            cited = lesson["citations"][0]["source_id"] if lesson["citations"] else None
            for slug in lesson["skill_slugs"]:
                if slug in skills:
                    edge(n, "teaches", skills[slug], cited)
            for block in lesson["blocks"]:
                for tid in block.get("ids", []) if block.get("type") == "terms" else []:
                    if (t := term(tid)) is not None:
                        edge(n, "mentions", t, cited)
            if previous is not None:
                edge(previous, "leads_to", n)
            previous = n

    for sim in db.scalars(
        select(SimulationDefinition).where(
            SimulationDefinition.craft_id == craft.id, SimulationDefinition.is_published.is_(True)
        )
    ):
        shop = node("workshop", sim.slug, sim.title, "workshop", sim.slug)
        for slugs in (sim.challenge_skills or {}).values():
            for slug in slugs:
                if slug in skills:
                    edge(shop, "practises", skills[slug])

    approved = select(Source.id).where(
        Source.craft_id == craft.id, Source.review_status == "approved", Source.allow_publication.is_(True)
    )
    before: KnowledgeEntity | None = None
    for step in db.scalars(
        select(ProcessStep)
        .where(ProcessStep.source_id.in_(approved))
        .order_by(ProcessStep.source_id, ProcessStep.order_index)
    ):
        label: dict[str, Any] = {"en": step.title, "fr": step.title, "ar": step.title}
        n = node("step", f"{step.source_id[:8]}-{step.order_index}", label, "step", step.id)
        for tid in step.tools:
            if (t := term(tid)) is not None:
                edge(n, "uses", t, step.source_id, step.start_seconds)
        if before is not None and step.order_index > 0:
            edge(before, "leads_to", n, step.source_id, step.start_seconds)
        elif step.order_index == 0:
            edge(root, "shown_in", n, step.source_id, step.start_seconds)
        before = n
    db.add_all(edges.values())
    db.flush()
    return len(edges)
