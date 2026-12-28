"""The drawing board of the joiner's bench.

A recipe says where each part stands and which parts are joined. The board cuts the joints: a tenon on one side, the
mortise that takes it on the other, both from the same block, so that they always fit. It then checks its own work: two
parts never share the same wood, joined parts touch, and parts that carry the same name have the same measures.
"""

from __future__ import annotations

from dataclasses import dataclass
from itertools import combinations, product
from typing import Any

from app.services.simulations.joinery import EPS, Wood
from patterns.words import L, Text

Span = tuple[float, float]
#: How far a part is drawn from its place when the piece is shown apart, as a share of its distance to the middle.
SPREAD = 0.55


def mid(centre: float, size: float) -> Span:
    return centre - size / 2, centre + size / 2


@dataclass(frozen=True)
class Noun:
    """A part in three languages: French and Arabic agree with it, and Arabic has a definite form of its own."""

    en: str
    fr: str
    ar: str
    the_ar: str
    fr_feminine: bool = False
    ar_feminine: bool = False

    @property
    def names(self) -> Text:
        return L(self.en, self.fr, self.ar)

    def at(self, *where: str) -> Text:
        """The name of a place: "Front left leg", "Pied avant gauche"."""
        said = [PLACES[word] for word in where]
        en = " ".join([*(word[0] for word in said), self.en.lower()])
        return L(
            en[0].upper() + en[1:],
            " ".join([self.fr, *(word[1][self.fr_feminine] for word in said)]),
            " ".join([self.the_ar, *(word[2][self.ar_feminine] for word in said)]),
        )

    def nth(self, n: int) -> Text:
        en, fr, ar = ORDINALS[n]
        return L(
            f"{en} {self.en.lower()}",
            f"{fr[self.fr_feminine]} {self.fr.lower()}",
            f"{self.the_ar} {ar[self.ar_feminine]}",
        )

    @property
    def the(self) -> Text:
        """The place of a part there is only one of."""
        return L(self.en, self.fr, self.the_ar)


PLACES = {
    "left": ("left", ("gauche", "gauche"), ("الأيسر", "اليسرى")),
    "right": ("right", ("droit", "droite"), ("الأيمن", "اليمنى")),
    "top": ("top", ("du haut", "du haut"), ("العلوي", "العلوية")),
    "bottom": ("bottom", ("du bas", "du bas"), ("السفلي", "السفلية")),
    "middle": ("middle", ("du milieu", "du milieu"), ("الأوسط", "الوسطى")),
    "front": ("front", ("avant", "avant"), ("الأمامي", "الأمامية")),
    "back": ("back", ("arrière", "arrière"), ("الخلفي", "الخلفية")),
}
ORDINALS = {
    1: ("First", ("Premier", "Première"), ("الأول", "الأولى")),
    2: ("Second", ("Deuxième", "Deuxième"), ("الثاني", "الثانية")),
    3: ("Third", ("Troisième", "Troisième"), ("الثالث", "الثالثة")),
    4: ("Fourth", ("Quatrième", "Quatrième"), ("الرابع", "الرابعة")),
    5: ("Fifth", ("Cinquième", "Cinquième"), ("الخامس", "الخامسة")),
}


