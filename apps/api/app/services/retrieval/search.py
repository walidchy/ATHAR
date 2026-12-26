"""Hybrid search with an evidence gate.

BM25 finds the words, the vectors find the meaning. The gate then decides if the
best passage is really about the question. When it is not, the caller must say so.
"""

from __future__ import annotations

import logging
import math
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from threading import Lock

import httpx
import numpy as np
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.entities import KnowledgeChunk, PlatformSetting
from app.services.ai.embeddings import get_embedder
from app.services.retrieval.text import tokens

log = logging.getLogger("athar.search")
K1, B = 1.4, 0.6


@dataclass(slots=True)
class Row:
    id: str
    kind: str
    language: str
    craft_id: str | None
    course_id: str | None
    lesson_id: str | None
    source_id: str | None
    heading: str
    content: str
    start: float | None
    end: float | None
    bag: Counter[str]
    length: int


@dataclass(slots=True)
class Hit:
    row: Row
    score: float
    coverage: float  # share of the question's meaningful words found in the passage
    cosine: float


@dataclass
class Result:
    hits: list[Hit] = field(default_factory=list)
    grounded: bool = False  # a passage answers the question
    related: bool = False  # nothing answers it, but one passage is close enough to show as such
    closest: Hit | None = None


class Corpus:
    def __init__(self, stamp: str, embedder_name: str, records: list[KnowledgeChunk]) -> None:
        self.stamp, self.embedder = stamp, embedder_name
        self.rows: list[Row] = []
        self.postings: dict[str, list[int]] = defaultdict(list)
        vectors: list[np.ndarray | None] = []
        for r in records:
            # the heading counts twice: it names what the passage is about
            bag = Counter(tokens(f"{r.heading} {r.heading} {r.content}"))
            index = len(self.rows)
            self.rows.append(
                Row(
                    r.id,
                    r.kind,
                    r.language,
                    r.craft_id,
                    r.course_id,
                    r.lesson_id,
                    r.source_id,
                    r.heading,
                    r.content,
                    r.start_seconds,
                    r.end_seconds,
                    bag,
                    sum(bag.values()),
                )
            )
            for tok in bag:
                self.postings[tok].append(index)
            vectors.append(
                np.frombuffer(r.embedding, dtype=np.float32)
                if r.embedding and r.embedding_model == embedder_name
                else None
            )
        dim = next((len(v) for v in vectors if v is not None), 1)
        self.matrix = np.zeros((len(vectors), dim), dtype=np.float32)
        for i, v in enumerate(vectors):
            if v is not None and len(v) == dim:
                self.matrix[i] = v
        self.average = max(1.0, sum(r.length for r in self.rows) / max(1, len(self.rows)))

    def idf(self, token: str) -> float:
        n = len(self.postings.get(token, ()))
        return math.log(1 + (len(self.rows) - n + 0.5) / (n + 0.5))


_lock = Lock()
_corpus: Corpus | None = None


def get_corpus(db: Session) -> Corpus:
    global _corpus
    setting = db.get(PlatformSetting, "index")
    stamp = (setting.value or {}).get("stamp", "") if setting else ""
    name = get_embedder().name
    with _lock:
        if _corpus is None or _corpus.stamp != stamp or _corpus.embedder != name:
            _corpus = Corpus(stamp, name, list(db.scalars(select(KnowledgeChunk))))
        return _corpus


def search(
    db: Session,
    query: str,
    *,
    lang: str,
    craft_id: str | None = None,
    course_id: str | None = None,
    lesson_id: str | None = None,
    k: int = 6,
) -> Result:
    corpus = get_corpus(db)
    asked = list(dict.fromkeys(tokens(query)))
    if not asked or not corpus.rows:
        return Result()
    allowed = [
        i
        for i, r in enumerate(corpus.rows)
        # a recording exists in one language only, so it is offered in all of them
        if (r.language == lang or r.kind == "transcript")
        and (craft_id is None or r.craft_id == craft_id)
        and (course_id is None or r.course_id in (course_id, None))
    ]
    if not allowed:
        return Result()

    embedder = get_embedder()
    gate = embedder.gate
    cosines = np.zeros(len(corpus.rows), dtype=np.float32)
    semantic = False
    try:
        q = embedder.embed([query], query=True)[0]
        if len(q) == corpus.matrix.shape[1]:
            cosines, semantic = corpus.matrix @ q, True
    except (httpx.HTTPError, KeyError, ValueError) as exc:
        log.warning("query embedding failed (%s); lexical search only", type(exc).__name__)

    weights = {t: corpus.idf(t) for t in asked}
    total = sum(weights.values()) or 1.0
    hits: list[Hit] = []
    for i in allowed:
        row = corpus.rows[i]
        lexical = found = 0.0
        for tok, idf in weights.items():
            tf = row.bag.get(tok, 0)
            if tf:
                found += idf
                lexical += idf * tf * (K1 + 1) / (tf + K1 * (1 - B + B * row.length / corpus.average))
        cosine = float(cosines[i])
        if lexical == 0 and cosine < gate.fair[0]:
            continue
        score = 0.5 * lexical / (lexical + 5) + 0.5 * max(0.0, min(1.0, (cosine - 0.15) / 0.6))
        score += 0.06 if lesson_id and row.lesson_id == lesson_id else 0.0
        hits.append(Hit(row, score, found / total, cosine))
    hits.sort(key=lambda h: -h.score)
    hits = hits[: max(k, 1)]

    def evidence(h: Hit) -> int:
        if not semantic:
            # the model did not answer: words alone can suggest a passage, never vouch for it
            return 1 if h.coverage >= 0.7 else 0
        if h.cosine >= gate.certain or (h.cosine >= gate.strong[0] and h.coverage >= gate.strong[1]):
            return 2
        return 1 if h.cosine >= gate.fair[0] and h.coverage >= gate.fair[1] else 0

    best = max(hits[:3], key=evidence, default=None)
    level = evidence(best) if best else 0
    return Result(hits, level == 2, level == 1, best if level else None)
