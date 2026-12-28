"""The pattern book of the joiner's bench: twelve things to put together dry, without glue and without a nail.

Each one is drawn on a `Board`: where its parts stand, in millimetres (x to the right, y up from the bench, z towards
the joiner), and which joint holds each to its neighbours. How it goes together is not written on its plate: `order`
keeps one way that works, and the engine makes every piece that way before the book is written.
"""

from __future__ import annotations

from functools import lru_cache
from typing import Any

from patterns.board import Board, Noun, mid
from patterns.words import L, Text, arabic

LEG = Noun("Leg", "Pied", "رِجل", "الرِّجل", ar_feminine=True)
SHORT_LEG = Noun("Short leg", "Pied court", "رِجل قصيرة", "الرِّجل القصيرة", ar_feminine=True)
LONG_LEG = Noun("Long leg", "Pied long", "رِجل طويلة", "الرِّجل الطويلة", ar_feminine=True)
RAIL = Noun("Rail", "Traverse", "عارضة", "العارضة", True, True)
STRETCHER = Noun("Stretcher", "Entretoise", "دعامة", "الدعامة", True, True)
SEAT = Noun("Seat", "Assise", "مقعد", "المقعد", True)
SIDE = Noun("Side", "Montant", "قائم", "القائم")
RUNG = Noun("Rung", "Barreau", "درجة", "الدرجة", ar_feminine=True)
UPRIGHT = Noun("Post", "Poteau", "قائم", "القائم")
BALUSTER = Noun("Baluster", "Balustre", "عمود رفيع", "العمود الرفيع")
SHORT_BAR = Noun("Short bar", "Barreau court", "قضيب قصير", "القضيب القصير")
LONG_BAR = Noun("Long bar", "Barreau long", "قضيب طويل", "القضيب الطويل")
STILE = Noun("Stile", "Montant", "قائم", "القائم")
MUNTIN = Noun("Muntin", "Petit montant", "قائم قصير", "القائم القصير")
PANEL = Noun("Panel", "Panneau", "لوح", "اللوح")
LONG_PANEL = Noun("Long panel", "Panneau long", "لوح طويل", "اللوح الطويل")
SHORT_PANEL = Noun("Short panel", "Panneau court", "لوح قصير", "اللوح القصير")
FRONT = Noun("Front", "Face avant", "وجه أمامي", "الوجه الأمامي", True)
BACK = Noun("Back", "Face arrière", "وجه خلفي", "الوجه الخلفي", True)
WALL = Noun("Side", "Côté", "جانب", "الجانب")
BOTTOM = Noun("Bottom", "Fond", "قاع", "القاع")
LID = Noun("Lid", "Couvercle", "غطاء", "الغطاء")
BOARD = Noun("Board", "Planche", "لوح", "اللوح", True)
SHELF = Noun("Shelf", "Tablette", "رفّ", "الرفّ", True)
CASE_BACK = Noun("Back", "Panneau arrière", "لوح خلفي", "اللوح الخلفي")
HALF = Noun("Half beam", "Demi-poutre", "نصف عارضة", "نصف العارضة", True)
WEDGE = Noun("Wedge", "Clavette", "إسفين", "الإسفين", True)
PEG = Noun("Peg", "Cheville", "وتد", "الوتد", True)
FOOT = Noun("Foot", "Patin", "قاعدة", "القاعدة", ar_feminine=True)
POST = Noun("Post", "Poteau", "عمود", "العمود")
BEARER = Noun("Bearer", "Support", "حامل", "الحامل")
TOP = Noun("Top", "Plateau", "سطح", "السطح")
SLAT = Noun("Slat", "Lame", "شريحة", "الشريحة", True, True)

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


# --------------------------------------------------------------- bars and frames


def ladder() -> dict[str, Any]:
    b = Board(lift=0)
    b.kind("side", SIDE, "leg")
    b.kind("rung", RUNG, "rail")
    for key, (side, x) in SIDES.items():
        b.put(f"side-{key}", "side", SIDE.at(side), mid(150 * x, 30), (0, 60), (-450, 450))
    for n in range(1, 6):
        b.put(f"rung-{n}", "rung", RUNG.nth(n), (-135, 135), mid(30, 30), mid(480 - 160 * n, 30))
        b.tenon(f"rung-{n}", "side-l", "side-r", deep=20, cut=(0.66, 0.66))
    return b.work()


def balustrade() -> dict[str, Any]:
    b = Board(lift=90)
    b.kind("post", UPRIGHT, "leg")
    b.kind("rail", RAIL, "rail")
    b.kind("baluster", BALUSTER, "seat")
    for key, (side, x) in SIDES.items():
        b.put(f"post-{key}", "post", UPRIGHT.at(side), mid(330 * x, 60), (0, 760), mid(0, 60))
    for key, where, low in (("b", "bottom", 80), ("t", "top", 620)):
        b.put(f"rail-{key}", "rail", RAIL.at(where), (-300, 300), (low, low + 50), mid(0, 60))
        b.tenon(f"rail-{key}", "post-l", "post-r", deep=36)
    for n in range(1, 6):
        b.put(f"baluster-{n}", "baluster", BALUSTER.nth(n), mid(100 * n - 300, 34), (130, 620), mid(0, 34))
        b.tenon(f"baluster-{n}", "rail-b", "rail-t", deep=20, cut=(0.6, 0.6))
    return b.work()