class Board:
    def __init__(self, lift: float):
        #: how far apart, one above the other, the parts are drawn that go together from above
        self.lift = lift
        self.kinds: dict[str, dict[str, Any]] = {}
        self.slots: dict[str, dict[str, Any]] = {}
        self.joints: list[tuple[str, str]] = []
        #: for each part, the parts it is put down on
        self.under: dict[str, set[str]] = {}

    # ------------------------------------------------------------------- parts

    def kind(self, key: str, noun: Noun, tone: str, *, turns: bool = False) -> None:
        self.kinds[key] = {"names": noun.names, "tone": tone} | ({"turns": True} if turns else {})

    def put(self, key: str, kind: str, names: Text, x: Span, y: Span, z: Span, **more: Any) -> None:
        """Stands a part in its place. `turn` is how it must be turned there, `rests` that it lies on all it is joined to."""
        assert key not in self.slots and kind in self.kinds, key
        spans = (x, y, z)
        assert all(low < high for low, high in spans), key
        self.slots[key] = {
            "part": kind,
            "names": names,
            "low": [low for low, _ in spans],
            "high": [high for _, high in spans],
            "tenons": [],
            "cuts": [],
            **more,
        }

    def _size(self, key: str) -> list[float]:
        slot = self.slots[key]
        return [high - low for low, high in zip(slot["low"], slot["high"], strict=True)]

    def _contact(self, a: str, b: str) -> tuple[int, int, list[float], list[float]]:
        """The face two parts share: its axis, the side of `a` it is on, and its two corners."""
        one, other = self.slots[a], self.slots[b]
        low = [max(p, q) for p, q in zip(one["low"], other["low"], strict=True)]
        high = [min(p, q) for p, q in zip(one["high"], other["high"], strict=True)]
        flat = [axis for axis in range(3) if abs(high[axis] - low[axis]) < EPS]
        assert len(flat) == 1 and all(high[i] - low[i] > EPS for i in range(3) if i != flat[0]), f"{a} misses {b}"
        axis = flat[0]
        return axis, 1 if abs(one["high"][axis] - low[axis]) < EPS else -1, low, high

    # ------------------------------------------------------------------ joints

    def _join(self, a: str, b: str, *, above: bool | None = None) -> None:
        """`above` says that the two go together from above, and that it is `a` that comes down."""
        self.joints.append((a, b))
        if above is not None:
            top, down = (a, b) if above else (b, a)
            self.under.setdefault(top, set()).add(down)

    def _cut(self, a: str, b: str, box: list[float], *, flag: dict[str, Any] | None = None) -> None:
        """Leaves a block on one part and takes the same block out of the other."""
        self.slots[a]["tenons"].append({"in": b, "box": box} | (flag or {}))
        self.slots[b]["cuts"].append({"for": a, "box": box})

    @staticmethod
    def _reach(axis: int, side: int, low: list[float], high: list[float], start: float, end: float) -> list[float]:
        """A block on a face, from one depth to another."""
        plane = low[axis]
        near, far = sorted((plane + side * start, plane + side * end))
        return [*(near if i == axis else low[i] for i in range(3)), *(far if i == axis else high[i] for i in range(3))]

    def tenon(
        self,
        a: str,
        *into: str,
        deep: float,
        cut: tuple[float, float] = (0.66, 1 / 3),
        out: float = 0,
        peg: bool = False,
    ) -> None:
        """A tenon on `a` in each of the others: `cut` is its share of the wide and of the thin side of the face."""
        for b in into:
            axis, side, low, high = self._contact(a, b)
            sides = sorted((i for i in range(3) if i != axis), key=lambda i: low[i] - high[i])
            for i, share in zip(sides, cut, strict=True):
                low[i], high[i] = mid((low[i] + high[i]) / 2, (high[i] - low[i]) * share)
            self._cut(a, b, self._reach(axis, side, low, high, 0, deep), flag={"peg": True} if peg else None)
            if out:
                assert abs(deep - self._size(b)[axis]) < EPS, f"{a} does not go through {b}"
                self.slots[a]["tenons"].append(
                    {"in": b, "box": self._reach(axis, side, low, high, deep, deep + out), "out": True}
                )
            self._join(a, b, above=side < 0 if axis == 1 else None)

    def groove(
        self,
        panel: str,
        *frame: str,
        deep: float,
        thick: float,
        room: float = 3,
        stopped: bool = False,
        run: Span | None = None,
    ) -> None:
        """The edge of a panel in the groove of each member around it. `room` is left behind it for the seasons.

        A groove runs the whole length of its member, so that the panel can slide along it, unless it is `stopped`: then
        it is as long as the edge it holds. `run` gives it other ends.
        """
        for member in frame:
            axis, side, low, high = self._contact(panel, member)
            size = self._size(panel)
            thin = size.index(min(size))
            along = next(i for i in range(3) if i not in (axis, thin))
            low[thin], high[thin] = mid((self.slots[panel]["low"][thin] + self.slots[panel]["high"][thin]) / 2, thick)
            if run:
                low[along], high[along] = max(low[along], run[0]), min(high[along], run[1])
            self.slots[panel]["tenons"].append({"in": member, "box": self._reach(axis, side, low, high, 0, deep)})
            if run:
                low[along], high[along] = run
            elif not stopped:
                low[along], high[along] = self.slots[member]["low"][along], self.slots[member]["high"][along]
            self.slots[member]["cuts"].append({"for": panel, "box": self._reach(axis, side, low, high, 0, deep + room)})
            self._join(panel, member)

    def dovetail(self, tails: str, pins: str, heights: list[Span], deep: float) -> None:
        """Tails on the end of one board, in sockets of the other: they get wider towards one side of an axis."""
        axis, side, low, high = self._contact(tails, pins)
        flare = {"flare": [axis, side]}
        for bottom, top in heights:
            low[1], high[1] = bottom, top
            self._cut(tails, pins, self._reach(axis, side, low, high, 0, deep), flag=flare)
            self.slots[pins]["cuts"][-1] |= flare
        self._join(tails, pins)

    def lap(self, under: str, over: str) -> None:
        """Two bars that cross in one plane: each gives up half of its thickness."""
        one, other = self.slots[under], self.slots[over]
        low = [max(p, q) for p, q in zip(one["low"], other["low"], strict=True)]
        high = [min(p, q) for p, q in zip(one["high"], other["high"], strict=True)]
        half = (low[1] + high[1]) / 2
        one["cuts"].append({"for": over, "box": [low[0], half, low[2], *high], "open": True})
        other["cuts"].append({"for": under, "box": [*low, high[0], half, high[2]], "open": True})
        self._join(over, under, above=True)

    def away(self, part: str, x: Span, y: Span, z: Span, *, why: str = "") -> None:
        """Takes a corner off a part, or a step out of it: what gives a part its shape, open to the eye."""
        spans = (x, y, z)
        self.slots[part]["cuts"].append(
            {"for": why, "box": [*(low for low, _ in spans), *(high for _, high in spans)], "open": True}
        )

    def hole(self, part: str, why: str) -> None:
        """Lets one part go right through another."""
        through = self.slots[why]
        self.slots[part]["cuts"].append({"for": why, "box": [*through["low"], *through["high"]]})

    def touch(self, a: str, *others: str, above: bool | None = None) -> None:
        """Parts that hold each other without a tenon."""
        for b in others:
            self._join(a, b, above=above)

    # ---------------------------------------------------------------- the work

    def _levels(self) -> dict[str, int]:
        """How many parts lie under each one, so that a piece can be drawn apart from the bench upwards."""
        level = dict.fromkeys(self.slots, 0)
        beside: dict[str, set[str]] = {key: set() for key in self.slots}
        for a, b in self.joints:
            if a not in self.under.get(b, ()) and b not in self.under.get(a, ()):
                beside[a].add(b)
                beside[b].add(a)
        for _ in self.slots:
            for key in self.slots:
                if self.under.get(key):
                    level[key] = 1 + max(level[down] for down in self.under[key])
                elif beside[key]:
                    level[key] = min(level[other] for other in beside[key])
        return level

    def work(self) -> dict[str, Any]:
        low = [min(slot["low"][i] for slot in self.slots.values()) for i in range(3)]
        high = [max(slot["high"][i] for slot in self.slots.values()) for i in range(3)]
        middle = [(a + b) / 2 for a, b in zip(low, high, strict=True)]
        levels = self._levels()
        slots = []
        for key, slot in self.slots.items():
            at = [(a + b) / 2 for a, b in zip(slot["low"], slot["high"], strict=True)]
            near = [*at, *at]

            def beside(cuts: list[dict[str, Any]], near: list[float] = near) -> list[dict[str, Any]]:
                return [cut | {"box": [tidy(v - o) for v, o in zip(cut["box"], near, strict=True)]} for cut in cuts]

            apart = slot.get("apart") or [
                (at[0] - middle[0]) * SPREAD,
                levels[key] * self.lift,
                (at[2] - middle[2]) * SPREAD,
            ]
            slots.append(
                {
                    "id": key,
                    "part": slot["part"],
                    "names": slot["names"],
                    "at": [tidy(v) for v in at],
                    "size": [tidy(v) for v in self._size(key)],
                }
                | {name: beside(slot[name]) for name in ("tenons", "cuts") if slot[name]}
                | {name: slot[name] for name in ("turn", "rests") if name in slot}
                | {"apart": [tidy(v) for v in apart]}
            )
        work = {"parts": self._parts(), "slots": slots, "joints": [list(joint) for joint in self.joints]}
        self._check(work)
        return work

    def _parts(self) -> dict[str, Any]:
        """What to cut: the measures of each kind of part, its tenons included."""
        out = {}
        for kind, about in self.kinds.items():
            places = [key for key, slot in self.slots.items() if slot["part"] == kind]
            measures = {self._measure(key) for key in places}
            assert len(measures) == 1, (kind, measures)
            length, width, thick, tenon = measures.pop()
            out[kind] = about | {"count": len(places), "cut": [length, width, thick]}
            if tenon:
                out[kind]["tenon"] = tenon
        return out

    def _measure(self, key: str) -> tuple[float, ...]:
        """Length, width and thickness of a part, and how much of it goes into other parts at each of its two ends."""
        slot = self.slots[key]
        boxes = [[*slot["low"], *slot["high"]], *(t["box"] for t in slot["tenons"] if not t.get("peg"))]
        whole = [max(box[i + 3] for box in boxes) - min(box[i] for box in boxes) for i in range(3)]
        axis = whole.index(max(whole))
        low = tidy(slot["low"][axis] - min(box[axis] for box in boxes))
        high = tidy(max(box[axis + 3] for box in boxes) - slot["high"][axis])
        return (*sorted((tidy(v) for v in whole), reverse=True), low if low == high else 0)

    def _check(self, work: dict[str, Any]) -> None:
        wood = Wood(work)
        for a, b in combinations(wood.slots, 2):
            blocks = [(wood.bodies[a], wood.bodies[b]), (wood.bodies[a], wood.tenons[b])]
            blocks += [(wood.tenons[a], wood.bodies[b])]
            if wood.meets(a, b):
                blocks.append((wood.tenons[a], wood.tenons[b]))
            for mine, theirs in blocks:
                for p, q in product(mine, theirs):
                    shared = [min(p[i + 3], q[i + 3]) - max(p[i], q[i]) for i in range(3)]
                    assert min(shared) < 1e-3, f"{a} and {b} share the same wood: {p} {q}"
        for a, b in wood.joints:
            assert wood.ways(a, b), f"{a} and {b} could never be put together"


def tidy(value: float) -> float:
    """Hundredths of a millimetre, and whole numbers without a point."""
    rounded = round(value, 2)
    return int(rounded) if rounded == int(rounded) else rounded
