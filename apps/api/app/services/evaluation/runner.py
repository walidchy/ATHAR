"""Measures the search and its refusal gate on a hand-written question set.

The numbers are whatever the run produces. They are stored with the date and the
embedding model so nobody mistakes an old run for the current state.
"""

from __future__ import annotations

import json
from collections import defaultdict
from typing import Any

from sqlalchemy.orm import Session

from app.core.clock import utcnow
from app.core.config import content_root
from app.models.entities import PlatformSetting
from app.services.ai.embeddings import get_embedder
from app.services.retrieval.index import index_status
from app.services.retrieval.search import search
from app.services.tutor import cite


def _rank(db: Session, hits: list, lang: str, expect: list[str]) -> int:
    links = [c.get("href") or "" for c in cite(db, hits, lang)]
    return next(
        (i for i, href in enumerate(links, 1) if any(href.split("?")[0].rstrip("/").endswith("/" + e) for e in expect)),
        0,
    )


def run_evaluation(db: Session, store: bool = True) -> dict[str, Any]:
    data = json.loads((content_root() / "evaluation" / "questions.json").read_text(encoding="utf-8"))
    per: dict[str, dict[str, float]] = defaultdict(lambda: defaultdict(float))
    misses: list[dict[str, Any]] = []
    for case in data["answerable"]:
        result = search(db, case["q"], lang=case["lang"], k=6)
        rank = _rank(db, result.hits, case["lang"], case["expect"])
        shown = _rank(db, [result.closest], case["lang"], case["expect"]) if result.closest else 0
        stats = per[case["lang"]]
        stats["answerable"] += 1
        stats["hit1"] += rank == 1
        stats["hit3"] += 0 < rank <= 3
        stats["mrr"] += 1 / rank if rank else 0
        outcome = (
            ("answered" if 0 < rank <= 3 else "answered_wrong_passage")
            if result.grounded
            else ("closest_shown" if shown == 1 else "closest_wrong_passage")
            if result.related
            else "refused"
        )
        stats[outcome] += 1
        if outcome != "answered":
            top = result.hits[0] if result.hits else None
            misses.append(
                {
                    "lang": case["lang"],
                    "q": case["q"],
                    "outcome": outcome,
                    "rank": rank,
                    "cosine": round(top.cosine, 3) if top else None,
                    "words": round(top.coverage, 3) if top else None,
                }
            )
    for case in data["unanswerable"]:
        result = search(db, case["q"], lang=case["lang"], k=6)
        stats = per[case["lang"]]
        stats["unanswerable"] += 1
        outcome = (
            "wrongly_answered" if result.grounded else "shown_as_closest" if result.related else "refused_correctly"
        )
        stats[outcome] += 1
        if outcome != "refused_correctly":
            top = result.closest or result.hits[0]
            misses.append(
                {
                    "lang": case["lang"],
                    "q": case["q"],
                    "outcome": outcome,
                    "passage": top.row.heading,
                    "cosine": round(top.cosine, 3),
                    "words": round(top.coverage, 3),
                }
            )

    def rates(s: dict[str, float]) -> dict[str, Any]:
        a, u = s["answerable"] or 1, s["unanswerable"] or 1
        return {
            "answerable": int(s["answerable"]),
            "unanswerable": int(s["unanswerable"]),
            "retrieval": {
                "hit_at_1": round(s["hit1"] / a, 3),
                "hit_at_3": round(s["hit3"] / a, 3),
                "mrr": round(s["mrr"] / a, 3),
            },
            "answerable_outcomes": {
                k: round(s[k] / a, 3)
                for k in ("answered", "closest_shown", "refused", "answered_wrong_passage", "closest_wrong_passage")
            },
            "unanswerable_outcomes": {
                k: round(s[k] / u, 3) for k in ("refused_correctly", "shown_as_closest", "wrongly_answered")
            },
        }

    total: dict[str, float] = defaultdict(float)
    for stats in per.values():
        for key, value in stats.items():
            total[key] += value
    embedder = get_embedder()
    report = {
        "ran_at": utcnow().isoformat(),
        "dataset": data["version"],
        "embedder": embedder.name,
        "gate": {
            "certain": embedder.gate.certain,
            "strong": list(embedder.gate.strong),
            "fair": list(embedder.gate.fair),
        },
        "index": index_status(db),
        "overall": rates(total),
        "by_language": {lang: rates(s) for lang, s in sorted(per.items())},
        "misses": misses,
    }
    if store:
        db.merge(PlatformSetting(key="evaluation", value=report))
        db.commit()
    return report