def lattice() -> dict[str, Any]:
    b = Board(lift=70)
    b.kind("stile", STILE, "leg")
    b.kind("rail", RAIL, "rail")
    b.kind("short", SHORT_BAR, "stretcher")
    b.kind("long", LONG_BAR, "seat")
    for key, (side, x) in SIDES.items():
        b.put(f"stile-{key}", "stile", STILE.at(side), mid(215 * x, 50), (0, 36), (-320, 320))
    for key, (depth, z) in DEPTHS.items():
        b.put(f"rail-{key}", "rail", RAIL.at(depth), (-190, 190), (0, 36), mid(295 * z, 50))
        b.tenon(f"rail-{key}", "stile-l", "stile-r", deep=30)
    across = {"f": ("front", 135), "m": ("middle", 0), "b": ("back", -135)}
    along = {"l": ("left", -95), "m": ("middle", 0), "r": ("right", 95)}
    for key, (where, z) in across.items():
        b.put(f"short-{key}", "short", SHORT_BAR.at(where), (-190, 190), (6, 30), mid(z, 24))
        b.tenon(f"short-{key}", "stile-l", "stile-r", deep=14, cut=(0.6, 0.6))
    for key, (where, x) in along.items():
        b.put(f"long-{key}", "long", LONG_BAR.at(where), mid(x, 24), (6, 30), (-270, 270))
        b.tenon(f"long-{key}", "rail-f", "rail-b", deep=14, cut=(0.6, 0.6))
        for other in across:
            b.lap(f"short-{other}", f"long-{key}")
    return b.work()


# ------------------------------------------------------------- panels left free

HEIGHTS = {"t": ("top", -1), "m": ("middle", 0), "b": ("bottom", 1)}


def leaf(stile: float, half: float, long: float) -> Board:
    """A door leaf lying on the bench, its top away from the joiner: two stiles and three rails."""
    b = Board(lift=0)
    b.kind("stile", STILE, "leg")
    b.kind("rail", RAIL, "rail")
    for key, (side, x) in SIDES.items():
        b.put(f"stile-{key}", "stile", STILE.at(side), mid((half + stile / 2) * x, stile), (0, 30), (-long, long))
    for key, (where, z) in HEIGHTS.items():
        b.put(f"rail-{key}", "rail", RAIL.at(where), (-half, half), (0, 30), mid((long - 45) * z, 90))
        b.tenon(f"rail-{key}", "stile-l", "stile-r", deep=45)
    return b


def door_two() -> dict[str, Any]:
    b = leaf(stile=80, half=150, long=400)
    b.kind("panel", PANEL, "panel")
    for key, where, z in (("t", "top", (-310, -45)), ("b", "bottom", (45, 310))):
        b.put(f"panel-{key}", "panel", PANEL.at(where), (-150, 150), (6, 24), z)
        b.groove(f"panel-{key}", "stile-l", "stile-r", deep=9, thick=8, stopped=True)
        b.groove(f"panel-{key}", f"rail-{key}", "rail-m", deep=9, thick=8)
    return b.work()


def door_four() -> dict[str, Any]:
    b = leaf(stile=80, half=190, long=450)
    b.kind("muntin", MUNTIN, "stretcher")
    b.kind("panel", PANEL, "panel")
    names = {
        "tl": L("Top left panel", "Panneau du haut, à gauche", "اللوح العلوي الأيسر"),
        "tr": L("Top right panel", "Panneau du haut, à droite", "اللوح العلوي الأيمن"),
        "bl": L("Bottom left panel", "Panneau du bas, à gauche", "اللوح السفلي الأيسر"),
        "br": L("Bottom right panel", "Panneau du bas, à droite", "اللوح السفلي الأيمن"),
    }
    for key, where, z in (("t", "top", (-360, -45)), ("b", "bottom", (45, 360))):
        b.put(f"muntin-{key}", "muntin", MUNTIN.at(where), (-25, 25), (0, 30), z)
        b.tenon(f"muntin-{key}", f"rail-{key}", "rail-m", deep=30)
        for side, x in (("l", (-190, -25)), ("r", (25, 190))):
            b.put(f"panel-{key}{side}", "panel", names[key + side], x, (6, 24), z)
            b.groove(f"panel-{key}{side}", f"stile-{side}", f"muntin-{key}", deep=9, thick=8, stopped=True)
            b.groove(f"panel-{key}{side}", f"rail-{key}", "rail-m", deep=9, thick=8)
    return b.work()


def chest() -> dict[str, Any]:
    b = Board(lift=110)
    b.kind("post", UPRIGHT, "leg", turns=True)
    kinds = {
        ("top", "fb"): Noun("Long top rail", "Traverse longue du haut", "عارضة طويلة علوية", "", True, True),
        ("low", "fb"): Noun("Long bottom rail", "Traverse longue du bas", "عارضة طويلة سفلية", "", True, True),
        ("top", "lr"): Noun("Short top rail", "Traverse courte du haut", "عارضة قصيرة علوية", "", True, True),
        ("low", "lr"): Noun("Short bottom rail", "Traverse courte du bas", "عارضة قصيرة سفلية", "", True, True),
    }
    for (level, walls), noun in kinds.items():
        b.kind(f"{level}-{walls}", noun, "rail" if level == "top" else "stretcher")
    b.kind("panel-fb", LONG_PANEL, "panel")
    b.kind("panel-lr", SHORT_PANEL, "panel")
    b.kind("bottom", BOTTOM, "seat")
    b.kind("lid", LID, "seat")
    for key, turn in CORNERS.items():
        depth, side, x, z = corner(key)
        b.put(f"post-{key}", "post", UPRIGHT.at(depth, side), mid(275 * x, 50), (0, 460), mid(175 * z, 50), turn=turn)
    levels = {"top": (390, 460), "low": (50, 120)}
    said = {
        "top": lambda where: L(f"Top {where[0]} rail", f"Traverse du haut, {where[1]}", f"العارضة العلوية {where[2]}"),
        "low": lambda where: L(
            f"Bottom {where[0]} rail", f"Traverse du bas, {where[1]}", f"العارضة السفلية {where[2]}"
        ),
    }
    walls = {
        "f": ("front", "devant", "الأمامية"),
        "b": ("back", "derrière", "الخلفية"),
        "l": ("left", "à gauche", "اليسرى"),
        "r": ("right", "à droite", "اليمنى"),
    }
    for wall, where in walls.items():
        across = wall in "fb"
        out = 1 if wall in "fr" else -1
        kind = "fb" if across else "lr"
        posts = [f"post-{key}" for key in CORNERS if wall in key]

        def stand(thick: float, across: bool = across, out: int = out) -> tuple:
            """Along the front or the back, or along a side."""
            return ((-250, 250), mid(175 * out, thick)) if across else (mid(275 * out, thick), (-150, 150))

        for level, y in levels.items():
            x, z = stand(26)
            b.put(f"{level}-{wall}", f"{level}-{kind}", said[level](where), x, y, z)
            b.tenon(f"{level}-{wall}", *posts, deep=24)
        x, z = stand(16)
        b.put(f"panel-{wall}", f"panel-{kind}", PANEL.at(where[0]), x, (120, 390), z)
        b.groove(f"panel-{wall}", *posts, deep=9, thick=8, stopped=True)
        b.groove(f"panel-{wall}", f"low-{wall}", f"top-{wall}", deep=9, thick=8)
    b.put("bottom", "bottom", BOTTOM.the, (-262, 262), (76, 90), (-162, 162))
    for key in CORNERS:
        # the bottom goes round the four posts
        _, _, x, z = corner(key)
        b.away("bottom", span(250 * x, 280 * x), (76, 90), span(150 * z, 180 * z), why=f"post-{key}")
    b.groove("bottom", *(f"low-{wall}" for wall in walls), deep=8, thick=8, room=2)
    b.put("lid", "lid", LID.the, (-325, 325), (460, 482), (-225, 225), rests=True)
    b.touch("lid", *(f"post-{key}" for key in CORNERS), above=True)
    return b.work()


