"""The answer every workshop gives: a score that can be read line by line."""

from __future__ import annotations

import math
from typing import Any


def round_half_up(value: float, digits: int) -> float:
    """Same rounding as JavaScript's Math.round, so both engines print one score."""
    scale = 10**digits
    return math.floor(value * scale + 0.5) / scale


class Scorecard:
    def __init__(self, rubric: dict[str, float]) -> None:
        self.rubric = rubric
        self.criteria: list[dict[str, Any]] = []

    def add(self, cid: str, ratio: float, **data: Any) -> None:
        weight = float(self.rubric.get(cid, 0))
        if weight <= 0:
            return
        ratio = max(0.0, min(1.0, ratio))
        self.criteria.append(
            {
                "id": cid,
                "weight": weight,
                "earned": round_half_up(weight * ratio, 2),
                "ok": ratio >= 0.999,
                "data": data,
            }
        )

    def verdict(
        self, challenge: dict[str, Any], hints_used: int, engine: str, report: dict[str, Any] | None = None
    ) -> dict[str, Any]:
        penalty = min(15.0, max(0, int(hints_used)) * 5.0)
        score = round_half_up(max(0.0, sum(c["earned"] for c in self.criteria) - penalty), 1)
        required = set(challenge.get("mustPass", []))
        passed = score >= float(challenge.get("passScore", 70)) and all(
            c["ok"] for c in self.criteria if c["id"] in required
        )
        return {
            "challengeId": challenge["id"],
            "score": score,
            "passed": passed,
            "passScore": challenge.get("passScore", 70),
            "hintPenalty": penalty,
            "criteria": self.criteria,
            "report": report or {},
            "engine": engine,
        }
