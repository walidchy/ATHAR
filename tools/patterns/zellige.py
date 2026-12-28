"""The pattern book of the zellige bench: panels grown ring by ring from their centre (panels.txt)."""

from __future__ import annotations

import math
from collections import Counter
from pathlib import Path
from typing import Any

from app.services.simulations import zellige as z
from patterns.words import L, Text, arabic

S2 = math.sqrt(2)
#: A flipped piece keeps its shape, but these two then stand turned.
FLIPPED = {"louza": 1, "triangle": 2}

FAMILIES = [
    {
        "id": "square",
        "title": L("Squares", "Carrés", "المربعات"),
        "note": L(
            "Four corners and a drawing that comes back at every quarter turn: panels that stand side by side on a wall with nothing between them.",
            "Quatre coins et un dessin qui revient à chaque quart de tour : des panneaux qui se posent côte à côte sur un mur, sans rien entre eux.",
            "أربع زوايا ورسم يتكرر كل ربع دورة: ألواح توضع جنباً إلى جنب على الجدار بلا فراغ بينها.",
        ),
    },
    {
        "id": "octagon",
        "title": L("Octagons", "Octogones", "المثمنات"),
        "note": L(
            "Eight sides around one centre. Between four of them a wall leaves a square, to be filled in its turn.",
            "Huit côtés autour d'un centre. Entre quatre d'entre eux, le mur laisse un carré, à remplir à son tour.",
            "ثمانية أضلاع حول مركز واحد. وبين كل أربعة منها يترك الجدار مربعاً يُملأ بدوره.",
        ),
    },
    {
        "id": "star",
        "title": L("Stars", "Étoiles", "النجوم"),
        "note": L(
            "The outline is part of the drawing: its notches wait for the pieces of the wall around it.",
            "Le contour fait partie du dessin : ses creux attendent les pièces du mur qui l'entoure.",
            "الحافة جزء من الرسم: تجاويفها تنتظر قطع الجدار المحيط بها.",
        ),
    },
    {
        "id": "wheel",
        "title": L("Wheels", "Roues", "العجلات"),
        "note": L(
            "They turn and have no mirror: every piece leans the same way, so the panel seems to move.",
            "Elles tournent et n'ont pas de miroir : toutes les pièces penchent du même côté, et le panneau semble bouger.",
            "تدور ولا مرآة لها: كل القطع تميل إلى الجهة نفسها، فيبدو اللوح كأنه يتحرك.",
        ),
    },
]
PLATE = {
    "square": L("Square {n}", "Carré {n}", "مربع {n}"),
    "octagon": L("Octagon {n}", "Octogone {n}", "مثمن {n}"),
    "star": L("Star {n}", "Étoile {n}", "نجمة {n}"),
    "wheel": L("Wheel {n}", "Roue {n}", "عجلة {n}"),
}

#: How a piece is counted: English, French, then the four Arabic forms.
COUNTED = {
    "khatam": (("khatam", "khatams"), ("khatam", "khatams"), ("خاتم", "خاتمان", "خواتم", "خاتماً")),
    "saft": (("saft", "safts"), ("saft", "safts"), ("سفط", "سفطان", "أسفاط", "سفطاً")),
    "louza": (("louza", "louzas"), ("louza", "louzas"), ("لوزة", "لوزتان", "لوزات", "لوزة")),
    "square": (("square", "squares"), ("carré", "carrés"), ("مربع", "مربعان", "مربعات", "مربعاً")),
    "triangle": (
        ("half square", "half squares"),
        ("demi-carré", "demi-carrés"),
        ("نصف مربع", "نصفا مربع", "أنصاف مربعات", "نصف مربع"),
    ),
    "octagon": (("octagon", "octagons"), ("octogone", "octogones"), ("مثمن", "مثمنان", "مثمنات", "مثمناً")),
    "cross": (
        ("cross", "crosses"),
        ("croix", "croix"),
        ("قطعة صليبية", "قطعتان صليبيتان", "قطع صليبية", "قطعة صليبية"),
    ),
}
AROUND = {
    "khatam": L("around a khatam", "autour d'un khatam", "حول خاتم"),
    "octagon": L("around an octagon", "autour d'un octogone", "حول مثمن"),
    "square": L("around a square", "autour d'un carré", "حول مربع"),
    "cross": L("around a cross", "autour d'une croix", "حول قطعة صليبية"),
}
POINT = L("around a point", "autour d'un point", "حول نقطة")
CIRCLES = ("حلقة واحدة", "حلقتين", "حلقات", "حلقة")