def span(a: float, b: float) -> tuple[float, float]:
    return min(a, b), max(a, b)


# ------------------------------------------------------------- boxes and shelves


def box() -> dict[str, Any]:
    b = Board(lift=0)
    b.kind("front", FRONT, "rail")
    b.kind("back", BACK, "rail")
    b.kind("side", WALL, "leg")
    b.kind("bottom", BOTTOM, "panel")
    b.kind("lid", LID, "seat")
    b.put("front", "front", FRONT.the, (-210, 210), (0, 176), (122, 140))
    b.put("back", "back", BACK.the, (-210, 210), (0, 200), (-140, -122))
    b.put("bottom", "bottom", BOTTOM.the, (-192, 192), (18, 30), (-122, 122))
    b.put("lid", "lid", LID.the, (-192, 192), (178, 190), (-122, 140), apart=(0, 110, 50))
    for key, (side, x) in SIDES.items():
        b.put(f"side-{key}", "side", WALL.at(side), mid(201 * x, 18), (0, 200), (-122, 122))
        for end in ("front", "back"):
            b.dovetail(f"side-{key}", end, [(14, 50), (70, 106), (126, 162)], deep=18)
    # the groove of the bottom comes out in a socket, where a tail hides it
    b.groove("bottom", "front", "back", deep=7, thick=8, room=2)
    b.groove("bottom", "side-l", "side-r", deep=7, thick=8, room=2, stopped=True)
    b.groove("lid", "side-l", "side-r", deep=7, thick=8, room=1)
    b.groove("lid", "back", deep=7, thick=8, room=1, stopped=True)
    return b.work()


def drawer() -> dict[str, Any]:
    b = Board(lift=0)
    b.kind("front", FRONT, "rail")
    b.kind("side", WALL, "leg")
    b.kind("back", BACK, "stretcher")
    b.kind("bottom", BOTTOM, "panel")
    b.put("front", "front", FRONT.the, (-200, 200), (0, 130), (158, 180))
    b.put("back", "back", BACK.the, (-186, 186), (34, 120), (-176, -162))
    b.put("bottom", "bottom", BOTTOM.the, (-186, 186), (14, 24), (-180, 158), apart=(0, 0, -150))
    for key, (side, x) in SIDES.items():
        b.put(f"side-{key}", "side", WALL.at(side), mid(193 * x, 14), (0, 130), (-180, 158))
        # the sockets stop short of the outer face: from the front, nothing shows
        b.dovetail(f"side-{key}", "front", [(10, 42), (52, 82), (92, 122)], deep=14)
    b.tenon("back", "side-l", "side-r", deep=7, cut=(1, 1))
    b.groove("bottom", "side-l", "side-r", deep=6, thick=6, room=1)
    b.groove("bottom", "front", deep=6, thick=6, room=1, stopped=True)
    return b.work()


def bookcase() -> dict[str, Any]:
    b = Board(lift=0)
    b.kind("side", WALL, "leg")
    b.kind("board", BOARD, "rail")
    b.kind("shelf", SHELF, "seat")
    b.kind("back", CASE_BACK, "panel")
    for key, (side, x) in SIDES.items():
        b.put(f"side-{key}", "side", WALL.at(side), mid(249 * x, 22), (0, 700), (-120, 120))
    for key, where, low in (("b", "bottom", 40), ("t", "top", 670)):
        b.put(f"board-{key}", "board", BOARD.at(where), (-238, 238), (low, low + 20), (-108, 118))
        b.tenon(f"board-{key}", "side-l", "side-r", deep=12, cut=(0.6, 0.5))
    for key, where, low in (("b", "bottom", 250), ("t", "top", 460)):
        b.put(f"shelf-{key}", "shelf", SHELF.at(where), (-238, 238), (low, low + 20), (-108, 118))
        # open at the back, stopped before the front edge
        b.groove(f"shelf-{key}", "side-l", "side-r", deep=8, thick=12, room=1, run=(-120, 95))
    b.put("back", "back", CASE_BACK.the, (-250, 250), (20, 690), (-120, -108))
    for key, (_, x) in SIDES.items():
        b.away(f"side-{key}", span(238 * x, 250 * x), (20, 690), (-120, -108), why="back")
    b.touch("back", "side-l", "side-r", "board-b", "board-t")
    return b.work()


# --------------------------------------------------------------- made to carry


