"""Dry assembly of parts cut from straight wood, judged the way hands would find out.

A part is a block with its tenons added, and its mortises, grooves and notches cut away. Nothing else is written down:
which way a part can enter is read from the wood itself. It comes into its place along one of six ways, and a way is
open when none of the wood already there stands in it. So one push only closes joints that point the same way, a rail
finds no room between two legs that are already held apart, and a panel has to go in before its frame is closed.
"""

from __future__ import annotations

from collections.abc import Iterable, Sequence
from itertools import combinations, pairwise, product
from typing import Any

MAX_OPS = 120
EPS = 1e-6

#: The low corner of a block, then its high corner, in millimetres.
Box = Sequence[float]
#: Along x to the right, along y up from the bench, along z towards the joiner.
AXES = "xyz"
#: The six ways into a place: along an axis, coming from its high side (1) or from its low side (-1).
WAYS = tuple((axis, side) for axis in range(3) for side in (1, -1))
OPEN = 0b111111
#: What a hand tries first: from above, then from the side, then from the front or the back.
FIRST = (1, 0, 2)

Group = set[str]
Pairs = list[tuple[str, str]]


def _along(axis: int) -> int:
    """Both ways along an axis, as bits."""
    return 0b11 << (2 * axis)


def carve(whole: Iterable[Box], gone: Iterable[Box]) -> list[tuple[float, ...]]:
    """What is left of some blocks once others are cut away, as few blocks as a simple rule finds."""
    whole, gone = list(whole), list(gone)
    lines = [sorted({box[axis + end] for box in (*whole, *gone) for end in (0, 3)}) for axis in range(3)]
    middles = [[(low + high) / 2 for low, high in pairwise(line)] for line in lines]

    def inside(box: Box, point: Sequence[float]) -> bool:
        return all(box[axis] < point[axis] < box[axis + 3] for axis in range(3))

    left = {
        cell
        for cell in product(*(range(len(middle)) for middle in middles))
        if any(inside(box, point := [middles[axis][cell[axis]] for axis in range(3)]) for box in whole)
        and not any(inside(box, point) for box in gone)
    }
    out = []
    while left:
        low = min(left)
        high = list(low)
        for axis in (2, 1, 0):
            # as long as the whole next layer is wood, the block grows by it
            while True:
                spans = [range(low[i], high[i] + 1) for i in range(3)]
                spans[axis] = range(high[axis] + 1, high[axis] + 2)
                layer = set(product(*spans))
                if not layer <= left:
                    break
                high[axis] += 1
        left -= set(product(*(range(low[i], high[i] + 1) for i in range(3))))
        out.append((*(lines[i][low[i]] for i in range(3)), *(lines[i][high[i] + 1] for i in range(3))))
    return out


def _stands_in(moving: Box, fixed: Box, axis: int, side: int) -> bool:
    """Whether a fixed block is on the way of one that comes to its place along an axis."""
    for other in range(3):
        if other != axis and (moving[other] >= fixed[other + 3] - EPS or fixed[other] >= moving[other + 3] - EPS):
            return False
    if side > 0:
        return fixed[axis + 3] > moving[axis] + EPS
    return fixed[axis] < moving[axis + 3] - EPS


def _around(boxes: Sequence[Box]) -> tuple[float, ...]:
    return (*(min(box[i] for box in boxes) for i in range(3)), *(max(box[i + 3] for box in boxes) for i in range(3)))


