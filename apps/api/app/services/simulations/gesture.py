"""Reads a gesture that repeats.

A trace is where a hand went: a moment, two coordinates, and how long the palm looked just then. The learner's own
device finds these numbers in the picture of its camera and sends nothing else: no picture ever reaches this code.

A camera sees neither the weight of a blow, nor the tool, nor the matter under it. What can be measured without
inventing anything is the gesture against itself: whether the tenth blow falls like the first.
"""

from __future__ import annotations

import json
import math
from functools import lru_cache
from itertools import pairwise
from typing import Any

from app.core.config import content_root
from app.services.simulations.verdict import Scorecard, round_half_up

MAX_SAMPLES = 4000
MAX_MS = 120_000

#: The trace is laid on an even grid first: a camera gives its pictures when it can.
STEP = 20.0
#: Points on each side of the moving average: a tenth of a second in all, less than any gesture asked for here.
REACH = 2
#: Without the hand for longer than this, what comes after is another movement.
BLIND = 300.0
#: In palms. Less than this is a hand that trembles.
LEAST = 0.25
#: What a movement has to cover, as a part of the usual span, to count as one.
PART = 0.3
#: The first and the last movement, when they are shorter than this part of the others, were cut by the start or the end.
CUT_SHORT = 0.7
#: Where on its way down a blow is said to land. A hand that holds nothing slows down before the end.
LANDS = 0.9
#: Fewer strokes than this say nothing about how even they are.
ENOUGH = 4
#: How far a hand that goes round has to be on its way, in radians, before its first turn begins.
SET_OUT = 0.35

Trace = list[tuple[float, float, float, float]]


@lru_cache(maxsize=1)
def load_definition() -> dict[str, Any]:
    return json.loads((content_root() / "simulations" / "gesture.json").read_text(encoding="utf-8"))


def of_studio(kind: str) -> list[dict[str, Any]]:
    """The exercises of a studio that are done with the hand in front of the camera."""
    return [c for c in load_definition()["challenges"] if c["studio"] == kind]


def challenge(cid: str) -> dict[str, Any] | None:
    return next((c for c in load_definition()["challenges"] if c["id"] == cid), None)


def parse_state(raw: Any) -> Trace:
    if not isinstance(raw, dict):
        raise ValueError("state must be an object")
    trace = raw.get("trace") or []
    if not isinstance(trace, list) or len(trace) > MAX_SAMPLES:
        raise ValueError(f"a trace holds at most {MAX_SAMPLES} points")
    clean: Trace = []
    before = -1.0
    for i, point in enumerate(trace):
        if not isinstance(point, list) or len(point) != 4:
            raise ValueError(f"point {i} must be a moment, two coordinates and a palm")
        if any(isinstance(v, bool) or not isinstance(v, int | float) or not math.isfinite(v) for v in point):
            raise ValueError(f"point {i} holds something that is not a number")
        t, x, y, palm = (float(v) for v in point)
        if not before < t <= MAX_MS:
            raise ValueError(f"point {i} does not come after the one before it")
        if abs(x) > 10 or abs(y) > 10 or not 0.01 <= palm <= 2:
            raise ValueError(f"point {i} is outside any picture")
        clean.append((t, x, y, palm))
        before = t
    return clean


# --------------------------------------------------------------- small arithmetic, the same in both languages


def median(values: list[float]) -> float:
    line = sorted(values)
    half = len(line) // 2
    return line[half] if len(line) % 2 else (line[half - 1] + line[half]) / 2


def _at(line: list[float], part: float) -> float:
    return sorted(line)[math.floor(part * (len(line) - 1))]


def _mean(values: list[float]) -> float:
    # added one after the other: since Python 3.12 sum() makes up for what rounding loses, JavaScript does not, and where
    # a hand rests the last digit decides which moment is its highest
    total = 0.0
    for v in values:
        total += v
    return total / len(values)


def scatter(values: list[float]) -> float:
    """How far the values stand from the middle one, on average, as a part of it."""
    middle = median(values)
    return _mean([abs(v - middle) for v in values]) / middle if middle > 0 else 0.0


