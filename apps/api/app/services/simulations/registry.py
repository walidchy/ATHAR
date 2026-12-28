"""One entry point for every kind of workshop."""

from __future__ import annotations

from functools import lru_cache
from typing import Any

from app.models.entities import SimulationDefinition
from app.services.simulations import book, joinery, loom, process, woodworking, zellige

MAX_STATE_BYTES = 200_000

#: The benches whose rules are written in ATHAR. The fourth kind, "process", is cut from a recording.
ENGINES = {"zellige": zellige, "loom": loom, "woodworking": woodworking}


def _shown(exercise: dict[str, Any]) -> dict[str, Any]:
    """An exercise, or a model of the book, without anything that gives the answer away."""
    c = {k: v for k, v in exercise.items() if k not in ("solution", "drawing")}
    goal = c.get("goal", {})
    if "bestCut" in goal:
        c["goal"] = {k: v for k, v in goal.items() if k != "bestCut"}
    if "target" in goal:
        # the learner is shown the cloth to weave, never the treadles that weave it
        c["goal"] = {k: v for k, v in goal.items() if k not in ("target", "draft")} | {"cloth": loom.asked(c)}
    return c


def _public(data: dict[str, Any]) -> dict[str, Any]:
    return {**data, "challenges": [_shown(c) for c in data["challenges"]]}


def definition(sim: SimulationDefinition) -> dict[str, Any]:
    if sim.kind in ENGINES:
        return _public(ENGINES[sim.kind].load_definition())
    steps = sim.config.get("steps", [])
    order = process.shuffled([x["id"] for x in steps], sim.id)
    return {
        "version": process.VERSION,
        "challenges": process.challenges(sim.config),
        # shuffled, and without times: the order is the exercise
        "steps": [
            {k: s.get(k) for k in ("id", "title", "keyframe")}
            for s in sorted(steps, key=lambda s: order.index(s["id"]))
        ],
        "toolChoices": sorted({t for s in steps for t in s.get("tools", [])} | set(sim.config.get("distractors", []))),
    }


@lru_cache(maxsize=8)
def plates(kind: str) -> dict[str, dict[str, Any]]:
    """The models of a pattern book as a learner may see them: the finished piece, and not the way to it."""
    return {name: _shown(model) | {"picture": _picture(kind, model)} for name, model in book.models(kind).items()}


def _drawn(work: dict[str, Any], placed: list[str] | None = None) -> dict[str, Any]:
    """The wood of a piece, for a drawing of it: where its parts stand and how they are cut, without their names."""
    tone = {kind: part["tone"] for kind, part in work["parts"].items()}
    keys = ("id", "at", "size", "tenons", "cuts")
    return {
        "parts": [
            {key: slot[key] for key in keys if key in slot} | {"tone": tone[slot["part"]]}
            for slot in work["slots"]
            if placed is None or slot["id"] in placed
        ]
    }


def _picture(kind: str, model: dict[str, Any]) -> dict[str, Any]:
    """The finished piece as its plate shows it: the tiles of a panel, ring by ring, the threads of a cloth, or parts."""
    if kind == "zellige":
        rings: list[dict[str, Any]] = []
        for tile in model["drawing"]:
            if tile["ring"] == len(rings):
                rings.append({"glaze": tile["glaze"], "pieces": []})
            rings[-1]["pieces"].append([tile[key] for key in ("shape", "x", "y", "r")])
        return {"rings": rings}
    if kind == "loom":
        dye = {name: yarn["hex"] for name, yarn in loom.load_definition()["yarns"].items()}
        cloth = loom.asked(model)
        return {
            "rows": ["".join(map(str, row)) for row in cloth["rows"]],
            "weft": [dye[yarn] for yarn in cloth["yarns"]],
            "warp": [dye[yarn] for yarn in model["warp"]],
        }
    return _drawn(model["work"])


def work(sim: SimulationDefinition, work_id: str) -> dict[str, Any] | None:
    """What can be made at a bench under this name: one of its exercises, or a model of its book."""
    exercise = next((c for c in definition(sim)["challenges"] if c["id"] == work_id), None)
    return exercise or plates(sim.kind).get(work_id)


def given(kind: str | None, work_id: str, state: Any) -> dict[str, Any]:
    """What a drawing of a kept piece needs from the bench.

    The piece holds only what the learner did: drawn without this, a panel would miss the star it is built around, and a
    cloth its warp. A piece of joinery is a list of moves: the engine says which parts they put in place.
    """
    if kind not in ENGINES:
        return {}
    asked = ENGINES[kind].challenge(work_id) or book.models(kind).get(work_id) or {}
    if kind == "zellige":
        return {"tiles": asked.get("fixed", [])}
    if "work" in asked:
        try:
            report = joinery.replay(asked["work"], state.get("ops"))
        except (AttributeError, ValueError):
            return {}  # the piece was changed since: its moves no longer speak of the same places
        return _drawn(asked["work"], report["placed"] or report["aside"])
    return {key: asked[key] for key in ("threading", "tieup", "warp") if key in asked}


def titles(sim: SimulationDefinition) -> dict[str, dict[str, str] | None]:
    """The name of everything that can be made at a bench."""
    return {c["id"]: c.get("title") for c in [*definition(sim)["challenges"], *book.load(sim.kind)["models"]]}


def validate(sim: SimulationDefinition, work_id: str, state: Any, hints_used: int = 0) -> dict[str, Any]:
    if sim.kind == "process":
        return process.validate(sim.config, work_id, state, hints_used)
    if sim.kind not in ENGINES:
        raise ValueError("unknown workshop kind")
    engine = ENGINES[sim.kind]
    asked = engine.challenge(work_id) or book.models(sim.kind).get(work_id)
    if asked is None:
        raise ValueError("unknown exercise")
    if sim.kind == "zellige":
        state = (state.get("tiles") if isinstance(state, dict) else None) or []
    return engine.judge(asked, state, hints_used)
