"""Marking. One function per question type, all on the server."""

from __future__ import annotations

import math
from typing import Any

from app.models.entities import Question


def is_correct(q: Question, given: Any) -> bool:
    kind, want = q.question_type, q.answer
    if kind in ("single", "true_false"):
        return isinstance(given, str) and given == want
    if kind == "multiple":
        return isinstance(given, list) and all(isinstance(g, str) for g in given) and set(given) == set(want)
    if kind == "order":
        return isinstance(given, list) and given == want
    if kind == "match":
        return isinstance(given, dict) and given == want
    if kind == "number":
        if isinstance(given, str):
            try:
                given = float(given.replace(",", ".").strip())
            except ValueError:
                return False
        if isinstance(given, bool) or not isinstance(given, (int, float)) or not math.isfinite(given):
            return False
        return abs(given - float(want)) <= (q.tolerance or 0) + 1e-9
    return False


def valid_question(kind: str, options: list[dict[str, Any]], answer: Any) -> str | None:
    """Reason why a question cannot be marked, or None."""
    keys = [o.get("key") for o in options]
    if len(set(keys)) != len(keys):
        return "duplicate option keys"
    if kind in ("single", "true_false"):
        return None if len(keys) >= 2 and answer in keys else "the answer is not one of the options"
    if kind == "multiple":
        return None if isinstance(answer, list) and answer and set(answer) <= set(keys) else "answers must be options"
    if kind == "order":
        return (
            None
            if isinstance(answer, list) and sorted(answer) == sorted(keys) and len(keys) >= 3
            else "the order must use every option once"
        )
    if kind == "match":
        return (
            None
            if isinstance(answer, dict) and set(answer) == set(keys) and len(keys) >= 2
            else "every option needs a match"
        )
    if kind == "number":
        return (
            None if isinstance(answer, (int, float)) and not isinstance(answer, bool) else "the answer must be a number"
        )
    return "unknown question type"