def beam() -> dict[str, Any]:
    b = Board(lift=110)
    b.kind("half", HALF, "leg")
    b.kind("wedge", WEDGE, "wedge")
    b.kind("peg", PEG, "seat")
    whole, deep = (0, 90), (-45, 45)
    b.put("half-l", "half", HALF.at("left"), (-400, 120), whole, deep)
    b.put("half-r", "half", HALF.at("right"), (-120, 400), whole, deep)
    b.away("half-l", (-120, 15), (30, 90), deep, why="half-r")
    b.away("half-l", (15, 120), (60, 90), deep, why="half-r")
    b.away("half-r", (-120, -15), (0, 30), deep, why="half-l")
    b.away("half-r", (-15, 120), (0, 60), deep, why="half-l")
    b.touch("half-r", "half-l", above=True)
    b.put("wedge", "wedge", WEDGE.the, (-15, 15), (30, 60), (-60, 60), apart=(0, 55, 150))
    b.touch("wedge", "half-l", "half-r")
    for key, (side, x) in SIDES.items():
        b.put(f"peg-{key}", "peg", PEG.at(side), mid(70 * x, 16), (0, 100), mid(0, 16))
        for half in ("half-l", "half-r"):
            b.hole(half, f"peg-{key}")
        b.touch(f"peg-{key}", "half-l", "half-r", above=True)
    return b.work()


def trestle_table() -> dict[str, Any]:
    b = Board(lift=80)
    b.kind("foot", FOOT, "stretcher")
    b.kind("post", POST, "leg")
    b.kind("bearer", BEARER, "stretcher")
    b.kind("stretcher", STRETCHER, "rail")
    b.kind("wedge", WEDGE, "wedge")
    b.kind("top", TOP, "seat")
    b.put("stretcher", "stretcher", STRETCHER.the, (-238, 238), (180, 250), mid(0, 28))
    for key, (side, x) in SIDES.items():
        b.put(f"foot-{key}", "foot", FOOT.at(side), mid(260 * x, 60), (0, 50), (-230, 230))
        b.put(f"post-{key}", "post", POST.at(side), mid(260 * x, 44), (50, 430), mid(0, 90))
        # no wider than the post, or the wedge would have no way down
        b.put(f"bearer-{key}", "bearer", BEARER.at(side), mid(260 * x, 44), (430, 474), (-200, 200))
        b.tenon(f"post-{key}", f"foot-{key}", f"bearer-{key}", deep=32)
        b.tenon("stretcher", f"post-{key}", deep=44, cut=(0.72, 0.7), out=46)
        # behind the post, through the end of the stretcher
        b.put(f"wedge-{key}", "wedge", WEDGE.at(side), span(282 * x, 298 * x), (160, 280), mid(0, 10))
        b.hole("stretcher", f"wedge-{key}")
        b.touch(f"wedge-{key}", "stretcher", above=True)
    b.put("top", "top", TOP.the, (-380, 380), (474, 502), (-230, 230), rests=True)
    b.tenon("top", "bearer-l", "bearer-r", deep=16, cut=(0.1, 1 / 3), peg=True)
    return b.work()


def chair() -> dict[str, Any]:
    b = Board(lift=80)
    b.kind("short-leg", SHORT_LEG, "leg", turns=True)
    b.kind("long-leg", LONG_LEG, "leg", turns=True)
    b.kind("rail", RAIL, "rail")
    b.kind("stretcher", Noun("Side stretcher", "Entretoise de côté", "دعامة جانبية", ""), "stretcher")
    b.kind("middle", Noun("Middle stretcher", "Entretoise du milieu", "دعامة وسطى", ""), "stretcher")
    backs = {
        "low": L("Bottom back rail", "Traverse basse du dossier", "عارضة الظهر السفلى"),
        "top": L("Top back rail", "Traverse haute du dossier", "عارضة الظهر العليا"),
    }
    b.kind("back-rail", Noun("Back rail", "Traverse de dossier", "عارضة ظهر", ""), "rail")
    b.kind("slat", SLAT, "panel")
    b.kind("seat", SEAT, "seat")
    for key, turn in CORNERS.items():
        depth, side, x, z = corner(key)
        kind, height = ("short-leg", 420) if depth == "front" else ("long-leg", 860)
        b.put(f"leg-{key}", kind, LEG.at(depth, side), mid(180 * x, 36), (0, height), mid(180 * z, 36), turn=turn)
    for key, (depth, z) in DEPTHS.items():
        b.put(f"rail-{key}", "rail", RAIL.at(depth), (-162, 162), (360, 420), mid(180 * z, 20))
        b.tenon(f"rail-{key}", f"leg-{key}l", f"leg-{key}r", deep=24, cut=(0.5, 1 / 3))
    for key, (side, x) in SIDES.items():
        b.put(f"rail-{key}", "rail", RAIL.at(side), mid(180 * x, 20), (360, 420), (-162, 162))
        b.put(f"str-{key}", "stretcher", STRETCHER.at(side), mid(180 * x, 18), (150, 180), (-162, 162))
        b.tenon(f"rail-{key}", f"leg-f{key}", f"leg-b{key}", deep=24, cut=(0.5, 1 / 3))
        b.tenon(f"str-{key}", f"leg-f{key}", f"leg-b{key}", deep=20)
    b.put("str-m", "middle", STRETCHER.at("middle"), (-171, 171), (153, 177), mid(0, 18))
    b.tenon("str-m", "str-l", "str-r", deep=10, cut=(0.66, 0.5))
    for key, low in (("low", 560), ("top", 800)):
        b.put(f"back-{key}", "back-rail", backs[key], (-162, 162), (low, low + 50), mid(-180, 20))
        b.tenon(f"back-{key}", "leg-bl", "leg-br", deep=24)
    for key, where, x in (("l", "left", -90), ("m", "middle", 0), ("r", "right", 90)):
        b.put(f"slat-{key}", "slat", SLAT.at(where), mid(x, 50), (610, 800), mid(-180, 10))
        b.tenon(f"slat-{key}", "back-low", "back-top", deep=12, cut=(0.8, 0.7))
    b.put("seat", "seat", SEAT.the, (-200, 200), (420, 440), (-160, 200), rests=True)
    b.tenon("seat", "leg-fl", "leg-fr", deep=14, cut=(1 / 3, 1 / 3), peg=True)
    b.touch("seat", "rail-l", "rail-r", above=True)
    return b.work()


# -------------------------------------------------------------------- the book

