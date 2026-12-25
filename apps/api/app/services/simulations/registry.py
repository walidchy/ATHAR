"""One entry point for every kind of workshop."""

from __future__ import annotations

from typing import Any

from app.models.entities import SimulationDefinition
from app.services.simulations import loom, process, woodworking, zellige

MAX_STATE_BYTES = 200_000


def _public(data: dict[str, Any]) -> dict[str, Any]:
    """Rules and challenges without anything that gives the answer away."""
    challenges = []
    for c in data["challenges"]:
        c = {k: v for k, v in c.items() if k != "solution"}
        goal = c.get("goal", {})
        if "bestCut" in goal:
            c["goal"] = {k: v for k, v in goal.items() if k != "bestCut"}
        if "target" in goal:
            # the learner is shown the cloth to weave, never the treadles that weave it
            c["goal"] = {k: v for k, v in goal.items() if k != "target"} | {
                "cloth": {
                    "rows": loom.drawdown(c["threading"], c["tieup"], goal["target"]),
                    "yarns": [pick["y"] for pick in goal["target"]],
                }
            }
        challenges.append(c)
    return {**data, "challenges": challenges}


def definition(sim: SimulationDefinition) -> dict[str, Any]:
    if sim.kind == "zellige":
        return _public(zellige.load_definition())
    if sim.kind == "loom":
        return _public(loom.load_definition())
    if sim.kind == "woodworking":
        return _public(woodworking.load_definition())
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


def challenge_ids(sim: SimulationDefinition) -> list[str]:
    return [c["id"] for c in definition(sim)["challenges"]]


def validate(sim: SimulationDefinition, challenge_id: str, state: Any, hints_used: int = 0) -> dict[str, Any]:
    if sim.kind == "zellige":
        tiles = state.get("tiles") if isinstance(state, dict) else None
        return zellige.validate(challenge_id, tiles or [], hints_used)
    if sim.kind == "loom":
        return loom.validate(challenge_id, state, hints_used)
    if sim.kind == "woodworking":
        return woodworking.validate(challenge_id, state, hints_used)
    if sim.kind == "process":
        return process.validate(sim.config, challenge_id, state, hints_used)
    raise ValueError("unknown workshop kind")
