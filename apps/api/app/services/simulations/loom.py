"""Deterministic loom.

Cloth is a grid: on every pick the shafts tied to the pressed treadle rise, so a
warp thread is either above the weft (1) or below it (0). Everything the studio
says about a cloth is computed from that grid.
"""

from __future__ import annotations

import json
from functools import lru_cache
from typing import Any

from app.core.config import content_root
from app.services.simulations.verdict import Scorecard

MAX_PICKS = 96
MAX_WARP = 64


@lru_cache(maxsize=1)
def load_definition() -> dict[str, Any]:
    return json.loads((content_root() / "simulations" / "loom.json").read_text(encoding="utf-8"))


def challenge(cid: str) -> dict[str, Any] | None:
    return next((c for c in load_definition()["challenges"] if c["id"] == cid), None)


def parse_state(raw: Any, ch: dict[str, Any]) -> dict[str, Any]:
    if not isinstance(raw, dict):
        raise ValueError("state must be an object")
    shafts = int(load_definition()["shafts"])
    editable = bool(ch.get("editable"))
    threading = raw.get("threading") if editable and raw.get("threading") else ch["threading"]
    tieup = raw.get("tieup") if editable and raw.get("tieup") else ch["tieup"]
    if not isinstance(threading, list) or not 4 <= len(threading) <= MAX_WARP:
        raise ValueError("threading must hold between 4 and 64 threads")
    if any(not isinstance(s, int) or isinstance(s, bool) or not 0 <= s < shafts for s in threading):
        raise ValueError("a thread points to a shaft that does not exist")
    if not isinstance(tieup, list) or not 1 <= len(tieup) <= 8:
        raise ValueError("tie-up must describe 1 to 8 treadles")
    if any(not isinstance(m, int) or isinstance(m, bool) or not 0 <= m < 2**shafts for m in tieup):
        raise ValueError("a treadle lifts shafts that do not exist")
    picks = raw.get("picks", [])
    if not isinstance(picks, list) or len(picks) > MAX_PICKS:
        raise ValueError(f"at most {MAX_PICKS} picks are supported")
    yarns = load_definition()["yarns"]
    clean = []
    for i, p in enumerate(picks):
        if not isinstance(p, dict) or not isinstance(p.get("t"), int) or not 0 <= p["t"] < len(tieup):
            raise ValueError(f"pick {i} uses an unknown treadle")
        yarn = p.get("y", "ivory")
        if yarn not in yarns:
            raise ValueError(f"pick {i} uses an unknown yarn")
        clean.append({"t": p["t"], "y": yarn})
    return {"threading": threading, "tieup": tieup, "picks": clean}


def drawdown(threading: list[int], tieup: list[int], picks: list[dict[str, Any]]) -> list[list[int]]:
    return [[1 if tieup[p["t"]] >> shaft & 1 else 0 for shaft in threading] for p in picks]


def asked(ch: dict[str, Any]) -> dict[str, Any]:
    """The cloth an exercise asks for, row by row.

    Where the threading is to be found, the loom starts from another one and the cloth keeps its own.
    """
    target, draft = ch["goal"]["target"], ch["goal"].get("draft", ch)
    return {
        "rows": drawdown(draft["threading"], draft["tieup"], target),
        "yarns": [pick["y"] for pick in target],
    }


def out_of_reach(rows: list[list[int]], threading: list[int], tieup: list[int]) -> dict[str, list[int]]:
    """The rows no treadle of this loom can weave, and what stands in the way.

    `threading`: two threads hang from the same shaft and the row wants one up and the other down.
    `tieup`: the shafts could do it, and no treadle lifts just those.
    """
    sheds = drawdown(threading, tieup, [{"t": treadle} for treadle in range(len(tieup))])
    out: dict[str, list[int]] = {"threading": [], "tieup": []}
    for r, row in enumerate(rows):
        if row in sheds:
            continue
        shaft_is: dict[int, int] = {}
        parted = any(shaft_is.setdefault(shaft, cell) != cell for shaft, cell in zip(threading, row, strict=True))
        out["threading" if parted else "tieup"].append(r)
    return out