FAMILIES = [
    {
        "id": "frames",
        "title": L("Bars and frames", "Barreaux et cadres", "قضبان وأطر"),
        "note": L(
            "Many parts held between two others. What goes inside goes in first, and one push closes all the joints that point the same way.",
            "Beaucoup de pièces tenues entre deux autres. Ce qui va dedans se place d'abord, et une seule poussée ferme tous les assemblages parallèles.",
            "قطع كثيرة ممسوكة بين قطعتين. ما يوضع في الداخل يوضع أولاً، ودفعة واحدة تغلق كل الوصلات المتوازية.",
        ),
    },
    {
        "id": "panels",
        "title": L("Panels left free", "Panneaux libres", "ألواح حرّة"),
        "note": L(
            "A frame holds its panels in a groove, without glue, so that they can swell and shrink. They have to be there before it closes.",
            "Un cadre tient ses panneaux dans une rainure, sans colle, pour qu'ils gonflent et se retirent. Ils doivent y être avant qu'il se ferme.",
            "الإطار يمسك ألواحه في مجرى دون غراء لتنتفخ وتتقلص. ويجب أن تكون فيه قبل أن يُغلق.",
        ),
    },
    {
        "id": "boxes",
        "title": L("Boxes and shelves", "Boîtes et rayonnages", "علب ورفوف"),
        "note": L(
            "Wide boards joined at their edges, with tails, stopped grooves, and a bottom or a back that comes last or never.",
            "De larges planches assemblées par leurs bords : queues d'aronde, rainures arrêtées, et un fond qui vient au bon moment ou pas du tout.",
            "ألواح عريضة تتصل من حوافّها: ذيول حمام ومجارٍ مسدودة، وقاع يأتي في وقته أو لا يأتي.",
        ),
    },
    {
        "id": "carry",
        "title": L("Made to carry", "Faits pour porter", "صُنعت لتحمل"),
        "note": L(
            "Here the joints take a weight or a pull. A hook, a wedge or an H of stretchers shares it between the parts.",
            "Ici les assemblages reçoivent un poids ou une traction. Un crochet, une clavette ou un H d'entretoises les répartit entre les pièces.",
            "هنا تتلقى الوصلات ثقلاً أو شدّاً. خطّاف أو إسفين أو دعامات على شكل H توزّعه بين القطع.",
        ),
    },
]


def piece(name: str, family: str, level: str, minutes: int, draw, order: str, **words: Any) -> dict[str, Any]:
    return {"id": name, "family": family, "level": level, "minutes": minutes, "draw": draw, "order": order} | words


