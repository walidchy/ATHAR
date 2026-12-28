"""The pattern book of a bench: pieces to make once its exercises are done.

A model is an exercise like any other for the engine that judges it. What differs is what the learner is given: the
finished piece, drawn on its plate, as in the notebook of a workshop. So nothing in a model is a secret, and nothing in
it is a proof of skill either: the exercises teach, the book is where one practises.
"""

from __future__ import annotations

import json
from functools import lru_cache
from typing import Any

from app.core.config import content_root


@lru_cache(maxsize=8)
def load(kind: str) -> dict[str, Any]:
    """The book of a kind of bench. A bench cut from a recording has none, and an empty book says so."""
    path = content_root() / "simulations" / "models" / f"{kind}.json"
    if not path.exists():
        return {"version": "0", "families": [], "models": []}
    return json.loads(path.read_text(encoding="utf-8"))


@lru_cache(maxsize=8)
def models(kind: str) -> dict[str, dict[str, Any]]:
    return {model["id"]: model for model in load(kind)["models"]}