def counted(shape: str, n: int) -> Text:
    en, fr, ar = COUNTED[shape]
    return L(f"{n} {en[n > 1]}", f"{n} {fr[n > 1]}", arabic(n, *ar))


# ------------------------------------------------------------------ geometry


def turned(tile: dict[str, Any], eighths: int, mirror: bool = False) -> dict[str, Any]:
    x, y, r = tile["x"], tile["y"], tile["r"]
    if mirror:
        y, r = -y, -r - FLIPPED.get(tile["shape"], 0)
    a = eighths * math.pi / 4
    order = z.shapes()[tile["shape"]].order
    return tile | {
        "x": x * math.cos(a) - y * math.sin(a),
        "y": x * math.sin(a) + y * math.cos(a),
        "r": (r + eighths) % order,
    }


def ring(tile: dict[str, Any], symmetry: str) -> list[dict[str, Any]]:
    """Every place the symmetry of the panel takes one piece to, going round from the piece itself."""
    turns = int(symmetry[1:])
    found: dict[tuple, dict[str, Any]] = {}
    for mirror in (False, True) if symmetry[0] == "D" else (False,):
        for k in range(turns):
            t = turned(tile, k * 8 // turns, mirror)
            found.setdefault((round(t["x"], 6), round(t["y"], 6), t["r"]), t)
    start = math.atan2(tile["y"], tile["x"])
    return sorted(found.values(), key=lambda t: round((math.atan2(t["y"], t["x"]) - start) % (2 * math.pi), 6))


def corner(points: list[z.Vec], i: int) -> int:
    """The angle on the glazed side of a contour at one of its corners, in degrees."""
    p, a, b = points[i], points[i - 1], points[(i + 1) % len(points)]
    out = math.atan2(b[1] - p[1], b[0] - p[0])
    back = math.atan2(a[1] - p[1], a[0] - p[0])
    return round(math.degrees((back - out) % (2 * math.pi)))


def outline(tiles: list[dict[str, Any]]) -> list[z.Vec]:
    """The contour of the pieces laid so far. A panel that leaves a hole, or falls in two, has no place in the book."""
    loops, parts = z.boundary_loops(z.parse_tiles(tiles), 0.02)
    outer = [loop for loop in loops if z.signed_area(loop) > 0]
    assert parts == 1 and len(loops) == len(outer) == 1, (parts, len(loops))
    line = outer[0]
    return [p for i, p in enumerate(line) if corner(line, i) != 180]


def near(p: z.Vec, q: z.Vec) -> bool:
    return math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-6


def notch_corner(before: list[dict[str, Any]], piece: dict[str, Any]) -> int | None:
    """The corner a piece brings into the tightest notch it finds, or None when it only lies against an edge."""
    contours, _ = z.boundary_loops(z.parse_tiles(before), 0.02)
    mine = z.tile_polygon(z.parse_tiles([piece])[0])
    found = [
        (360 - corner(contour, i), corner(mine, j))
        for contour in contours
        for i, p in enumerate(contour)
        for j, q in enumerate(mine)
        if near(p, q) and corner(contour, i) > 180
    ]
    return min(found)[1] if found else None


def full_turn(tiles: list[dict[str, Any]]) -> list[int]:
    """The angles that meet at one point inside the panel: the point where the most different corners do."""
    polygons = [z.tile_polygon(t) for t in z.parse_tiles(tiles)]
    best: list[int] = []
    seen: list[z.Vec] = []
    for polygon in polygons:
        for p in polygon:
            if any(near(p, q) for q in seen):
                continue
            seen.append(p)
            around = [
                (
                    math.atan2(sum(v[1] for v in poly) / len(poly) - p[1], sum(v[0] for v in poly) / len(poly) - p[0]),
                    corner(poly, i),
                )
                for poly in polygons
                for i, q in enumerate(poly)
                if near(p, q)
            ]
            angles = [angle for _, angle in sorted(around)]
            if sum(angles) == 360 and (len(set(angles)), len(angles)) > (len(set(best)), len(best)):
                best = angles
    return best


# --------------------------------------------------------------------- plates


def read(path: Path) -> list[tuple[str, str, list[dict[str, Any]]]]:
    def number(pair: str) -> float:
        a, b = pair.split(",")
        return (int(a) + int(b) * S2) / 4

    panels = []
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line.strip() or line.startswith("#"):
            continue
        head, *rings = (part.split() for part in line.split("|"))
        panels.append(
            (
                head[0],
                head[1],
                [{"shape": s, "x": number(x), "y": number(y), "r": int(r), "glaze": g} for s, x, y, r, g in rings],
            )
        )
    return panels


def plate(family: str, number: int, symmetry: str, rings: list[dict[str, Any]]) -> dict[str, Any]:
    tiles: list[dict[str, Any]] = []
    sizes: list[tuple[str, int]] = []
    notches: list[tuple[str, int]] = []
    for step, piece in enumerate(rings):
        laid = ring(piece, symmetry)
        if step and (angle := notch_corner(tiles, piece)):
            notches.append((piece["shape"], angle))
        tiles += [
            {
                "id": f"r{step}-{i}",
                "shape": t["shape"],
                "x": round(t["x"], 6) + 0.0,
                "y": round(t["y"], 6) + 0.0,
                "r": t["r"],
                "glaze": t["glaze"],
                "ring": step,
            }
            for i, t in enumerate(laid)
        ]
        sizes.append((piece["shape"], len(laid)))

    pieces, (heart, alone) = len(tiles), sizes[0]
    around = AROUND[heart] if alone == 1 else POINT
    circles = len(sizes) - (alone == 1)
    turn = " + ".join(f"{angle}°" for angle in full_turn(tiles))
    hints = []
    if notches:
        corners = [
            L(f"{COUNTED[s][0][0]} {a}°", f"{COUNTED[s][1][0]} {a}°", f"{COUNTED[s][2][0]} {a}°")
            for s, a in dict.fromkeys(notches)
        ]
        hints.append(
            L(
                f"The corner each piece brings into the notch: {', '.join(c['en'] for c in corners)}.",
                f"L'angle que chaque pièce apporte dans le creux : {', '.join(c['fr'] for c in corners)}.",
                f"الزاوية التي تدخلها كل قطعة في التجويف: {'، '.join(c['ar'] for c in corners)}.",
            )
        )
    level = "beginner" if pieces <= 25 else "intermediate" if pieces <= 49 else "advanced"
    # the first piece is laid for the learner: with nothing beside it, there would be nothing to lay it against
    fixed, rest = tiles[0], tiles[1:]
    return {
        "id": f"{family}-{number}",
        "family": family,
        "pieces": pieces,
        "level": level,
        "minutes": max(3, round(pieces / 6)),
        "assist": True,
        "title": {lang: text.format(n=number) for lang, text in PLATE[family].items()},
        "story": L(
            f"{pieces} pieces in {circles} {'rings' if circles > 1 else 'ring'} {around['en']}. Lay the panel as it is drawn. The colours are yours, as long as they come back at every quarter turn.",
            f"{pieces} pièces en {circles} {'couronnes' if circles > 1 else 'couronne'} {around['fr']}. Posez le panneau tel qu'il est dessiné. Les couleurs sont les vôtres, pourvu qu'elles reviennent à chaque quart de tour.",
            f"{arabic(pieces, 'قطعة واحدة', 'قطعتان', 'قطع', 'قطعة')} في {arabic(circles, *CIRCLES)} {around['ar']}. ركّب اللوح كما هو مرسوم. الألوان لك، بشرط أن تتكرر كل ربع دورة.",
        ),
        "learn": L(
            f"Around one point of this panel: {turn} = 360°. A full turn, with nothing left over.",
            f"Autour d'un même point de ce panneau : {turn} = 360°. Un tour complet, sans reste.",
            f"حول نقطة واحدة من هذا اللوح: {turn} = 360°. دورة كاملة بلا بقية.",
        ),
        "hints": hints,
        "frame": [[round(x, 6) + 0.0, round(y, 6) + 0.0] for x, y in outline(tiles)],
        "fixed": [{k: v for k, v in fixed.items() if k != "ring"}],
        "start": [],
        "tray": dict(sorted(Counter(t["shape"] for t in rest).items())),
        "goal": {"rotation": 4},
        # what comes back when the panel turns: the bench can lay the copies of a piece all around
        "turns": int(symmetry[1:]),
        "steps": [counted(shape, n) for shape, n in sizes],
        "rubric": {"coverage": 45, "fit": 25, "inside": 10, "symmetry": 20},
        "mustPass": ["coverage", "fit"],
        "passScore": 80,
        "drawing": tiles,
    }


def book() -> dict[str, Any]:
    numbers: Counter[str] = Counter()
    models = []
    for family, symmetry, rings in read(Path(__file__).with_name("panels.txt")):
        numbers[family] += 1
        models.append(plate(family, numbers[family], symmetry, rings))
    # the richest panel stands at the door of the book
    cover = max(models, key=lambda model: model["pieces"])["id"]
    return {"version": "1.0.0", "cover": cover, "families": FAMILIES, "models": models}


def work(model: dict[str, Any]) -> list[dict[str, Any]]:
    """What a learner would send after laying the panel exactly as it is drawn."""
    return model["drawing"][1:]
