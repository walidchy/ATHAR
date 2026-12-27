"""Questions: what is shown of one, how an answer is marked, and what is said once it is. All on the server."""

from __future__ import annotations

import math
from typing import Any

from app.core.i18n import Lang, pick, served
from app.models.entities import Question
from app.services.retrieval.text import fold


def read_in(q: Question, lang: Lang) -> Lang:
    """The one language a question is read in, from its prompt to its last choice.

    A question drafted from a recording exists only in the words of that recording, while the tools it
    offers have a name in every language: the reader would get half of it in one, half in the other.
    """
    return served(list(q.prompt), lang)


def choices(q: Question, lang: Lang) -> list[dict[str, Any]]:
    """The choices of a question. For a matching one this gives the pairs away: only a reviewer sees it."""
    lang = read_in(q, lang)
    return [
        {"key": o["key"], "label": pick(o["label"], lang)}
        | ({"match": pick(o["match"], lang)} if o.get("match") else {})
        for o in q.options
    ]


def public_question(q: Question, lang: Lang) -> dict[str, Any]:
    """A question without anything that reveals its answer."""
    shown = choices(q, lang)
    item: dict[str, Any] = {
        "id": q.id,
        "type": q.question_type,
        "prompt": pick(q.prompt, lang),
        "options": [{"key": o["key"], "label": o["label"]} for o in shown],
        "unit": q.unit,
        "figure": q.figure,
    }
    if q.question_type == "match":
        # right-hand labels in alphabetical order, so position gives nothing away
        item["targets"] = sorted(
            ({"key": q.answer[o["key"]], "label": o["match"]} for o in shown),
            key=lambda t: fold(t["label"]),
        )
    return item


def solution(q: Question, lang: Lang) -> dict[str, Any]:
    """What is shown once a question is marked: the right answer in words, why, and where the recording says it."""
    lang, shown = read_in(q, lang), choices(q, lang)
    labels = {o["key"]: o["label"] for o in shown}
    if q.question_type == "match":
        # the arrow points the way the sentence is read
        arrow = "←" if lang == "ar" else "→"
        said = [f"{o['label']} {arrow} {o['match']}" for o in shown]
    elif q.question_type in ("multiple", "order"):
        said = [labels[key] for key in q.answer]
    elif q.question_type == "number":
        # a degree sign touches its figure, a unit written in letters does not
        said = [f"{q.answer:g}°" if q.unit == "°" else f"{q.answer:g} {q.unit}".strip()]
    else:
        said = [labels.get(q.answer, str(q.answer))]
    return {"solution": said, "explanation": pick(q.explanation, lang), "evidence_seconds": q.evidence_seconds}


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
