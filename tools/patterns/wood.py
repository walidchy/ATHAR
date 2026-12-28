"""What is put together at the joiner's bench, dry, without glue and without a nail.

A piece is drawn on a `Board`: where its parts stand, in millimetres (x to the right, y up from the bench, z towards
the joiner), and which joint holds each to its neighbours.
"""

from __future__ import annotations

from typing import Any

from patterns.board import Board, Noun, mid

LEG = Noun("Leg", "Pied", "رِجل", "الرِّجل", ar_feminine=True)
RAIL = Noun("Rail", "Traverse", "عارضة", "العارضة", True, True)
STRETCHER = Noun("Stretcher", "Entretoise", "دعامة", "الدعامة", True, True)
SEAT = Noun("Seat", "Assise", "مقعد", "المقعد", True)

#: The turn each corner post needs for its two mortises to face the rails.
CORNERS = {"fl": 0, "fr": 1, "br": 2, "bl": 3}
SIDES = {"l": ("left", -1), "r": ("right", 1)}
DEPTHS = {"f": ("front", 1), "b": ("back", -1)}


def corner(key: str) -> tuple[str, str, int, int]:
    (depth, z), (side, x) = DEPTHS[key[0]], SIDES[key[1]]
    return depth, side, x, z


def stool() -> dict[str, Any]:
    """The stool of the exercises: it is drawn here so that the bench has one way to say what wood is."""
    b = Board(lift=120)
    b.kind("leg", LEG, "leg", turns=True)
    b.kind("rail", RAIL, "rail")
    b.kind("stretcher", STRETCHER, "stretcher")
    b.kind("seat", SEAT, "seat")
    for key, turn in CORNERS.items():
        depth, side, x, z = corner(key)
        b.put(f"leg-{key}", "leg", LEG.at(depth, side), mid(130 * x, 36), (0, 420), mid(130 * z, 36), turn=turn)
    for key, (depth, z) in DEPTHS.items():
        b.put(f"rail-{key}", "rail", RAIL.at(depth), (-112, 112), mid(382, 60), mid(130 * z, 20))
    for key, (side, x) in SIDES.items():
        b.put(f"rail-{key}", "rail", RAIL.at(side), mid(130 * x, 20), mid(382, 60), (-112, 112))
    for key, (depth, z) in DEPTHS.items():
        b.put(f"str-{key}", "stretcher", STRETCHER.at(depth), (-112, 112), mid(140, 28), mid(130 * z, 20))
    b.put("seat", "seat", SEAT.the, (-165, 165), (420, 448), (-165, 165), rests=True)
    for key in DEPTHS:
        for part in (f"rail-{key}", f"str-{key}"):
            b.tenon(part, f"leg-{key}l", f"leg-{key}r", deep=24)
    for key in SIDES:
        b.tenon(f"rail-{key}", f"leg-f{key}", f"leg-b{key}", deep=24)
    b.tenon("seat", "leg-fl", "leg-fr", "leg-bl", "leg-br", deep=18, cut=(1 / 3, 1 / 3), peg=True)
    return b.work()


def moves(work: dict[str, Any], order: str) -> list[dict[str, Any]]:
    """The moves behind an order written in one line."""
    slots = {slot["id"]: slot for slot in work["slots"]}
    bench, out = "A", []
    for word in order.split():
        if word in ("A", "B"):
            bench = word
        elif word == "close":
            out.append({"op": "close"})
        else:
            slot = slots[word]
            turn = {"turn": slot["turn"]} if "turn" in slot else {}
            out.append({"op": "place", "part": slot["part"], "slot": word, "bench": bench} | turn)
    return out
