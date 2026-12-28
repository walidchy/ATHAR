"""Deterministic joinery bench. Lengths in millimetres, angles in degrees.

The stool is checked the way it would fail in a workshop: tenons enter their
mortises along one axis, so one closing move can only close parallel joints.
"""

from __future__ import annotations

import json
import math
from functools import lru_cache
from typing import Any

from app.core.config import content_root
from app.services.simulations.verdict import Scorecard, round_half_up

MAX_OPS = 60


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


# ------------------------------------------------------------------- assembly


def _joints() -> list[dict[str, Any]]:
    return load_definition()["stool"]["joints"]


def replay(ops: Any) -> dict[str, Any]:
    """Run the assembly move by move and record every move that cannot be made."""
    stool = load_definition()["stool"]
    slots = {s["id"]: s for s in stool["slots"]}
    if not isinstance(ops, list) or len(ops) > MAX_OPS:
        raise ValueError(f"ops must be a list of at most {MAX_OPS} moves")
    benches: dict[str, set[str]] = {"A": set(), "B": set()}
    faults: list[dict[str, Any]] = []
    closed: set[int] = set()

    def closing(moving: set[str], fixed: set[str]) -> list[int]:
        return [
            i
            for i, j in enumerate(_joints())
            if i not in closed and ((j["a"] in moving and j["b"] in fixed) or (j["b"] in moving and j["a"] in fixed))
        ]

    for n, op in enumerate(ops):
        if not isinstance(op, dict):
            raise ValueError(f"move {n} is not an object")
        if op.get("op") == "close":
            if not benches["A"] or not benches["B"]:
                faults.append({"move": n, "code": "nothing_to_close"})
                continue
            ids = closing(benches["B"], benches["A"])
            axes = {_joints()[i]["axis"] for i in ids}
            if not ids:
                faults.append({"move": n, "code": "no_shared_joint"})
                continue
            if len(axes) > 1:
                faults.append({"move": n, "code": "crossed_tenons", "axes": sorted(axes)})
                continue
            closed.update(ids)
            benches["A"] |= benches["B"]
            benches["B"] = set()
            continue
        slot = slots.get(op.get("slot"))
        bench = op.get("bench", "A")
        if slot is None or bench not in benches:
            raise ValueError(f"move {n} names an unknown place")
        if op.get("part") != slot["part"]:
            faults.append({"move": n, "code": "wrong_part", "slot": slot["id"]})
            continue
        if slot["id"] in benches["A"] | benches["B"]:
            faults.append({"move": n, "code": "taken", "slot": slot["id"]})
            continue
        turn = op.get("turn", 0)
        if not isinstance(turn, int) or isinstance(turn, bool):
            raise ValueError(f"move {n} has an invalid turn")
        if slot.get("turn") is not None and turn % 4 != slot["turn"]:
            faults.append({"move": n, "code": "mortise_outside", "slot": slot["id"]})
            continue
        ids = closing({slot["id"]}, benches[bench])
        axes = {_joints()[i]["axis"] for i in ids}
        if len(axes) > 1:
            faults.append({"move": n, "code": "crossed_tenons", "slot": slot["id"], "axes": sorted(axes)})
            continue
        # a rail between two legs that are already held apart has no room to enter
        ends = {(_joints()[i]["b"] if _joints()[i]["a"] == slot["id"] else _joints()[i]["a"]) for i in ids}
        if slot["part"] in ("rail", "stretcher") and len(ends) == 2 and _connected(ends, benches[bench], closed):
            faults.append({"move": n, "code": "no_room", "slot": slot["id"]})
            continue
        if slot["part"] == "seat" and len(ids) < stool["seatNeeds"]:
            faults.append({"move": n, "code": "seat_too_early", "slot": slot["id"]})
            continue
        closed.update(ids)
        benches[bench].add(slot["id"])
    return {
        "placed": sorted(benches["A"]),
        "aside": sorted(benches["B"]),
        "closedJoints": len(closed),
        "totalJoints": len(_joints()),
        "faults": faults,
    }


def _connected(ends: set[str], group: set[str], closed: set[int]) -> bool:
    a, b = sorted(ends)
    seen, queue = {a}, [a]
    while queue:
        cur = queue.pop()
        for i in closed:
            j = _joints()[i]
            other = j["b"] if j["a"] == cur else j["a"] if j["b"] == cur else None
            if other and other in group and other not in seen:
                seen.add(other)
                queue.append(other)
    return b in seen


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
    elif ch["id"] == "stool":
        report = replay(state.get("ops", []))
        total = report["totalJoints"]
        card.add("joints", report["closedJoints"] / total, closed=report["closedJoints"], total=total)
        slots = len(load_definition()["stool"]["slots"])
        card.add("parts", len(report["placed"]) / slots, placed=len(report["placed"]), total=slots)
        moves = len(state.get("ops", []) or [])
        card.add("clean", max(0.0, 1 - len(report["faults"]) * 0.2) if moves else 0.0, faults=len(report["faults"]))
    return card.verdict(ch, hints_used, f"woodworking-{load_definition()['version']}", report)