#: `order` is one way that works: a letter names the bench the next parts go to, and "close" brings the two together.
PIECES = [
    piece(
        "ladder",
        "frames",
        "beginner",
        3,
        ladder,
        "A side-l rung-1 rung-2 rung-3 rung-4 rung-5 side-r",
        title=L("Ladder", "Échelle", "سلّم"),
        story=L(
            "Two sides and five rungs, lying on the bench. Put it together so that every rung is held at both ends.",
            "Deux montants et cinq barreaux, couchés sur l'établi. Assemblez-la pour que chaque barreau soit tenu aux deux bouts.",
            "قائمان وخمس درجات ممددة على الطاولة. ركّبه حتى تُمسك كل درجة من طرفيها.",
        ),
        learn=L(
            "Joints that point the same way can all close with one push. Whatever goes between two parts goes in before they meet.",
            "Des assemblages parallèles se ferment tous d'une seule poussée. Ce qui va entre deux pièces se place avant qu'elles se rejoignent.",
            "الوصلات المتوازية تُغلق كلها بدفعة واحدة. وما يوضع بين قطعتين يوضع قبل أن تلتقيا.",
        ),
        hints=[
            L(
                "Give one side its five rungs first.",
                "Garnissez d'abord un montant de ses cinq barreaux.",
                "ضع الدرجات الخمس في قائم واحد أولاً.",
            ),
        ],
    ),
    piece(
        "balustrade",
        "frames",
        "intermediate",
        4,
        balustrade,
        "A rail-b baluster-1 baluster-2 baluster-3 baluster-4 baluster-5 rail-t post-l post-r",
        title=L("Balustrade", "Balustrade", "درابزين"),
        story=L(
            "Five balusters stand between two rails, and the rails are held by two posts.",
            "Cinq balustres se tiennent entre deux traverses, et deux poteaux tiennent les traverses.",
            "خمسة أعمدة رفيعة تقف بين عارضتين، وقائمان يمسكان العارضتين.",
        ),
        learn=L(
            "Upright joints close from above, the others from the side. What is inside is finished before what goes around it.",
            "Les assemblages verticaux se ferment par le haut, les autres par le côté. On finit l'intérieur avant ce qui l'entoure.",
            "الوصلات القائمة تُغلق من فوق، والأخرى من الجانب. يُنهى الداخل قبل ما يحيط به.",
        ),
        hints=[
            L(
                "Stand the five balusters on the bottom rail.",
                "Plantez les cinq balustres sur la traverse du bas.",
                "أقِم الأعمدة الرفيعة الخمسة على العارضة السفلية.",
            ),
            L(
                "The posts come after the top rail: one push from each side.",
                "Les poteaux viennent après la traverse du haut : une poussée de chaque côté.",
                "القائمان يأتيان بعد العارضة العلوية: دفعة من كل جانب.",
            ),
        ],
    ),
    piece(
        "lattice",
        "frames",
        "advanced",
        6,
        lattice,
        "A short-f short-m short-b long-l long-m long-r rail-f rail-b stile-l stile-r",
        title=L("Lattice in its frame", "Treillis dans son cadre", "شبكة في إطارها"),
        story=L(
            "Six thin bars cross at half their thickness, and a frame takes all their ends.",
            "Six barreaux fins se croisent à mi-épaisseur, et un cadre reçoit tous leurs bouts.",
            "ستة قضبان رفيعة تتقاطع عند نصف سُمكها، وإطار يستقبل أطرافها كلها.",
        ),
        learn=L(
            "Where two bars cross, each gives up half of its thickness, and both stay in one plane. The crossings close from above and the ends from the side: never both in one move.",
            "Là où deux barreaux se croisent, chacun cède la moitié de son épaisseur et tous deux restent dans le même plan. Les croisements se ferment par le haut et les bouts par le côté : jamais les deux d'un même geste.",
            "حيث يتقاطع قضيبان يتنازل كل منهما عن نصف سُمكه فيبقيان في مستوى واحد. التقاطعات تُغلق من فوق والأطراف من الجانب: لا الاثنان بحركة واحدة.",
        ),
        hints=[
            L(
                "Lay the three short bars down, then drop the long ones across them.",
                "Posez les trois barreaux courts, puis déposez les longs en travers.",
                "ضع القضبان القصيرة الثلاثة ثم أنزل الطويلة فوقها بالعرض.",
            ),
            L(
                "In the frame, the two rails close before the two stiles.",
                "Dans le cadre, les deux traverses se ferment avant les deux montants.",
                "في الإطار تُغلق العارضتان قبل القائمين.",
            ),
        ],
    ),
    piece(
        "door-two",
        "panels",
        "beginner",
        4,
        door_two,
        "A stile-l rail-t rail-m rail-b panel-t panel-b stile-r",
        title=L("Door with two panels", "Porte à deux panneaux", "باب بلوحين"),
        story=L(
            "Two stiles, three rails, and two panels in their grooves. The leaf is put together lying flat, its top away from you.",
            "Deux montants, trois traverses et deux panneaux dans leurs rainures. Le vantail se monte à plat, son haut loin de vous.",
            "قائمان وثلاث عوارض ولوحان في مجاريهما. يُركَّب الباب ممدداً وأعلاه بعيد عنك.",
        ),
        learn=L(
            "A panel is not glued: the groove holds it on four sides and leaves it room to swell and shrink with the seasons. So it has to go in before the last stile.",
            "Un panneau ne se colle pas : la rainure le tient sur quatre côtés et lui laisse la place de gonfler et de se retirer avec les saisons. Il doit donc entrer avant le dernier montant.",
            "اللوح لا يُلصق: يمسكه المجرى من جوانبه الأربعة ويترك له مكاناً لينتفخ ويتقلص مع الفصول. لذلك يجب أن يدخل قبل القائم الأخير.",
        ),
        hints=[
            L(
                "Put the three rails into one stile.",
                "Mettez les trois traverses dans un seul montant.",
                "ضع العوارض الثلاث في قائم واحد.",
            ),
            L(
                "Slide each panel between two rails, then close with the other stile.",
                "Glissez chaque panneau entre deux traverses, puis fermez avec l'autre montant.",
                "مرّر كل لوح بين عارضتين ثم أغلق بالقائم الآخر.",
            ),
        ],
    ),
    piece(
        "door-four",
        "panels",
        "advanced",
        6,
        door_four,
        "A rail-t muntin-t rail-m muntin-b rail-b panel-tl panel-tr panel-bl panel-br stile-l stile-r",
        title=L("Door with four panels", "Porte à quatre panneaux", "باب بأربعة ألواح"),
        story=L(
            "Two short muntins stand between the rails and share the leaf between four panels.",
            "Deux petits montants se tiennent entre les traverses et partagent le vantail entre quatre panneaux.",
            "قائمان قصيران بين العوارض يقسمان الباب إلى أربعة ألواح.",
        ),
        learn=L(
            "The more a leaf is divided, the more it is built from its middle outwards: the rails and the muntins, the panels, and then the two stiles that hold everything.",
            "Plus un vantail est divisé, plus il se monte du milieu vers l'extérieur : les traverses et les petits montants, les panneaux, puis les deux montants qui tiennent tout.",
            "كلما زاد تقسيم الباب بُني من وسطه نحو الخارج: العوارض والقوائم القصيرة، ثم الألواح، ثم القائمان اللذان يمسكان كل شيء.",
        ),
        hints=[
            L(
                "Once a stile holds the rails, they are kept apart and a muntin finds no room. Start from the middle.",
                "Une fois qu'un montant tient les traverses, elles gardent leur écart et un petit montant n'a plus la place d'entrer. Commencez par le milieu.",
                "حين يمسك قائم العوارض يثبت ما بينها ولا يجد القائم القصير مكاناً. ابدأ من الوسط.",
            ),
            L(
                "Rails and muntins in one line, the panels from both sides, the stiles at the end.",
                "Traverses et petits montants en ligne, les panneaux par les deux côtés, les montants à la fin.",
                "العوارض والقوائم القصيرة في صف واحد، ثم الألواح من الجانبين، ثم القائمان في النهاية.",
            ),
        ],
    ),
    piece(
        "chest",
        "panels",
        "advanced",
        12,
        chest,
        "A post-fl low-f top-f panel-f post-fr low-l low-r top-l top-r panel-l panel-r bottom "
        "B post-bl low-b top-b panel-b post-br close A lid",
        title=L("Chest with framed panels", "Coffre à panneaux", "صندوق بألواح مؤطرة"),
        story=L(
            "Four posts, eight rails, four panels, a bottom and a lid. Nothing is glued, and nothing is forced.",
            "Quatre poteaux, huit traverses, quatre panneaux, un fond et un couvercle. Rien n'est collé et rien n'est forcé.",
            "أربعة قوائم وثماني عوارض وأربعة ألواح وقاع وغطاء. لا شيء يُلصق ولا شيء يُدفع بالقوة.",
        ),
        learn=L(
            "A large piece is a few flat ones: two faces, what stands between them, and one push. Every frame and panel follows the same rule, one size up.",
            "Un grand meuble, ce sont quelques pièces plates : deux faces, ce qui se tient entre elles, et une poussée. La règle du cadre et du panneau reste la même, à une autre échelle.",
            "القطعة الكبيرة بضع قطع مسطحة: وجهان وما يقف بينهما ودفعة واحدة. قاعدة الإطار واللوح لا تتغير، يتغير حجمها فقط.",
        ),
        hints=[
            L(
                "Make the whole front on the main bench and the whole back on the side bench.",
                "Montez toute la face avant sur l'établi principal et toute la face arrière sur l'établi d'appoint.",
                "ركّب الوجه الأمامي كله على الطاولة الرئيسية والوجه الخلفي كله على الطاولة الجانبية.",
            ),
            L(
                "The side rails, the side panels and the bottom go into the front before you close.",
                "Les traverses et les panneaux de côté, puis le fond, entrent dans la face avant avant de fermer.",
                "عوارض الجانبين وألواحهما والقاع تدخل في الوجه الأمامي قبل الإغلاق.",
            ),
        ],
    ),
    piece(
        "drawer",
        "boxes",
        "beginner",
        3,
        drawer,
        "A side-l front back side-r bottom",
        title=L("Drawer", "Tiroir", "دُرج"),
        story=L(
            "The front is held by tails that do not show from outside. The back is not as deep as the sides, and there is a reason for it.",
            "La face avant est tenue par des queues d'aronde qu'on ne voit pas du dehors. La face arrière est moins haute que les côtés, et il y a une raison à cela.",
            "الوجه الأمامي تمسكه ذيول حمام لا تظهر من الخارج. والوجه الخلفي أقصر من الجانبين، ولذلك سبب.",
        ),
        learn=L(
            "Every pull on the handle tries to tear the front off, and the tails hold it. The bottom slides in under the back: it can swell, and it can be changed.",
            "Chaque fois qu'on tire la poignée, on cherche à arracher la face avant, et les queues la retiennent. Le fond se glisse sous la face arrière : il peut gonfler, et on peut le changer.",
            "كل شدّة على المقبض تحاول نزع الوجه الأمامي، والذيول تمسكه. والقاع ينزلق تحت الوجه الخلفي: يمكنه أن ينتفخ ويمكن تغييره.",
        ),
        hints=[
            L(
                "Fit the front and the back to one side, then bring the other side.",
                "Ajustez l'avant et l'arrière sur un côté, puis amenez l'autre côté.",
                "ثبّت الأمامي والخلفي في جانب واحد ثم أحضر الجانب الآخر.",
            ),
        ],
    ),
    piece(
        "box",
        "boxes",
        "intermediate",
        4,
        box,
        "A side-l front back bottom side-r lid",
        title=L("Box with a sliding lid", "Boîte à couvercle coulissant", "علبة بغطاء منزلق"),
        story=L(
            "Four walls held by dovetails, a bottom caught in a groove all around, and a lid that slides.",
            "Quatre parois tenues par des queues d'aronde, un fond pris dans une rainure tout autour, et un couvercle qui coulisse.",
            "أربعة جدران تمسكها ذيول الحمام، وقاع في مجرى يحيط به، وغطاء ينزلق.",
        ),
        learn=L(
            "A tail is wider at its end than at its root. It goes in sideways, and then nothing can pull the walls apart along its length.",
            "Une queue d'aronde est plus large au bout qu'à la racine. Elle entre par le côté, et plus rien ne peut écarter les parois dans sa longueur.",
            "ذيل الحمامة أعرض عند طرفه منه عند أصله. يدخل من الجانب، ثم لا يستطيع شيء أن يفصل الجدارين في اتجاه طوله.",
        ),
        hints=[
            L(
                "Once the four walls are closed, the bottom has no way in.",
                "Une fois les quatre parois fermées, le fond ne peut plus entrer.",
                "حين تُغلق الجدران الأربعة لا يبقى للقاع مدخل.",
            ),
            L(
                "One side, then the front and the back, the bottom, and the other side.",
                "Un côté, puis l'avant et l'arrière, le fond, et l'autre côté.",
                "جانب، ثم الأمامي والخلفي، ثم القاع، ثم الجانب الآخر.",
            ),
        ],
    ),
    piece(
        "bookcase",
        "boxes",
        "intermediate",
        4,
        bookcase,
        "A side-l board-b board-t side-r shelf-b shelf-t back",
        title=L("Bookcase", "Bibliothèque", "خزانة كتب"),
        story=L(
            "Two sides, a top and a bottom board held by tenons, two shelves in stopped grooves, and a back.",
            "Deux côtés, une planche en haut et une en bas tenues par des tenons, deux tablettes dans des rainures arrêtées, et un panneau arrière.",
            "جانبان ولوح علوي ولوح سفلي تمسكهما ألسنة، ورفّان في مجريين مسدودين، ولوح خلفي.",
        ),
        learn=L(
            "A shelf slides in along its groove, and the groove stops before the front edge so that it does not show. The back closes the way in, and keeps the case from leaning.",
            "Une tablette se glisse le long de sa rainure, et la rainure s'arrête avant le bord avant pour qu'on ne la voie pas. Le panneau arrière ferme le passage et empêche le meuble de pencher.",
            "ينزلق الرفّ في مجراه، ويتوقف المجرى قبل الحافة الأمامية حتى لا يظهر. واللوح الخلفي يغلق المدخل ويمنع الخزانة من الميل.",
        ),
        hints=[
            L(
                "The top and the bottom boards only enter sideways: they go in before the second side.",
                "Les planches du haut et du bas n'entrent que de côté : elles passent avant le deuxième côté.",
                "اللوحان العلوي والسفلي لا يدخلان إلا من الجانب: يوضعان قبل الجانب الثاني.",
            ),
            L(
                "The shelves come from behind, as long as nothing closes the back.",
                "Les tablettes viennent de derrière, tant que rien ne ferme l'arrière.",
                "الرفّان يأتيان من الخلف ما دام الخلف مفتوحاً.",
            ),
        ],
    ),
    piece(
        "beam",
        "carry",
        "beginner",
        3,
        beam,
        "A half-l half-r wedge peg-l peg-r",
        title=L("A beam longer than its tree", "Une poutre plus longue que son arbre", "عارضة أطول من شجرتها"),
        story=L(
            "Two timbers hook into each other. A wedge fills the space between the hooks, and two pegs go through both.",
            "Deux pièces de bois s'accrochent l'une à l'autre. Une clavette remplit l'espace entre les crochets, et deux chevilles traversent les deux.",
            "قطعتان من الخشب تتشابك إحداهما بالأخرى. إسفين يملأ ما بين الخطافين، ووتدان يخترقان القطعتين.",
        ),
        learn=L(
            "The two halves are the same piece, turned end for end. The harder the beam is pulled, the harder the hooks press on the wedge: it is the shape that holds.",
            "Les deux moitiés sont la même pièce, retournée bout pour bout. Plus on tire sur la poutre, plus les crochets serrent la clavette : c'est la forme qui tient.",
            "النصفان قطعة واحدة مقلوبة طرفاً على طرف. كلما شُدّت العارضة ضغط الخطافان على الإسفين أكثر: الشكل هو الذي يمسك.",
        ),
        hints=[
            L(
                "Lay one half on the other. The wedge comes from the side, the pegs from above.",
                "Posez une moitié sur l'autre. La clavette vient de côté, les chevilles par le dessus.",
                "ضع نصفاً على الآخر. الإسفين يأتي من الجانب والوتدان من فوق.",
            ),
        ],
    ),
    piece(
        "trestle-table",
        "carry",
        "intermediate",
        6,
        trestle_table,
        "A foot-l post-l bearer-l stretcher B foot-r post-r bearer-r close A wedge-l wedge-r top",
        title=L("Table held by two wedges", "Table tenue par deux clavettes", "طاولة يمسكها إسفينان"),
        story=L(
            "Two trestles, a long stretcher that goes right through them, and two wedges. It comes apart as it went together.",
            "Deux tréteaux, une longue entretoise qui les traverse, et deux clavettes. Elle se démonte comme elle se monte.",
            "حاملان ودعامة طويلة تخترقهما وإسفينان. تُفكّ كما رُكّبت.",
        ),
        learn=L(
            "The stretcher goes through the post, and a wedge stops it on the other side. Tap the wedge down and the whole table tightens; take it out and the table travels flat.",
            "L'entretoise traverse le poteau, et une clavette l'arrête de l'autre côté. On enfonce la clavette et toute la table se serre ; on la retire et la table voyage à plat.",
            "تخترق الدعامة العمود ويوقفها إسفين من الجهة الأخرى. يُطرق الإسفين فتشتد الطاولة كلها، ويُنزع فتُنقل الطاولة مفككة.",
        ),
        hints=[
            L(
                "A stretcher with its wedge already in cannot go through the post.",
                "Une entretoise qui a déjà sa clavette ne passe plus dans le poteau.",
                "دعامة فيها إسفينها لا تمرّ في العمود.",
            ),
            L(
                "Build one trestle on each bench, with the stretcher in one of them.",
                "Montez un tréteau sur chaque établi, avec l'entretoise dans l'un des deux.",
                "ركّب حاملاً على كل طاولة، والدعامة في أحدهما.",
            ),
        ],
    ),
    piece(
        "chair",
        "carry",
        "advanced",
        12,
        chair,
        "A leg-fl rail-f leg-fr B str-l str-m str-r close A rail-l rail-r "
        "B back-low slat-l slat-m slat-r back-top rail-b leg-bl leg-br close A seat",
        title=L("Chair with a slatted back", "Chaise à dossier ajouré", "كرسي بظهر مشبّك"),
        story=L(
            "Two short legs, two long ones, four rails, stretchers in the shape of an H, and a back with three slats between two rails.",
            "Deux pieds courts, deux longs, quatre traverses, des entretoises en H, et un dossier de trois lames entre deux traverses.",
            "رِجلان قصيرتان ورِجلان طويلتان وأربع عوارض ودعامات على شكل H، وظهر من ثلاث شرائح بين عارضتين.",
        ),
        learn=L(
            "The H and the back are finished before they meet the legs. A chair is a few small assemblies that close one after the other, each along its own line.",
            "Le H et le dossier sont finis avant de rencontrer les pieds. Une chaise, ce sont quelques petits ensembles qui se ferment l'un après l'autre, chacun dans sa direction.",
            "الدعامات والظهر تُنجز قبل أن تلتقي بالأرجل. الكرسي بضع مجموعات صغيرة تُغلق الواحدة بعد الأخرى، كل واحدة في اتجاهها.",
        ),
        hints=[
            L(
                "Between two stretchers already held by the legs, the middle one has no room. Make the H on the side bench.",
                "Entre deux entretoises déjà tenues par les pieds, celle du milieu n'a plus la place d'entrer. Montez le H sur l'établi d'appoint.",
                "بين دعامتين تمسكهما الأرجل لا تجد الوسطى مكاناً. ركّب الدعامات الثلاث على الطاولة الجانبية.",
            ),
            L(
                "Then make the back on the side bench: slats between their two rails, and the long legs after.",
                "Montez ensuite le dossier sur l'établi d'appoint : les lames entre leurs deux traverses, puis les pieds longs.",
                "ثم ركّب الظهر على الطاولة الجانبية: الشرائح بين عارضتيها ثم الرِّجلان الطويلتان.",
            ),
        ],
    ),
]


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