class Wood:
    """Every part of a piece in its place, and the ways each one leaves open to the others."""

    def __init__(self, work: dict[str, Any]):
        self.slots = {slot["id"]: slot for slot in work["slots"]}
        self.joints: Pairs = [(a, b) for a, b in work["joints"]]
        self.partners: dict[str, Group] = {name: set() for name in self.slots}
        for a, b in self.joints:
            self.partners[a].add(b)
            self.partners[b].add(a)
        #: what is left of each part once it is cut, and its tenons, both where they stand in the finished piece
        self.bodies: dict[str, list[tuple[float, ...]]] = {}
        self.tenons: dict[str, list[tuple[float, ...]]] = {}
        for name, slot in self.slots.items():
            half = [length / 2 for length in slot["size"]]
            cuts = [cut["box"] for cut in slot.get("cuts", ())]
            at = (*slot["at"], *slot["at"])
            for blocks, whole in (
                (self.bodies, [(*(-h for h in half), *half)]),
                (self.tenons, [tenon["box"] for tenon in slot.get("tenons", ())]),
            ):
                blocks[name] = [tuple(v + o for v, o in zip(box, at, strict=True)) for box in carve(whole, cuts)]
        self._ways: dict[tuple[str, str], int] = {}

    def meets(self, a: str, b: str) -> bool:
        return b in self.partners[a]

    def ways(self, a: str, b: str) -> int:
        """The ways `a` can come to its place once `b` stands in its own, one bit for each of `WAYS`."""
        if (a, b) not in self._ways:
            self._ways[a, b] = self._read(a, b)
        return self._ways[a, b]

    def _read(self, a: str, b: str) -> int:
        bodies, tenons = self.bodies, self.tenons
        pairs = [(bodies[a], bodies[b]), (bodies[a], tenons[b]), (tenons[a], bodies[b])]
        # two tenons that meet inside a post are mitred: they are in each other's way only where they are joined
        if self.meets(a, b):
            pairs.append((tenons[a], tenons[b]))
        ways = 0
        for bit, (axis, side) in enumerate(WAYS):
            if not any(
                _stands_in(_around(mine), _around(theirs), axis, side)
                and any(_stands_in(m, t, axis, side) for m in mine for t in theirs)
                for mine, theirs in pairs
                if mine and theirs
            ):
                ways |= 1 << bit
        for name, other in ((a, b), (b, a)):
            for tenon in self.slots[name].get("tenons", ()):
                # a dovetail is wider at its end than at its root: it cannot be pushed in along its length
                if tenon["in"] == other and "flare" in tenon:
                    ways &= ~_along(tenon["flare"][0])
        return ways

    def between(self, moving: Group, standing: Group) -> int:
        """The ways a whole group can come to its place beside another."""
        ways = OPEN
        for a, b in product(moving, standing):
            ways &= self.ways(a, b)
        return ways

    # ------------------------------------------------------------------ pushing

    def joined(self, moving: list[Group], standing: list[Group]) -> Pairs:
        """The joints that would close if some groups went home beside others."""
        return [(a, b) for m in moving for a in sorted(m) for s in standing for b in sorted(s) if self.meets(a, b)]

    def push(self, moving: list[Group], standing: list[Group]) -> tuple[list[Group], list[int] | None]:
        """Bring some groups to others with one push. Raises `Refused` when no single push can do it.

        Gives back the groups there are now, and the way the moving ones came in when they all came the same way.
        """
        pairs = self.joined(moving, standing)
        if not pairs:
            return [*standing, *moving], None
        groups = [*standing, *moving]
        rings = self._rings(groups, pairs)
        for axis in FIRST:
            if all(self._slides(axis, ring) for ring in rings):
                still = [group for group in groups if not any(group in ring for ring in rings)]
                return [*still, *(set().union(*ring) for ring in rings)], self._way(axis, moving, standing)
        raise self._why(moving, standing, pairs)

    @staticmethod
    def _rings(groups: list[Group], pairs: Pairs) -> list[list[Group]]:
        """The groups that will hold together once the pairs are closed, those the push leaves alone set aside."""
        rings: list[list[Group]] = [[group] for group in groups]
        for a, b in pairs:
            one, other = (next(ring for ring in rings if any(name in group for group in ring)) for name in (a, b))
            if one is not other:
                one += other
                rings = [ring for ring in rings if ring is not other]
        return [ring for ring in rings if len(ring) > 1]

    def _slides(self, axis: int, ring: list[Group]) -> bool:
        """Whether one push along an axis brings groups together.

        Spread out along the axis, each has to stand on a side of every other from which it can come. Those sides must
        agree: when no group can be the last one out, there is no order to stand in.
        """
        high, low = (1 << WAYS.index((axis, side)) for side in (1, -1))
        before: dict[int, set[int]] = {n: set() for n in range(len(ring))}
        for (i, one), (j, other) in combinations(enumerate(ring), 2):
            ways = self.between(one, other)
            if not ways & (high | low):
                return False
            if not ways & low:
                before[i].add(j)
            elif not ways & high:
                before[j].add(i)
        while before:
            first = next((n for n, others in before.items() if not others & before.keys()), None)
            if first is None:
                return False
            del before[first]
        return True

    def _way(self, axis: int, moving: list[Group], standing: list[Group]) -> list[int] | None:
        ways = OPEN
        for m, s in product(moving, standing):
            if self.joined([m], [s]):
                ways &= self.between(m, s)
        side = next((side for i, side in WAYS if i == axis and ways >> WAYS.index((axis, side)) & 1), None)
        return side and [side if i == axis else 0 for i in range(3)]

    def _why(self, moving: list[Group], standing: list[Group], pairs: Pairs) -> Refused:
        axes = [{WAYS[bit][0] for bit in range(len(WAYS)) if self.ways(a, b) >> bit & 1} for a, b in pairs]
        shared = set.intersection(*axes)
        if not shared:
            return Refused("crossed_tenons", axes=sorted(AXES[axis] for axis in set.union(*axes)))
        along = sum(_along(axis) for axis in shared)
        for m, s in product(moving, standing):
            joints = self.joined([m], [s])
            ways = along
            for a, b in joints:
                ways &= self.ways(a, b)
            if joints and not ways:
                # it would have to come from two sides at once: the parts that leave it only one are already held apart
                ends = {b for a, b in joints for axis in shared if _along(axis) & ~self.ways(a, b)}
                return Refused("no_room", by=sorted(ends))
            if joints and not ways & self.between(m, s):
                return Refused("in_the_way", by=sorted({b for a, b in product(m, s) if ways & ~self.ways(a, b)}))
        return Refused("no_room", by=sorted({b for _, b in pairs}))