def longest_run(line: list[int], value: int) -> int:
    best = run = 0
    for cell in line:
        run = run + 1 if cell == value else 0
        best = max(best, run)
    return best


def analyse(cloth: list[list[int]]) -> dict[str, Any]:
    if not cloth:
        return {"picks": 0, "weftFloat": 0, "warpFloat": 0, "deadSheds": 0, "looseEnds": 0, "mirrorRows": False}
    columns = [list(col) for col in zip(*cloth, strict=False)]
    return {
        "picks": len(cloth),
        # a float is a stretch of thread that nothing holds down
        "weftFloat": max(longest_run(row, 0) for row in cloth),
        "warpFloat": max(max(longest_run(c, 1), longest_run(c, 0)) for c in columns),
        "deadSheds": sum(1 for row in cloth if sum(row) in (0, len(row))),
        "looseEnds": sum(1 for c in columns if len(set(c)) == 1),
        "mirrorRows": cloth == cloth[::-1],
    }


def validate(challenge_id: str, raw_state: Any, hints_used: int = 0) -> dict[str, Any]:
    ch = challenge(challenge_id)
    if ch is None:
        raise ValueError("unknown challenge")
    return judge(ch, raw_state, hints_used)


def judge(ch: dict[str, Any], raw_state: Any, hints_used: int = 0) -> dict[str, Any]:
    state = parse_state(raw_state, ch)
    picks = state["picks"]
    cloth = drawdown(state["threading"], state["tieup"], picks)
    report = analyse(cloth)
    goal = ch["goal"]
    card = Scorecard(ch["rubric"])
    woven = len(picks) > 0

    if goal.get("target"):
        want, yarns = asked(ch).values()
        cells = right = 0
        wrong_rows: list[int] = []
        for r, row in enumerate(want):
            got = cloth[r] if r < len(cloth) else None
            same = sum(1 for a, b in zip(row, got, strict=False) if a == b) if got else 0
            cells += len(row)
            right += same
            if same != len(row):
                wrong_rows.append(r)
        extra = max(0, len(cloth) - len(want))
        ratio = right / cells if cells else 0.0
        # a cloth to read starts on a loom that is not set up for it: until it is, no row can be blamed on a treadle
        blocked = out_of_reach(want, state["threading"], state["tieup"]) if ch.get("editable") else {}
        # half of any random cloth is right by chance, so only what exceeds it counts
        card.add(
            "pattern",
            max(0.0, (ratio - 0.5) * 2) * (len(want) / (len(want) + extra)) if woven else 0.0,
            wrongRows=wrong_rows[:12],
            extra=extra,
            rows=len(want),
            **{f"{part}Rows": rows[:12] for part, rows in blocked.items() if rows},
        )
        yarn_ok = sum(1 for r, yarn in enumerate(yarns) if r < len(picks) and picks[r]["y"] == yarn)
        card.add("yarn", yarn_ok / len(yarns), right=yarn_ok, rows=len(yarns))
    limit = int(goal.get("maxFloat", 3))
    worst = max(report["weftFloat"], report["warpFloat"])
    card.add(
        "floats",
        1.0 if woven and worst <= limit else (max(0.0, 1 - (worst - limit) * 0.34) if woven else 0.0),
        longest=worst,
        limit=limit,
    )
    card.add("sheds", 1.0 if woven and report["deadSheds"] == 0 else 0.0, dead=report["deadSheds"])
    if goal.get("minPicks"):
        need = int(goal["minPicks"])
        card.add("length", len(picks) / need, picks=len(picks), need=need)
    if goal.get("mirror"):
        mirrored = woven and report["mirrorRows"] and [p["y"] for p in picks] == [p["y"] for p in picks][::-1]
        card.add("mirror", 1.0 if mirrored else 0.0)
    if goal.get("minYarns"):
        used = len({p["y"] for p in picks})
        card.add("yarns", used / int(goal["minYarns"]), used=used, need=int(goal["minYarns"]))
    if goal.get("bound"):
        card.add("bound", 1.0 if woven and report["looseEnds"] == 0 else 0.0, loose=report["looseEnds"])
    return card.verdict(ch, hints_used, f"loom-{load_definition()['version']}", report)
