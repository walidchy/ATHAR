"""Builds content/simulations/zellige.json and its golden vectors.

Run from the repository root:

    .venv/Scripts/python tools/build_zellige.py

The piece library is written by hand below as exact numbers (a + b*sqrt(2)).
Challenge layouts are *constructed* from the geometry, then measured by the same
engine that scores learners, so a challenge can never ship with an impossible
or a wrong reference solution.
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "apps" / "api"))
OUT = ROOT / "content" / "simulations"

S2 = math.sqrt(2)
H = 0.5  # [0, H] reads as sqrt(2)/2


def v(ax: float, bx: float, ay: float, by: float):
    return [[ax, bx], [ay, by]]


# Counter-clockwise, centred on the piece. Every coordinate is a + b*sqrt(2).
SHAPES = {
    "khatam": {
        "names": {"en": "Khatam (seal)", "fr": "Khatam (sceau)", "ar": "الخاتم"},
        "note": {
            "en": "Two squares, one turned 45°. Tips of 90°, notches that welcome 135°.",
            "fr": "Deux carrés, l'un tourné de 45°. Pointes de 90°, creux qui accueillent 135°.",
            "ar": "مربعان أحدهما مدار بـ45°. رؤوس بـ90° وتجاويف تستقبل 135°.",
        },
        "order": 1,
        "vertices": [
            v(1, 1, 0, 0),
            v(1, H, 0, H),
            v(1, H, 1, H),
            v(0, H, 1, H),
            v(0, 0, 1, 1),
            v(0, -H, 1, H),
            v(-1, -H, 1, H),
            v(-1, -H, 0, H),
            v(-1, -1, 0, 0),
            v(-1, -H, 0, -H),
            v(-1, -H, -1, -H),
            v(0, -H, -1, -H),
            v(0, 0, -1, -1),
            v(0, H, -1, -H),
            v(1, H, -1, -H),
            v(1, H, 0, -H),
        ],
    },
    "saft": {
        "names": {"en": "Saft (long hexagon)", "fr": "Saft (hexagone allongé)", "ar": "السفط"},
        "note": {
            "en": "Six equal edges. Two tips of 90°, four corners of 135°.",
            "fr": "Six côtés égaux. Deux pointes de 90°, quatre angles de 135°.",
            "ar": "ستة أضلاع متساوية. رأسان بـ90° وأربع زوايا بـ135°.",
        },
        "order": 4,
        "vertices": [v(0, 0, -H, -H), v(0, H, -H, 0), v(0, H, H, 0), v(0, 0, H, H), v(0, -H, H, 0), v(0, -H, -H, 0)],
    },
    "louza": {
        "names": {"en": "Louza (almond)", "fr": "Louza (amande)", "ar": "اللوزة"},
        "note": {
            "en": "A rhombus of 45° and 135°: it closes the notch of a khatam exactly.",
            "fr": "Un losange de 45° et 135° : il ferme exactement le creux du khatam.",
            "ar": "معين بزاويتي 45° و135°: يملأ تجويف الخاتم بالضبط.",
        },
        "order": 4,
        "vertices": [
            v(-H, -0.25, 0, -0.25),
            v(H, -0.25, 0, -0.25),
            v(H, 0.25, 0, 0.25),
            v(-H, 0.25, 0, 0.25),
        ],
    },
    "square": {
        "names": {"en": "Square", "fr": "Carré", "ar": "المربع"},
        "note": {
            "en": "Four right angles, edge 1.",
            "fr": "Quatre angles droits, côté 1.",
            "ar": "أربع زوايا قائمة، الضلع 1.",
        },
        "order": 2,
        "vertices": [v(-H, 0, -H, 0), v(H, 0, -H, 0), v(H, 0, H, 0), v(-H, 0, H, 0)],
    },
    "triangle": {
        "names": {"en": "Half square", "fr": "Demi-carré", "ar": "نصف المربع"},
        "note": {
            "en": "A square cut along its diagonal: legs 1, long edge √2.",
            "fr": "Un carré coupé en diagonale : côtés 1, grand côté √2.",
            "ar": "مربع مقطوع على قطره: ضلعان بطول 1 ووتر √2.",
        },
        "order": 8,
        "vertices": [v(-H, 0, -H, 0), v(H, 0, -H, 0), v(-H, 0, H, 0)],
    },
    "octagon": {
        "names": {"en": "Heart octagon", "fr": "Octogone de cœur", "ar": "مثمن القلب"},
        "note": {
            "en": "What remains of a khatam once its eight points are cut away. Edge √2.",
            "fr": "Ce qui reste d'un khatam quand on coupe ses huit pointes. Côté √2.",
            "ar": "ما يبقى من الخاتم بعد قطع رؤوسه الثمانية. الضلع √2.",
        },
        "order": 1,
        "vertices": [
            v(1, H, 0, H),
            v(0, H, 1, H),
            v(0, -H, 1, H),
            v(-1, -H, 0, H),
            v(-1, -H, 0, -H),
            v(0, -H, -1, -H),
            v(0, H, -1, -H),
            v(1, H, 0, -H),
        ],
    },
    "cross": {
        "names": {"en": "Cross", "fr": "Croix", "ar": "الصليب الهندسي"},
        "note": {
            "en": "The space left between four khatams. Four safts fill it too.",
            "fr": "L'espace laissé entre quatre khatams. Quatre safts le remplissent aussi.",
            "ar": "الفراغ بين أربعة خواتم. ويملؤه أيضاً أربعة أسفاط.",
        },
        "order": 2,
        "vertices": [
            v(1, 1, 0, 0),
            v(1, H, 0, H),
            v(0, H, 0, H),
            v(0, H, 1, H),
            v(0, 0, 1, 1),
            v(0, -H, 1, H),
            v(0, -H, 0, H),
            v(-1, -H, 0, H),
            v(-1, -1, 0, 0),
            v(-1, -H, 0, -H),
            v(0, -H, 0, -H),
            v(0, -H, -1, -H),
            v(0, 0, -1, -1),
            v(0, H, -1, -H),
            v(0, H, 0, -H),
            v(1, H, 0, -H),
        ],
    },
}

GLAZES = {
    "ivory": {"hex": "#EDE4D0", "names": {"en": "Ivory", "fr": "Ivoire", "ar": "عاجي"}},
    "green": {"hex": "#1E6B56", "names": {"en": "Atlas green", "fr": "Vert Atlas", "ar": "أخضر الأطلس"}},
    "cobalt": {"hex": "#1D4C8F", "names": {"en": "Cobalt", "fr": "Cobalt", "ar": "كوبالت"}},
    "honey": {"hex": "#CF8A2A", "names": {"en": "Honey", "fr": "Miel", "ar": "عسلي"}},
    "manganese": {"hex": "#2A2024", "names": {"en": "Manganese", "fr": "Manganèse", "ar": "منغنيز"}},
    "celadon": {"hex": "#86B5A2", "names": {"en": "Celadon", "fr": "Céladon", "ar": "سيلادون"}},
    "oxblood": {"hex": "#7C2B24", "names": {"en": "Oxblood", "fr": "Sang de bœuf", "ar": "أحمر داكن"}},
}

PITCH = 2 + 2 * S2


def t(tid, shape, x, y, r, glaze):
    return {"id": tid, "shape": shape, "x": round(x, 10), "y": round(y, 10), "r": r % 8, "glaze": glaze}


def rot(x, y, k):
    a = k * math.pi / 4
    return (x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a))


def almond_ring(glaze="honey"):
    """Eight louzas in the notches of a khatam: together they close an octagon of side 2."""
    out = []
    # louza 0 has its 135-degree corner in the notch between tip 0 and tip 45
    tip0, tip1, notch = (1 + S2, 0.0), (1 + S2 / 2, 1 + S2 / 2), (1 + S2 / 2, S2 / 2)
    cx = (tip0[0] + tip1[0]) / 2
    cy = (tip0[1] + tip1[1]) / 2
    # edges leave the notch towards tip0 (-45 deg) and tip1 (90 deg): the acute axis is 112.5 deg
    del notch
    for k in range(8):
        x, y = rot(cx, cy, k)
        out.append(t(f"l{k}", "louza", x, y, 2 + k, glaze))
    return out


def star(cx, cy, glaze, tid):
    return t(tid, "khatam", cx, cy, 0, glaze)


def cross_safts(cx, cy, glazes, prefix):
    d = (1 + S2) / 2
    return [
        t(f"{prefix}n", "saft", cx, cy + d, 0, glazes[0]),
        t(f"{prefix}e", "saft", cx + d, cy, 2, glazes[1]),
        t(f"{prefix}s", "saft", cx, cy - d, 0, glazes[0]),
        t(f"{prefix}w", "saft", cx - d, cy, 2, glazes[1]),
    ]


def swirl():
    """Khatam + 8 safts + 8 louzas: turns like a wheel, has no mirror."""
    out = [star(0, 0, "cobalt", "c")]
    # The saft enters the notch with a 135-degree corner; one arm runs along each star edge.
    best = None
    from app.services.simulations import zellige as z

    khatam = z.Tile("c", "khatam", 0, 0, 0, "cobalt")
    kp = z.tile_polygon(khatam)
    tip0, notch, tip1 = kp[0], kp[1], kp[2]
    for r in range(4):
        probe = z.tile_polygon(z.Tile("p", "saft", 0, 0, r, "ivory"))
        for i in range(6):
            a, b, c = probe[i - 1], probe[i], probe[(i + 1) % 6]
            dx, dy = notch[0] - b[0], notch[1] - b[1]
            if (
                math.hypot(a[0] + dx - tip1[0], a[1] + dy - tip1[1]) < 1e-6
                and math.hypot(c[0] + dx - tip0[0], c[1] + dy - tip0[1]) < 1e-6
            ):
                best = (dx, dy, r)
                break
        if best:
            break
    assert best, "no saft orientation fits the notch"
    dx, dy, r0 = best
    for k in range(8):
        x, y = rot(dx, dy, k)
        out.append(t(f"s{k}", "saft", x, y, r0 + k, "ivory"))
    # the 45-degree wedge that remains at every tip takes a louza
    tiles = z.parse_tiles(out)
    loops, _ = z.boundary_loops(tiles, 0.02)
    outer = max(loops, key=z.area)
    n = len(outer)
    k = 0
    for i, p in enumerate(outer):
        if abs(math.hypot(*p) - (1 + S2)) > 1e-6:
            continue
        a, b = outer[i - 1], outer[(i + 1) % n]
        cx, cy = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
        ang = math.atan2(cy - p[1], cx - p[0])  # long axis of the louza
        r = round((ang - math.pi / 8) / (math.pi / 4))
        out.append(t(f"l{k}", "louza", cx, cy, r, "green"))
        k += 1
    assert k == 8, k
    return out


def field(nx, ny, stars, safts):
    out = []
    for j in range(ny):
        for i in range(nx):
            out.append(star(i * PITCH, j * PITCH, stars[(i + j) % len(stars)], f"k{i}{j}"))
    for j in range(ny - 1):
        for i in range(nx - 1):
            out += cross_safts((i + 0.5) * PITCH, (j + 0.5) * PITCH, safts, f"x{i}{j}")
    # recentre on the origin
    ox, oy = (nx - 1) * PITCH / 2, (ny - 1) * PITCH / 2
    return [{**p, "x": round(p["x"] - ox, 10), "y": round(p["y"] - oy, 10)} for p in out]


def build() -> dict:
    definition = {
        "version": "2.0.0",
        "unit": "edge",
        "tolerances": {"snap": 0.45, "edge": 0.02, "overlapArea": 0.01, "gapArea": 0.02},
        "shapes": SHAPES,
        "glazes": GLAZES,
        "challenges": [],
    }
    path = OUT / "zellige.json"
    path.write_text(json.dumps(definition, ensure_ascii=False, indent=1), encoding="utf-8", newline="\n")

    from app.services.simulations import zellige as z

    z.load_definition.cache_clear()
    z.shapes.cache_clear()

    def outline(layout):
        loops, comps = z.boundary_loops(z.parse_tiles(layout), 0.02)
        outer = [lp for lp in loops if z.signed_area(lp) > 0]
        assert comps == 1 and len(outer) == 1, (comps, len(outer))
        # drop collinear points
        lp, keep = outer[0], []
        for i, p in enumerate(lp):
            a, b = lp[i - 1], lp[(i + 1) % len(lp)]
            if abs((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) > 1e-6:
                keep.append(p)
        return [[round(x, 10), round(y, 10)] for x, y in keep]

    def challenge(
        cid,
        level,
        title,
        story,
        learn,
        hints,
        solution,
        fixed_ids,
        tray,
        rubric,
        goal,
        must,
        start=None,
        pass_score=80,
        minutes=5,
        assist=True,
    ):
        fixed = [p for p in solution if p["id"] in fixed_ids]
        return {
            "id": cid,
            "level": level,
            "minutes": minutes,
            "assist": assist,
            "title": title,
            "story": story,
            "learn": learn,
            "hints": hints,
            "frame": outline(solution),
            "fixed": fixed,
            "start": start or [],
            "tray": tray,
            "goal": goal,
            "rubric": rubric,
            "mustPass": must,
            "passScore": pass_score,
            "solution": [p for p in solution if p["id"] not in fixed_ids],
        }

    ring = [star(0, 0, "cobalt", "c"), *almond_ring()]

    heart = [t("o", "octagon", 0, 0, 0, "ivory")]
    # eight half squares complete the khatam; their long edge sits on the octagon
    for k in range(8):
        # right-angle corner points outwards, on the tip
        x, y = rot(1 + S2 / 2, 0, k)
        heart.append(t(f"p{k}", "triangle", x, y, 3 + k, "green" if k % 2 == 0 else "honey"))

    cross = [
        star(i * PITCH - PITCH / 2, j * PITCH - PITCH / 2, "cobalt", f"k{i}{j}") for i in range(2) for j in range(2)
    ]
    cross += cross_safts(0, 0, ("ivory", "ivory"), "x")

    panel = field(3, 3, ("cobalt", "green"), ("ivory", "ivory"))
    wheel = swirl()

    # The damaged panel: a wrong turn, a wrong glaze and a hole.
    healthy = field(2, 2, ("green",), ("ivory", "honey"))
    healthy.append(t("heart", "square", 0, 0, 0, "ivory"))
    healthy.pop()
    damaged = [dict(p) for p in healthy]
    for p in damaged:
        if p["id"] == "x00n":
            p["r"] = 1
        if p["id"] == "k10":
            p["glaze"] = "oxblood"
    damaged = [p for p in damaged if p["id"] != "x00w"]

    definition["challenges"] = [
        challenge(
            "almond-ring",
            "beginner",
            {"en": "Set the eight almonds", "fr": "Poser les huit amandes", "ar": "ركّب اللوزات الثماني"},
            {
                "en": "The khatam is already on the bench. Slide a louza into each notch and watch the outline become a perfect octagon.",
                "fr": "Le khatam est déjà sur l'établi. Glissez une louza dans chaque creux et regardez le contour devenir un octogone parfait.",
                "ar": "الخاتم موضوع على الطاولة. أدخل لوزة في كل تجويف وشاهد الحافة تصير مثمناً تاماً.",
            },
            {
                "en": "At each tip, 45° + 90° + 45° = 180°. Three pieces make one straight line.",
                "fr": "À chaque pointe, 45° + 90° + 45° = 180°. Trois pièces font une ligne droite.",
                "ar": "عند كل رأس: 45° + 90° + 45° = 180°. ثلاث قطع تصنع خطاً مستقيماً.",
            },
            [
                {
                    "en": "The wide corner of the louza (135°) goes into the notch.",
                    "fr": "Le grand angle de la louza (135°) entre dans le creux.",
                    "ar": "الزاوية الواسعة للوزة (135°) تدخل في التجويف.",
                },
                {
                    "en": "Turn the piece by one step (45°) each time you move to the next notch.",
                    "fr": "Tournez la pièce d'un cran (45°) à chaque nouveau creux.",
                    "ar": "أدر القطعة بخطوة واحدة (45°) كلما انتقلت إلى التجويف التالي.",
                },
            ],
            ring,
            {"c"},
            {"louza": 8},
            {"coverage": 50, "fit": 20, "inside": 10, "symmetry": 20},
            {"rotation": 8},
            ["coverage", "fit"],
            minutes=3,
        ),
        challenge(
            "open-khatam",
            "beginner",
            {"en": "Rebuild the seal", "fr": "Reconstruire le sceau", "ar": "أعد بناء الخاتم"},
            {
                "en": "Cut away the eight points of a khatam and an octagon remains. Put the points back, alternating two glazes.",
                "fr": "Coupez les huit pointes d'un khatam : il reste un octogone. Remettez les pointes en alternant deux émaux.",
                "ar": "إذا قُطعت رؤوس الخاتم الثمانية بقي مثمن. أعد الرؤوس وبدّل بين لونين.",
            },
            {
                "en": "The octagon's edge is √2 because it is the diagonal of the little square you cut in half.",
                "fr": "Le côté de l'octogone vaut √2 : c'est la diagonale du petit carré coupé en deux.",
                "ar": "ضلع المثمن يساوي √2 لأنه قطر المربع الصغير المقطوع نصفين.",
            },
            [
                {
                    "en": "Only the long edge of the half square matches the octagon.",
                    "fr": "Seul le grand côté du demi-carré correspond à l'octogone.",
                    "ar": "الضلع الطويل وحده يطابق ضلع المثمن.",
                },
                {
                    "en": "Alternate the two glazes all the way round: the panel must repeat every quarter turn.",
                    "fr": "Alternez les deux émaux sur tout le tour : le motif doit se répéter à chaque quart de tour.",
                    "ar": "بدّل بين اللونين على امتداد الدورة: يجب أن يتكرر النمط كل ربع دورة.",
                },
            ],
            heart,
            {"o"},
            {"triangle": 8},
            {"coverage": 45, "fit": 20, "inside": 5, "symmetry": 15, "palette": 15},
            {"rotation": 4, "minGlazes": 3, "maxGlazes": 3},
            ["coverage", "fit"],
            minutes=4,
        ),
        challenge(
            "four-safts",
            "intermediate",
            {"en": "The space between four stars", "fr": "L'espace entre quatre étoiles", "ar": "الفراغ بين أربع نجوم"},
            {
                "en": "Four khatams touch by their tips and leave a cross-shaped gap. Fill it with a single kind of piece.",
                "fr": "Quatre khatams se touchent par la pointe et laissent un vide en croix. Remplissez-le avec un seul type de pièce.",
                "ar": "أربعة خواتم تتلامس برؤوسها وتترك فراغاً على شكل صليب. املأه بنوع واحد من القطع.",
            },
            {
                "en": "Four tips of 90° meet in the middle: 4 × 90° = 360°, a full turn with nothing left over.",
                "fr": "Quatre pointes de 90° se rejoignent au centre : 4 × 90° = 360°, un tour complet sans reste.",
                "ar": "أربعة رؤوس بـ90° تلتقي في الوسط: 4 × 90° = 360°، دورة كاملة بلا بقية.",
            },
            [
                {
                    "en": "Start from the point where two khatams touch.",
                    "fr": "Partez du point où deux khatams se touchent.",
                    "ar": "ابدأ من نقطة تلامس خاتمين.",
                },
                {
                    "en": "Two safts stand upright, two lie flat.",
                    "fr": "Deux safts sont debout, deux sont couchés.",
                    "ar": "سفطان قائمان وسفطان مستلقيان.",
                },
            ],
            cross,
            {"k00", "k01", "k10", "k11"},
            {"saft": 4, "square": 2, "louza": 2},
            {"coverage": 50, "fit": 25, "inside": 5, "symmetry": 20},
            {"rotation": 4},
            ["coverage", "fit"],
            minutes=4,
        ),
        challenge(
            "repair-panel",
            "intermediate",
            {"en": "Repair the panel", "fr": "Réparer le panneau", "ar": "رمّم اللوح"},
            {
                "en": "A setter left three faults in this panel: a piece turned the wrong way, a glaze that breaks the order and a hole. Find them.",
                "fr": "Un poseur a laissé trois défauts : une pièce mal tournée, un émail qui rompt l'ordre et un trou. Trouvez-les.",
                "ar": "ترك واضع الزليج ثلاثة عيوب: قطعة مدارة خطأً، ولون يكسر النظام، وفراغ. اعثر عليها.",
            },
            {
                "en": "Symmetry is a checking tool: turn the panel in your mind by half a turn and whatever changed is wrong.",
                "fr": "La symétrie sert à contrôler : faites pivoter le panneau d'un demi-tour en pensée, ce qui change est faux.",
                "ar": "التماثل أداة مراقبة: أدر اللوح ذهنياً نصف دورة، وما تغيّر فهو الخطأ.",
            },
            [
                {
                    "en": "Compare the four stars. One of them does not belong.",
                    "fr": "Comparez les quatre étoiles. L'une d'elles détonne.",
                    "ar": "قارن النجوم الأربع. إحداها دخيلة.",
                },
                {
                    "en": "Where two pieces overlap, one of them is turned by one step.",
                    "fr": "Là où deux pièces se chevauchent, l'une est tournée d'un cran.",
                    "ar": "حيث تتراكب قطعتان، إحداهما مدارة بخطوة.",
                },
            ],
            healthy,
            set(),
            {"saft": 2},
            {"coverage": 40, "fit": 25, "inside": 5, "symmetry": 30},
            {"rotation": 2},
            ["coverage", "fit", "symmetry"],
            start=damaged,
            minutes=5,
        ),
        challenge(
            "swirl",
            "advanced",
            {"en": "The wheel without a mirror", "fr": "La roue sans miroir", "ar": "العجلة بلا مرآة"},
            {
                "en": "Eight safts and eight almonds can turn around a khatam like a wheel. Every piece leans the same way.",
                "fr": "Huit safts et huit amandes peuvent tourner autour d'un khatam comme une roue. Toutes les pièces penchent du même côté.",
                "ar": "ثمانية أسفاط وثماني لوزات تدور حول خاتم كالعجلة. كل القطع تميل إلى الجهة نفسها.",
            },
            {
                "en": "A pattern can repeat eight times per turn and still have no mirror line. Rotation and reflection are two different symmetries.",
                "fr": "Un motif peut se répéter huit fois par tour sans avoir d'axe de miroir. Rotation et réflexion sont deux symétries différentes.",
                "ar": "قد يتكرر النمط ثماني مرات في الدورة دون أي محور انعكاس. الدوران والانعكاس تماثلان مختلفان.",
            },
            [
                {
                    "en": "A 135° corner of the saft goes into the notch, one long side runs along the star.",
                    "fr": "Un angle de 135° du saft entre dans le creux, un côté suit l'étoile.",
                    "ar": "زاوية 135° من السفط تدخل التجويف، وضلع منه يساير النجمة.",
                },
                {
                    "en": "Once the eight safts are set, a 45° wedge remains at each tip: that is a louza.",
                    "fr": "Une fois les huit safts posés, il reste un coin de 45° à chaque pointe : c'est une louza.",
                    "ar": "بعد وضع الأسفاط الثمانية تبقى زاوية 45° عند كل رأس: مكانها لوزة.",
                },
            ],
            wheel,
            {"c"},
            {"saft": 8, "louza": 8},
            {"coverage": 45, "fit": 25, "inside": 5, "symmetry": 25},
            {"rotation": 8},
            ["coverage", "fit"],
            minutes=8,
            assist=False,
        ),
        challenge(
            "star-field",
            "advanced",
            {"en": "Lay a full panel", "fr": "Poser un panneau complet", "ar": "ركّب لوحاً كاملاً"},
            {
                "en": "Nine khatams, sixteen safts, one frame. Keep the panel unchanged after a quarter turn, colours included.",
                "fr": "Neuf khatams, seize safts, un cadre. Le panneau doit rester identique après un quart de tour, couleurs comprises.",
                "ar": "تسعة خواتم وستة عشر سفطاً وإطار واحد. يجب ألا يتغير اللوح بعد ربع دورة، بالألوان أيضاً.",
            },
            {
                "en": "A wall is never drawn whole. One correct cell, repeated with care, covers any surface.",
                "fr": "On ne dessine jamais un mur entier. Une cellule juste, répétée avec soin, couvre n'importe quelle surface.",
                "ar": "لا يُرسم الجدار كاملاً أبداً. خلية واحدة صحيحة تُكرَّر بعناية فتغطي أي مساحة.",
            },
            [
                {
                    "en": "Place the centre star first and work outwards.",
                    "fr": "Posez d'abord l'étoile centrale puis allez vers l'extérieur.",
                    "ar": "ضع النجمة الوسطى أولاً ثم اتجه نحو الخارج.",
                },
                {
                    "en": "Stars that swap places in a quarter turn need the same glaze.",
                    "fr": "Les étoiles qui échangent leur place au quart de tour doivent avoir le même émail.",
                    "ar": "النجوم التي تتبادل أماكنها في ربع دورة تحتاج اللون نفسه.",
                },
            ],
            panel,
            {"k11"},
            {"khatam": 8, "saft": 16},
            {"coverage": 45, "fit": 20, "inside": 5, "symmetry": 20, "palette": 10},
            {"rotation": 4, "minGlazes": 3, "maxGlazes": 5},
            ["coverage", "fit"],
            minutes=12,
            assist=False,
        ),
        {
            "id": "free",
            "level": "creative",
            "minutes": 0,
            "assist": True,
            "title": {"en": "Open bench", "fr": "Établi libre", "ar": "طاولة حرة"},
            "story": {
                "en": "No frame, no model. Compose what you like: the engine still tells you whether your panel would hold on a wall.",
                "fr": "Ni cadre ni modèle. Composez librement : le moteur vous dit quand même si votre panneau tiendrait au mur.",
                "ar": "لا إطار ولا نموذج. ألّف ما تشاء: والمحرك يخبرك هل سيثبت لوحك على الجدار.",
            },
            "learn": {
                "en": "Joined, without holes, without overlaps: that is the whole contract between a drawing and a wall.",
                "fr": "Jointif, sans trou, sans chevauchement : voilà tout le contrat entre un dessin et un mur.",
                "ar": "متصل، بلا ثقوب، بلا تراكب: هذا كل العقد بين الرسم والجدار.",
            },
            "hints": [],
            "frame": None,
            "fixed": [],
            "start": [],
            "tray": {},
            "goal": {"connected": True, "minTiles": 12, "rotation": 2, "minGlazes": 2, "maxGlazes": 5},
            "rubric": {"joined": 35, "fit": 25, "ambition": 15, "symmetry": 15, "palette": 10},
            "mustPass": ["joined", "fit"],
            "passScore": 70,
            "solution": [],
        },
    ]
    path.write_text(json.dumps(definition, ensure_ascii=False, indent=1), encoding="utf-8", newline="\n")
    z.load_definition.cache_clear()
    z.shapes.cache_clear()
    return definition


def golden(definition: dict) -> dict:
    from app.services.simulations import zellige as z

    cases = []
    for ch in definition["challenges"]:
        if not ch["solution"]:
            continue
        full = [*ch["fixed"], *ch["solution"]]
        for name, tiles in (
            ("solution", ch["solution"]),
            ("empty", []),
            ("one-missing", ch["solution"][:-1]),
            ("shifted", [{**ch["solution"][0], "x": ch["solution"][0]["x"] + 0.2}, *ch["solution"][1:]]),
        ):
            res = z.validate(ch["id"], tiles)
            cases.append(
                {
                    "challenge": ch["id"],
                    "name": name,
                    "tiles": tiles,
                    "score": res["score"],
                    "passed": res["passed"],
                    "covered": res["report"]["covered"],
                    "overlapArea": res["report"]["overlapArea"],
                    "holes": res["report"]["holes"],
                    "components": res["report"]["components"],
                    "symmetry": res["report"]["symmetry"],
                }
            )
        assert z.validate(ch["id"], ch["solution"])["score"] == 100.0, ch["id"]
        assert full
    return {"engine": definition["version"], "cases": cases}


if __name__ == "__main__":
    data = build()
    gold = golden(data)
    (OUT / "golden").mkdir(parents=True, exist_ok=True)
    (OUT / "golden" / "zellige.json").write_text(json.dumps(gold, indent=1), encoding="utf-8", newline="\n")
    # The browser gets the pieces and the tolerances only. Challenges come from the API,
    # which leaves their solutions out; they must never be shipped with the page.
    rules = {key: data[key] for key in ("version", "unit", "tolerances", "shapes", "glazes")}
    (ROOT / "apps" / "web" / "src" / "content" / "zellige.json").write_text(
        json.dumps(rules, ensure_ascii=False, indent=1), encoding="utf-8", newline="\n"
    )
    for case in gold["cases"]:
        print(
            f"{case['challenge']:14} {case['name']:12} score={case['score']:5} passed={case['passed']!s:5} covered={case['covered']:.3f} "
            f"overlap={case['overlapArea']:.3f} holes={case['holes']} rot={case['symmetry']['colour']['rotation']} mirrors={case['symmetry']['colour']['mirrors']}"
        )