class Refused(Exception):
    """A move hands could not make, and what stood against it."""

    def __init__(self, code: str, **data: Any):
        super().__init__(code)
        self.code = code
        self.data = data


#: Pieces are read once from the content and never change. The work is kept beside its wood, so that no other can take
#: its `id`, and the whole memory is dropped if something hands over new pieces without end.
_KNOWN: dict[int, tuple[dict[str, Any], Wood]] = {}
_MOST_KNOWN = 64


def wood_of(work: dict[str, Any]) -> Wood:
    if id(work) not in _KNOWN:
        if len(_KNOWN) >= _MOST_KNOWN:
            _KNOWN.clear()
        _KNOWN[id(work)] = (work, Wood(work))
    return _KNOWN[id(work)][1]


def replay(work: dict[str, Any], ops: Any) -> dict[str, Any]:
    """Run an assembly move by move on two benches, and record every move that cannot be made."""
    wood = wood_of(work)
    if not isinstance(ops, list) or len(ops) > MAX_OPS:
        raise ValueError(f"ops must be a list of at most {MAX_OPS} moves")
    benches: dict[str, list[Group]] = {"A": [], "B": []}
    faults: list[dict[str, Any]] = []
    way: list[int] | None = None

    def on(bench: str) -> Group:
        return set().union(*benches[bench])

    for n, op in enumerate(ops):
        if not isinstance(op, dict):
            raise ValueError(f"move {n} is not an object")
        way = None
        try:
            if op.get("op") == "close":
                if not benches["A"] or not benches["B"]:
                    raise Refused("nothing_to_close")
                if not wood.joined(benches["B"], benches["A"]):
                    raise Refused("no_shared_joint")
                groups, way = wood.push(benches["B"], benches["A"])
                benches = {"A": groups, "B": []}
                continue
            slot = wood.slots.get(op.get("slot"))
            bench = op.get("bench", "A")
            if slot is None or bench not in benches:
                raise ValueError(f"move {n} names an unknown place")
            here = {"slot": slot["id"]}
            if op.get("part") != slot["part"]:
                raise Refused("wrong_part", **here)
            if slot["id"] in on("A") | on("B"):
                raise Refused("taken", **here)
            turn = op.get("turn", 0)
            if not isinstance(turn, int) or isinstance(turn, bool):
                raise ValueError(f"move {n} has an invalid turn")
            if slot.get("turn") is not None and turn % 4 != slot["turn"]:
                raise Refused("mortise_outside", **here)
            missing = wood.partners[slot["id"]] - on(bench)
            if slot.get("rests") and missing:
                raise Refused("seat_too_early", **here, by=sorted(missing))
            try:
                benches[bench], way = wood.push([{slot["id"]}], benches[bench])
            except Refused as refused:
                refused.data = here | refused.data
                raise
        except Refused as refused:
            faults.append({"move": n, "code": refused.code, **refused.data})
    groups = [*benches["A"], *benches["B"]]
    return {
        "placed": sorted(on("A")),
        "aside": sorted(on("B")),
        "closedJoints": sum(any(a in group and b in group for group in groups) for a, b in wood.joints),
        "totalJoints": len(wood.joints),
        "faults": faults,
        # the side the last part came from, so that the bench can show it going in
        "way": way,
    }
