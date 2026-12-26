"""Generic process simulator.

Any craft whose recording has been analysed and reviewed gets one: put the
gestures back in order, then pick the tool of each gesture. The rules are the
reviewed steps themselves, so nothing here is specific to one craft.
"""

from __future__ import annotations

import hashlib
from typing import Any

from app.services.simulations.verdict import Scorecard

VERSION = "1.0.0"


# The two exercises every recording can give, named once for every page that lists them.
TITLES = {
    "order": {
        "en": "Put the gestures back in order",
        "fr": "Remettre les gestes dans l'ordre",
        "ar": "أعد الحركات إلى ترتيبها",
    },
    "tools": {"en": "Give each gesture its tool", "fr": "Donner à chaque geste son outil", "ar": "أعطِ كل حركة أداتها"},
}


def challenges(config: dict[str, Any]) -> list[dict[str, Any]]:
    steps = config.get("steps", [])
    out: list[dict[str, Any]] = []
    if len(steps) >= 3:
        out.append(
            {
                "id": "order",
                "title": TITLES["order"],
                "level": "beginner",
                "passScore": 80,
                "mustPass": [],
                "rubric": {"order": 80, "ends": 20},
            }
        )
    if len([s for s in steps if s.get("tools")]) >= 2:
        out.append(
            {
                "id": "tools",
                "title": TITLES["tools"],
                "level": "intermediate",
                "passScore": 80,
                "mustPass": [],
                "rubric": {"tools": 100},
            }
        )
    return out


def shuffled(items: list[Any], seed: str) -> list[Any]:
    """Stable shuffle: the same learner sees the same tray, and never the answer order."""
    ranked = sorted(items, key=lambda x: hashlib.sha256(f"{seed}:{x}".encode()).hexdigest())
    return ranked[1:] + ranked[:1] if ranked == list(items) and len(items) > 1 else ranked


def _longest_ordered(sequence: list[int]) -> int:
    best: list[int] = []
    for i, v in enumerate(sequence):
        best.append(1 + max((best[j] for j in range(i) if sequence[j] < v), default=0))
    return max(best, default=0)


def validate(config: dict[str, Any], challenge_id: str, raw_state: Any, hints_used: int = 0) -> dict[str, Any]:
    ch = next((c for c in challenges(config) if c["id"] == challenge_id), None)
    if ch is None:
        raise ValueError("unknown challenge")
    state = raw_state if isinstance(raw_state, dict) else {}
    steps = config["steps"]
    ids = [s["id"] for s in steps]
    card = Scorecard(ch["rubric"])
    report: dict[str, Any] = {}
    if challenge_id == "order":
        given = [i for i in state.get("order", []) if i in ids]
        if len(set(given)) != len(given):
            raise ValueError("a gesture appears twice")
        ranks = [ids.index(i) for i in given]
        chain = _longest_ordered(ranks)
        # one gesture alone is always "in order": it proves nothing
        card.add(
            "order",
            max(0.0, (chain - 1) / (len(ids) - 1)) if len(given) == len(ids) else 0.0,
            inOrder=chain,
            total=len(ids),
            placed=len(given),
        )
        ends = (bool(given) and given[0] == ids[0]) + (len(given) == len(ids) and given[-1] == ids[-1])
        card.add("ends", ends / 2, first=bool(given) and given[0] == ids[0])
        report = {"misplaced": [i for place, i in enumerate(given) if ids[place] != i]}
    else:
        answers = state.get("tools", {})
        if not isinstance(answers, dict):
            raise ValueError("tools must map a gesture to a tool")
        asked = [s for s in steps if s.get("tools")]
        right = [s["id"] for s in asked if answers.get(s["id"]) in s["tools"]]
        card.add("tools", len(right) / len(asked), right=len(right), total=len(asked))
        report = {"right": right}
    return card.verdict(ch, hints_used, f"process-{VERSION}", report)