def count(parts: int, joints: int) -> Text:
    return L(
        f"{parts} parts, {joints} joints.",
        f"{parts} pièces, {joints} assemblages.",
        f"{arabic(parts, 'قطعة واحدة', 'قطعتان', 'قطع', 'قطعة')}، {arabic(joints, 'وصلة واحدة', 'وصلتان', 'وصلات', 'وصلة')}.",
    )


def model(about: dict[str, Any]) -> dict[str, Any]:
    work = about["draw"]()
    counted = count(len(work["slots"]), len(work["joints"]))
    return {
        "id": about["id"],
        "family": about["family"],
        "pieces": len(work["slots"]),
        "level": about["level"],
        "minutes": about["minutes"],
        "title": about["title"],
        "story": {lang: f"{text} {counted[lang]}" for lang, text in about["story"].items()},
        "learn": about["learn"],
        "hints": about["hints"],
        "work": work,
        "goal": {},
        "rubric": {"joints": 50, "parts": 20, "clean": 30},
        "mustPass": ["joints", "parts"],
        "passScore": 80,
    }


@lru_cache(maxsize=1)
def book() -> dict[str, Any]:
    return {"version": "1.0.0", "cover": "chair", "families": FAMILIES, "models": [model(about) for about in PIECES]}


def work(model: dict[str, Any]) -> dict[str, Any]:
    """What a learner would send after putting the piece together one of the ways that work."""
    order = next(about["order"] for about in PIECES if about["id"] == model["id"])
    return {"ops": moves(model["work"], order)}
