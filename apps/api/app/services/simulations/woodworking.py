"""Deterministic joinery bench. Lengths in millimetres, angles in degrees.

Three exercises are about measuring. Everything that is put together from parts, the stool of the exercises as much as
a model of the pattern book, carries its own joints under `work` and is judged by `joinery`.
"""

from __future__ import annotations

import json
import math
from functools import lru_cache
from typing import Any

from app.core.config import content_root
from app.services.simulations import joinery
from app.services.simulations.verdict import Scorecard, round_half_up


@lru_cache(maxsize=1)
def load_definition() -> dict[str, Any]:
    return json.loads((content_root() / "simulations" / "woodworking.json").read_text(encoding="utf-8"))


def challenge(cid: str) -> dict[str, Any] | None:
    return next((c for c in load_definition()["challenges"] if c["id"] == cid), None)


def _number(state: dict[str, Any], key: str, low: float, high: float) -> float | None:
    value = state.get(key)
    if value is None:
        return None
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value):
        raise ValueError(f"{key} must be a number")
    if not low <= value <= high:
        raise ValueError(f"{key} is out of range")
    return float(value)


# ------------------------------------------------------------------ measuring


def movement(width: float, percent_per_point: float, points: float) -> float:
    """Change of width across the grain for a change of moisture content."""
    return width * percent_per_point / 100 * points


def diagonals(width: float, height: float, lean: float) -> tuple[float, float]:
    """Both diagonals of a frame whose top has slipped sideways by `lean`."""
    rise = math.sqrt(max(0.0, height * height - lean * lean))
    return math.hypot(width + lean, rise), math.hypot(width - lean, rise)


def _near(value: float | None, want: float, tolerance: float) -> float:
    """1 inside the tolerance, falling to 0 at four times the tolerance."""
    if value is None:
        return 0.0
    error = abs(value - want)
    return 1.0 if error <= tolerance + 1e-9 else max(0.0, 1 - (error - tolerance) / (3 * tolerance))


# -------------------------------------------------------------------- scoring


def validate(challenge_id: str, raw_state: Any, hints_used: int = 0) -> dict[str, Any]:
    ch = challenge(challenge_id)
    if ch is None:
        raise ValueError("unknown challenge")
    return judge(ch, raw_state, hints_used)


def judge(ch: dict[str, Any], raw_state: Any, hints_used: int = 0) -> dict[str, Any]:
    state = raw_state if isinstance(raw_state, dict) else {}
    goal = ch["goal"]
    card = Scorecard(ch["rubric"])
    report: dict[str, Any] = {}

    if ch["id"] == "mark-tenon":
        a, b = _number(state, "near", 0, 500), _number(state, "far", 0, 500)
        if a is not None and b is not None and a > b:
            a, b = b, a
        third = goal["thickness"] / 3
        size = None if a is None or b is None else b - a
        card.add(
            "thickness",
            _near(size, third, goal["tolerance"]),
            want=round_half_up(third, 2),
            got=None if size is None else round_half_up(size, 2),
        )
        centre = None if a is None or b is None else (a + b) / 2
        card.add(
            "centred",
            _near(centre, goal["thickness"] / 2, goal["tolerance"]),
            off=None if centre is None else round_half_up(centre - goal["thickness"] / 2, 2),
        )
        report = {"near": a, "far": b, "third": round_half_up(third, 3)}
    elif ch["id"] == "square-frame":
        lean = _number(state, "lean", -200, 200)
        d1, d2 = diagonals(goal["width"], goal["height"], goal["startLean"] if lean is None else lean)
        gap = abs(d1 - d2)
        card.add(
            "diagonals",
            _near(None if lean is None else gap, 0, goal["tolerance"]),
            difference=round_half_up(gap, 2),
            limit=goal["tolerance"],
        )
        answer = _number(state, "diagonal", 0, 5000)
        card.add("reading", _near(answer, math.hypot(goal["width"], goal["height"]), goal["readTolerance"]), got=answer)
        report = {"d1": round_half_up(d1, 2), "d2": round_half_up(d2, 2)}
    elif ch["id"] == "panel-movement":
        cut = state.get("cut")
        if cut not in (None, "tangential", "radial"):
            raise ValueError("cut must be tangential or radial")
        gap = _number(state, "gap", 0, 60)
        need = movement(goal["width"], goal["rates"][cut or "tangential"], goal["points"])
        card.add("cut", 1.0 if cut == goal["bestCut"] else 0.0, cut=cut)
        # too tight splits the frame, too loose drops the panel out of its groove
        card.add("gap", _near(gap, need, goal["tolerance"]) if cut else 0.0, need=round_half_up(need, 2), got=gap)
        report = {"movement": round_half_up(need, 3)}
    elif "work" in ch:
        moves = state.get("ops", [])
        report = joinery.replay(ch["work"], moves)
        card.add(
            "joints",
            report["closedJoints"] / report["totalJoints"],
            closed=report["closedJoints"],
            total=report["totalJoints"],
        )
        placed, parts = len(report["placed"]), len(ch["work"]["slots"])
        card.add("parts", placed / parts, placed=placed, total=parts)
        refused = len(report["faults"])
        card.add("clean", max(0.0, 1 - refused * 0.2) if moves else 0.0, faults=refused)
    return card.verdict(ch, hints_used, f"woodworking-{load_definition()['version']}", report)