def ends(values: list[float]) -> tuple[float, float]:
    """The middle value of the first third and of the last one: what a gesture does as it goes on."""
    third = max(2, len(values) // 3)
    return median(values[:third]), median(values[-third:])


# ------------------------------------------------------------------------------------- from points to strokes


def _even(run: Trace, palm: float) -> tuple[float, list[float], list[float]]:
    """One unbroken stretch of the trace, at even moments, smoothed, in palms."""
    start = run[0][0]
    count = math.floor((run[-1][0] - start) / STEP) + 1
    lines: tuple[list[float], list[float]] = ([], [])
    at = 0
    for k in range(count):
        t = start + k * STEP
        while at < len(run) - 2 and run[at + 1][0] < t:
            at += 1
        a, b = run[at], run[at + 1]
        part = (t - a[0]) / (b[0] - a[0])
        lines[0].append((a[1] + (b[1] - a[1]) * part) / palm)
        lines[1].append((a[2] + (b[2] - a[2]) * part) / palm)
    smooth = [[_mean(line[max(0, k - REACH) : k + REACH + 1]) for k in range(count)] for line in lines]
    return start, smooth[0], smooth[1]


def _axis(way: str, xs: list[float], ys: list[float]) -> tuple[float, float]:
    """The line the gesture is read along: down for a blow, across for a pass, or the one it follows by itself."""
    if way == "down":
        return 0.0, 1.0
    if way == "across":
        return 1.0, 0.0
    mx, my = _mean(xs), _mean(ys)
    across = _mean([(x - mx) ** 2 for x in xs])
    down = _mean([(y - my) ** 2 for y in ys])
    both = _mean([(x - mx) * (y - my) for x, y in zip(xs, ys, strict=True)])
    angle = 0.5 * math.atan2(2 * both, across - down)
    return math.cos(angle), math.sin(angle)


def _turns(line: list[float], least: float) -> list[int]:
    """Where the movement turns back, leaving out whatever is smaller than `least`."""
    found: list[int] = []
    high = low = 0
    way = 0
    for i, v in enumerate(line):
        if way >= 0 and v > line[high]:
            high = i
        if way <= 0 and v < line[low]:
            low = i
        if way >= 0 and line[high] - v >= least:
            found.append(high)
            way, low = -1, i
        elif way <= 0 and v - line[low] >= least:
            found.append(low)
            way, high = 1, i
    if way:
        found.append(high if way > 0 else low)
    return found


def _stroke(
    start: float, xs: list[float], ys: list[float], main: list[float], a: int, b: int, blow: bool
) -> dict[str, float]:
    """What there is to say about one movement, from the turn `a` to the turn `b`.

    A hand may rest where it turns, and then nothing says when it arrived. What is sharp is the moment it passes a
    given point on its way: a blow is timed where it is about to land, a pass half way. And the path of a stroke is
    looked at between a tenth and nine tenths of its length.
    """
    whole = main[b] - main[a]

    def past(k: int, part: float) -> bool:
        return (main[k] - main[a]) / whole >= part

    mark = LANDS if blow else 0.5
    late = next(k for k in range(a + 1, b + 1) if past(k, mark))
    at = start + STEP * (late - 1 + (main[a] + whole * mark - main[late - 1]) / (main[late] - main[late - 1]))
    half = next(k for k in range(a + 1, b + 1) if past(k, 0.5))
    leaves, arrives = half, half
    while leaves > a and past(leaves, 0.1):
        leaves -= 1
    while arrives < b and not past(arrives, 0.9):
        arrives += 1
    dx, dy = xs[b] - xs[a], ys[b] - ys[a]
    chord = math.sqrt(dx * dx + dy * dy)
    off = max(abs((xs[k] - xs[a]) * dy - (ys[k] - ys[a]) * dx) for k in range(leaves, arrives + 1)) / chord
    lean = abs(math.degrees(math.atan2(dy, dx)))
    return {
        "at": at,
        "from": start + STEP * a,
        "to": start + STEP * b,
        "sweep": (arrives - leaves) * STEP,
        "way": 1 if whole > 0 else -1,
        "length": chord,
        "bend": off / chord,
        "lean": min(lean, 180 - lean),
        "x": xs[b],
        "y": ys[b],
    }


def _rounds(start: float, xs: list[float], ys: list[float]) -> list[dict[str, float]]:
    """The full turns of a hand that goes round. Each one ends where the hand has just set out, a little further on."""
    cx, cy = (_at(xs, 0.05) + _at(xs, 0.95)) / 2, (_at(ys, 0.05) + _at(ys, 0.95)) / 2
    away = [math.sqrt((x - cx) ** 2 + (y - cy) ** 2) for x, y in zip(xs, ys, strict=True)]
    usual = median(away)
    if usual < LEAST:
        return []
    gone = [0.0]
    angle = math.atan2(ys[0] - cy, xs[0] - cx)
    for x, y, far in zip(xs[1:], ys[1:], away[1:], strict=True):
        # near the middle the direction of the hand means nothing
        if far < usual / 3:
            gone.append(gone[-1])
            continue
        now = math.atan2(y - cy, x - cx)
        step = now - angle
        if step > math.pi:
            step -= 2 * math.pi
        elif step <= -math.pi:
            step += 2 * math.pi
        gone.append(gone[-1] + step)
        angle = now
    way = 1 if gone[-1] > 0 else -1
    marks: list[int] = []
    for k, turned in enumerate(gone):
        if turned * way >= SET_OUT + 2 * math.pi * len(marks):
            marks.append(k)
    out = []
    for a, b in pairwise(marks):
        px, py = xs[a:b], ys[a:b]
        mx, my = _mean(px), _mean(py)
        radii = [math.sqrt((x - mx) ** 2 + (y - my) ** 2) for x, y in zip(px, py, strict=True)]
        radius = _mean(radii)
        out.append(
            {
                "at": start + STEP * b,
                "from": start + STEP * a,
                "to": start + STEP * b,
                "sweep": STEP * (b - a),
                "way": way,
                "length": radius,
                "bend": _mean([abs(r - radius) for r in radii]) / radius,
                "lean": 0.0,
                "x": mx,
                "y": my,
            }
        )
    return out


def read(trace: Trace, way: str, blow: bool) -> dict[str, Any]:
    """The strokes of a gesture. A blow counts once, on its way down; a pass counts there and counts back; a hand that
    goes round counts once for each full turn."""
    nothing: dict[str, Any] = {"strokes": [], "seen": 0.0, "ms": 0.0, "palm": 0.0}
    if len(trace) < 3:
        return nothing
    palm = median([p[3] for p in trace])
    runs: list[Trace] = [[trace[0]]]
    for point in trace[1:]:
        if point[0] - runs[-1][-1][0] > BLIND:
            runs.append([])
        runs[-1].append(point)
    whole = trace[-1][0] - trace[0][0]
    followed = sum(run[-1][0] - run[0][0] for run in runs)
    runs = [run for run in runs if run[-1][0] - run[0][0] >= 10 * STEP]
    if not runs:
        return nothing
    grids = [_even(run, palm) for run in runs]
    out = {"seen": followed / whole, "ms": whole, "palm": palm}
    if way == "round":
        return {"strokes": [s | {"run": n} for n, grid in enumerate(grids) for s in _rounds(*grid)]} | out
    ux, uy = _axis(way, [x for _, xs, _ in grids for x in xs], [y for _, _, ys in grids for y in ys])
    lines = [[x * ux + y * uy for x, y in zip(xs, ys, strict=True)] for _, xs, ys in grids]
    every = [v for line in lines for v in line]
    least = max(LEAST, PART * (_at(every, 0.9) - _at(every, 0.1)))
    strokes: list[dict[str, Any]] = []
    for number, ((start, xs, ys), line) in enumerate(zip(grids, lines, strict=True)):
        at = _turns(line, least)
        found = [_stroke(start, xs, ys, line, a, b, blow) for a, b in pairwise(at)]
        if len(found) >= 3:
            usual = median([s["length"] for s in found[1:-1]])
            if found[-1]["length"] < CUT_SHORT * usual:
                found.pop()
            if found[0]["length"] < CUT_SHORT * usual:
                found.pop(0)
        strokes += [s | {"run": number} for s in found if not blow or s["way"] > 0]
    return {"strokes": strokes} | out


def measure(reading: dict[str, Any]) -> dict[str, Any]:
    """The strokes set against each other: their beat, their length, where they land, there and back."""
    strokes = reading["strokes"]
    if len(strokes) < ENOUGH:
        return {}
    # across a moment when the hand was out of sight there is no telling how long a stroke took
    gaps = [b["at"] - a["at"] for a, b in pairwise(strokes) if a["run"] == b["run"]]
    lengths = [s["length"] for s in strokes]
    off: list[float] = []
    for way in (1, -1):
        # a pass ends on one side and then on the other: each is compared with those that went the same way
        same = [s for s in strokes if s["way"] == way]
        if same:
            cx, cy = _mean([s["x"] for s in same]), _mean([s["y"] for s in same])
            off += [math.sqrt((s["x"] - cx) ** 2 + (s["y"] - cy) ** 2) for s in same]
    there = [s["sweep"] for s in strokes if s["way"] > 0]
    back = [s["sweep"] for s in strokes if s["way"] < 0]
    out = {
        "length": median(lengths),
        "lengths": scatter(lengths),
        "lengthEnds": ends(lengths),
        "place": _mean(off),
        "bend": median([s["bend"] for s in strokes]),
        "lean": median([s["lean"] for s in strokes]),
    }
    if len(gaps) >= ENOUGH - 1:
        out |= {"beat": median(gaps), "beats": scatter(gaps), "beatEnds": ends(gaps)}
    if there and back:
        a, b = median(there), median(back)
        out |= {"there": a, "back": b, "ways": abs(a - b) / ((a + b) / 2) if a + b > 0 else 0.0}
    return out


def _short(value: Any) -> Any:
    """Numbers as they are sent and compared: three decimals, rounded alike in both languages."""
    if isinstance(value, dict):
        return {k: _short(v) for k, v in value.items()}
    if isinstance(value, list | tuple):
        return [_short(v) for v in value]
    return round_half_up(value, 3) if isinstance(value, float) else value


def report(trace: Trace, asked: dict[str, Any]) -> dict[str, Any]:
    reading = read(trace, asked["way"], asked["counts"] == "blow")
    return _short(reading | {"measure": measure(reading)})


# --------------------------------------------------------------------------------------------------- the verdict


def falls(value: float | None, full: float, none: float) -> float:
    """All the points up to `full`, none from `none` on, and a straight line between the two."""
    return 0.0 if value is None else (none - value) / (none - full)


#: What each line of the rubric looks at, and where its points begin and stop falling. These limits were chosen for
#: ATHAR, wide enough for a beginner who pays attention. No practitioner has set them, and the bench says so.
LIMITS = {
    "beat": ("beats", 0.10, 0.40),
    "reach": ("lengths", 0.12, 0.45),
    "place": ("place", 0.25, 1.0),
    "ways": ("ways", 0.15, 0.60),
    "level": ("lean", 8.0, 30.0),
    "straight": ("bend", 0.07, 0.25),
    "round": ("bend", 0.12, 0.35),
}
#: How far from the pace that was given, as a part of it.
PACE = (0.08, 0.35)


def validate(challenge_id: str, raw_state: Any, hints_used: int = 0) -> dict[str, Any]:
    ch = challenge(challenge_id)
    if ch is None:
        raise ValueError("unknown challenge")
    return judge(ch, raw_state, hints_used)


def judge(ch: dict[str, Any], raw_state: Any, hints_used: int = 0) -> dict[str, Any]:
    asked = ch["gesture"]
    found = report(parse_state(raw_state), asked)
    m = found["measure"]
    card = Scorecard(ch["rubric"])
    for line in ch["rubric"]:
        if line == "count":
            card.add("count", len(found["strokes"]) / asked["count"], got=len(found["strokes"]), need=asked["count"])
        elif line == "long":
            card.add("long", m.get("length", 0.0) / asked["least"], got=m.get("length"), need=asked["least"])
        elif line == "tempo":
            off = abs(m["beat"] - asked["tempo"]) / asked["tempo"] if "beat" in m else None
            card.add("tempo", falls(off, *PACE), got=m.get("beat"), need=asked["tempo"])
        else:
            key, full, none = LIMITS[line]
            card.add(line, falls(m.get(key), full, none), got=m.get(key), full=full)
    return card.verdict(ch, hints_used, f"gesture-{load_definition()['version']}", found)
