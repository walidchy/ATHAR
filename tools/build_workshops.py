"""Builds loom.json and woodworking.json with their golden vectors.

    .venv/Scripts/python tools/build_workshops.py

Reference solutions are run through the scoring engines; anything below 100
stops the build.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "apps" / "api"))
OUT = ROOT / "content" / "simulations"


def L(en: str, fr: str, ar: str) -> dict[str, str]:
    return {"en": en, "fr": fr, "ar": ar}


YARNS = {
    "ivory": {"hex": "#EDE4D0", "names": L("Undyed wool", "Laine écrue", "صوف طبيعي")},
    "madder": {"hex": "#A33A28", "names": L("Madder red", "Rouge garance", "أحمر الفوة")},
    "indigo": {"hex": "#27457A", "names": L("Indigo", "Indigo", "نيلي")},
    "saffron": {"hex": "#D6992F", "names": L("Saffron", "Safran", "زعفراني")},
    "walnut": {"hex": "#3A2A22", "names": L("Walnut brown", "Brou de noix", "بني الجوز")},
    "mint": {"hex": "#3F7F66", "names": L("Mint green", "Vert menthe", "أخضر نعناعي")},
}

STRAIGHT = [0, 1, 2, 3] * 5
POINT = [0, 1, 2, 3, 2, 1] * 3 + [0]
PLAIN = [0b0101, 0b1010]
TWILL = [0b0011, 0b0110, 0b1100, 0b1001]


def picks(order: list[int], yarns: list[str] | str = "madder") -> list[dict]:
    return [{"t": t, "y": yarns if isinstance(yarns, str) else yarns[i]} for i, t in enumerate(order)]


def loom() -> dict:
    twill = picks([0, 1, 2, 3] * 3, "indigo")
    broken = [dict(p) for p in twill]
    broken[5]["t"] = 0  # the third row of the second repeat goes backwards
    broken[8]["t"] = 3  # this one repeats the row before it
    diamond = picks([0, 1, 2, 3, 2, 1] * 2 + [0], "walnut")
    band = ["madder"] * 4 + ["ivory"] * 2 + ["indigo"] * 2
    bands = [*band, "saffron", *band[::-1]]
    return {
        "version": "1.0.0",
        "shafts": 4,
        "yarns": YARNS,
        "challenges": [
            {
                "id": "plain-weave",
                "level": "beginner",
                "minutes": 3,
                "title": L("One over, one under", "Un dessus, un dessous", "واحد فوق وواحد تحت"),
                "story": L(
                    "Two treadles, two sheds. Alternate them for eight picks and you have made cloth.",
                    "Deux pédales, deux foules. Alternez-les pendant huit passages : vous avez fait une étoffe.",
                    "دواستان وفتحتان. بدّل بينهما ثماني مرات فتكون قد صنعت قماشاً.",
                ),
                "learn": L(
                    "Every thread is held at every crossing. No weave binds more tightly.",
                    "Chaque fil est tenu à chaque croisement. Aucune armure ne lie davantage.",
                    "كل خيط ممسوك عند كل تقاطع. لا نسج أشد ترابطاً منه.",
                ),
                "hints": [
                    L(
                        "Never press the same treadle twice in a row.",
                        "N'appuyez jamais deux fois de suite sur la même pédale.",
                        "لا تضغط الدواسة نفسها مرتين متتاليتين.",
                    )
                ],
                "threading": STRAIGHT,
                "tieup": PLAIN,
                "goal": {"target": picks([0, 1] * 4, "madder"), "maxFloat": 1},
                "rubric": {"pattern": 60, "yarn": 10, "floats": 20, "sheds": 10},
                "mustPass": ["pattern"],
                "passScore": 80,
                "solution": {"picks": picks([0, 1] * 4, "madder")},
            },
            {
                "id": "twill",
                "level": "beginner",
                "minutes": 4,
                "title": L("Make the cloth walk", "Faire marcher l'étoffe", "اجعل القماش يمشي"),
                "story": L(
                    "Four treadles, each lifting two neighbouring shafts. Press them in order and a diagonal appears.",
                    "Quatre pédales, chacune lève deux lames voisines. Dans l'ordre, une diagonale apparaît.",
                    "أربع دواسات ترفع كل منها إطارين متجاورين. اضغطها بالترتيب فيظهر خط مائل.",
                ),
                "learn": L(
                    "Shifting the shed by one thread on every pick draws the diagonal of a twill.",
                    "Décaler la foule d'un fil à chaque passage dessine la diagonale du sergé.",
                    "إزاحة الفتحة بخيط واحد في كل تمريرة ترسم قطر المبرد.",
                ),
                "hints": [
                    L(
                        "1, 2, 3, 4 and again 1, 2, 3, 4.",
                        "1, 2, 3, 4 puis encore 1, 2, 3, 4.",
                        "1، 2، 3، 4 ثم 1، 2، 3، 4 من جديد.",
                    )
                ],
                "threading": STRAIGHT,
                "tieup": TWILL,
                "goal": {"target": twill, "maxFloat": 2},
                "rubric": {"pattern": 60, "yarn": 10, "floats": 20, "sheds": 10},
                "mustPass": ["pattern"],
                "passScore": 80,
                "solution": {"picks": twill},
            },
            {
                "id": "broken-twill",
                "level": "intermediate",
                "minutes": 4,
                "title": L(
                    "Find the two wrong picks", "Trouver les deux passages faux", "اعثر على التمريرتين الخاطئتين"
                ),
                "story": L(
                    "Someone lost count while weaving. Unpick as little as possible and mend the diagonal.",
                    "Quelqu'un a perdu le compte. Défaites le moins possible et réparez la diagonale.",
                    "فقد أحدهم العدّ أثناء النسج. فك أقل ما يمكن وأصلح الخط المائل.",
                ),
                "learn": L(
                    "A counting mistake shows up as a thread that floats too long: the cloth itself tells you where to look.",
                    "Une erreur de compte se voit à un fil qui flotte trop longtemps : l'étoffe montre où regarder.",
                    "خطأ العد يظهر في خيط يطفو أطول من اللازم: القماش نفسه يدلك أين تنظر.",
                ),
                "hints": [
                    L(
                        "Follow the diagonal with your finger. It stumbles twice.",
                        "Suivez la diagonale du doigt. Elle trébuche deux fois.",
                        "تتبع القطر بإصبعك. يتعثر مرتين.",
                    ),
                    L("Look at rows 6 and 9.", "Regardez les rangs 6 et 9.", "انظر إلى الصفين 6 و9."),
                ],
                "threading": STRAIGHT,
                "tieup": TWILL,
                "start": {"picks": broken},
                "goal": {"target": twill, "maxFloat": 2},
                "rubric": {"pattern": 65, "yarn": 5, "floats": 20, "sheds": 10},
                "mustPass": ["pattern", "floats"],
                "passScore": 85,
                "solution": {"picks": twill},
            },
            {
                "id": "lozenge",
                "level": "intermediate",
                "minutes": 6,
                "title": L("The lozenge", "Le losange", "المعين"),
                "story": L(
                    "The warp is threaded there and back. Now walk the treadles there and back too.",
                    "La chaîne est enfilée aller et retour. Faites aussi l'aller et retour avec les pédales.",
                    "السدى ممرر ذهاباً وإياباً. اجعل الدواسات تذهب وتعود أيضاً.",
                ),
                "learn": L(
                    "Reversing the order of the treadles reverses the diagonal. Two reversals close a lozenge.",
                    "Inverser l'ordre des pédales inverse la diagonale. Deux inversions ferment un losange.",
                    "عكس ترتيب الدواسات يعكس القطر. وعكسان يغلقان معيناً.",
                ),
                "hints": [
                    L(
                        "1, 2, 3, 4, 3, 2, then start again.",
                        "1, 2, 3, 4, 3, 2, puis recommencez.",
                        "1، 2، 3، 4، 3، 2 ثم أعد.",
                    )
                ],
                "threading": POINT,
                "tieup": TWILL,
                "goal": {"target": diamond, "maxFloat": 3},
                "rubric": {"pattern": 65, "yarn": 5, "floats": 20, "sheds": 10},
                "mustPass": ["pattern"],
                "passScore": 80,
                "solution": {"picks": diamond},
            },
            {
                "id": "mirrored-bands",
                "level": "advanced",
                "minutes": 7,
                "title": L("Bands that answer each other", "Des bandes qui se répondent", "أشرطة يجيب بعضها بعضاً"),
                "story": L(
                    "Compose at least 17 picks in three colours so that the cloth reads the same from both ends.",
                    "Composez au moins 17 passages en trois couleurs pour que l'étoffe se lise pareil des deux bouts.",
                    "ألّف 17 تمريرة على الأقل بثلاثة ألوان بحيث يُقرأ القماش بالشكل نفسه من الطرفين.",
                ),
                "learn": L(
                    "In plain weave a mirror needs an odd number of picks: the middle one is shared.",
                    "En toile, un miroir demande un nombre impair de passages : celui du milieu est partagé.",
                    "في النسج البسيط يحتاج الانعكاس إلى عدد فردي من التمريرات: الوسطى مشتركة.",
                ),
                "hints": [
                    L(
                        "Weave the first half, one middle pick, then read your colours backwards.",
                        "Tissez la première moitié, un passage central, puis relisez vos couleurs à l'envers.",
                        "انسج النصف الأول ثم تمريرة وسطى ثم اقرأ ألوانك بالعكس.",
                    )
                ],
                "threading": STRAIGHT,
                "tieup": PLAIN,
                "goal": {"mirror": True, "minPicks": 17, "minYarns": 3, "maxFloat": 1},
                "rubric": {"mirror": 45, "length": 15, "yarns": 15, "floats": 15, "sheds": 10},
                "mustPass": ["mirror", "yarns"],
                "passScore": 85,
                "solution": {"picks": [{"t": i % 2, "y": y} for i, y in enumerate(bands)]},
            },
            {
                "id": "free",
                "level": "creative",
                "minutes": 0,
                "editable": True,
                "title": L("Open loom", "Métier libre", "نول حر"),
                "story": L(
                    "Thread it, tie it, weave it. The loom only checks that your cloth would hold together.",
                    "Enfilez, attachez, tissez. Le métier vérifie seulement que l'étoffe tiendrait.",
                    "مرّر واربط وانسج. لا يتحقق النول إلا من أن القماش سيتماسك.",
                ),
                "learn": L(
                    "Threading, tie-up and treadling are three small choices. Together they hold every pattern four shafts can make.",
                    "Enfilage, attachage, pédalage : trois petits choix qui contiennent tous les motifs possibles sur quatre lames.",
                    "التمرير والربط وترتيب الدواسات: ثلاثة اختيارات صغيرة تحوي كل ما تنتجه أربعة إطارات.",
                ),
                "hints": [],
                "threading": STRAIGHT,
                "tieup": TWILL,
                "goal": {"minPicks": 12, "maxFloat": 4, "bound": True},
                "rubric": {"length": 25, "floats": 35, "bound": 25, "sheds": 15},
                "mustPass": ["bound"],
                "passScore": 80,
                "solution": {"picks": picks([0, 1, 2, 3, 2, 1] * 2, "mint")},
            },
        ],
    }


def woodworking() -> dict:
    slots = [
        {"id": "leg-fl", "part": "leg", "turn": 0, "at": [-130, 210, 130]},
        {"id": "leg-fr", "part": "leg", "turn": 1, "at": [130, 210, 130]},
        {"id": "leg-br", "part": "leg", "turn": 2, "at": [130, 210, -130]},
        {"id": "leg-bl", "part": "leg", "turn": 3, "at": [-130, 210, -130]},
        {"id": "rail-f", "part": "rail", "axis": "x", "at": [0, 382, 130]},
        {"id": "rail-b", "part": "rail", "axis": "x", "at": [0, 382, -130]},
        {"id": "rail-l", "part": "rail", "axis": "z", "at": [-130, 382, 0]},
        {"id": "rail-r", "part": "rail", "axis": "z", "at": [130, 382, 0]},
        {"id": "str-f", "part": "stretcher", "axis": "x", "at": [0, 140, 130]},
        {"id": "str-b", "part": "stretcher", "axis": "x", "at": [0, 140, -130]},
        {"id": "seat", "part": "seat", "at": [0, 434, 0]},
    ]
    joints = []
    for rail, a, b, axis in (
        ("rail-f", "leg-fl", "leg-fr", "x"),
        ("rail-b", "leg-bl", "leg-br", "x"),
        ("str-f", "leg-fl", "leg-fr", "x"),
        ("str-b", "leg-bl", "leg-br", "x"),
        ("rail-l", "leg-fl", "leg-bl", "z"),
        ("rail-r", "leg-fr", "leg-br", "z"),
    ):
        joints += [{"a": rail, "b": a, "axis": axis}, {"a": rail, "b": b, "axis": axis}]
    joints += [{"a": "seat", "b": leg, "axis": "y"} for leg in ("leg-fl", "leg-fr", "leg-bl", "leg-br")]
    good = [
        {"op": "place", "part": "leg", "slot": "leg-fl", "turn": 0, "bench": "A"},
        {"op": "place", "part": "rail", "slot": "rail-f", "bench": "A"},
        {"op": "place", "part": "stretcher", "slot": "str-f", "bench": "A"},
        {"op": "place", "part": "leg", "slot": "leg-fr", "turn": 1, "bench": "A"},
        {"op": "place", "part": "leg", "slot": "leg-bl", "turn": 3, "bench": "B"},
        {"op": "place", "part": "rail", "slot": "rail-b", "bench": "B"},
        {"op": "place", "part": "stretcher", "slot": "str-b", "bench": "B"},
        {"op": "place", "part": "leg", "slot": "leg-br", "turn": 2, "bench": "B"},
        {"op": "place", "part": "rail", "slot": "rail-l", "bench": "A"},
        {"op": "place", "part": "rail", "slot": "rail-r", "bench": "A"},
        {"op": "close"},
        {"op": "place", "part": "seat", "slot": "seat", "bench": "A"},
    ]
    return {
        "version": "1.0.0",
        "unit": "mm",
        "stool": {
            "parts": {
                "leg": {"size": [36, 420, 36], "count": 4, "names": L("Leg", "Pied", "رِجل")},
                "rail": {"size": [224, 60, 20], "tenon": 24, "count": 4, "names": L("Rail", "Traverse", "عارضة")},
                "stretcher": {
                    "size": [224, 28, 20],
                    "tenon": 24,
                    "count": 2,
                    "names": L("Stretcher", "Entretoise", "دعامة"),
                },
                "seat": {"size": [330, 28, 330], "count": 1, "names": L("Seat", "Assise", "مقعد")},
            },
            "slots": slots,
            "joints": joints,
            "seatNeeds": 4,
        },
        "challenges": [
            {
                "id": "mark-tenon",
                "level": "beginner",
                "minutes": 2,
                "title": L("One third", "Un tiers", "الثلث"),
                "story": L(
                    "The rail is 24 mm thick. Set both pins of the marking gauge so the tenon takes the middle third.",
                    "La traverse fait 24 mm d'épaisseur. Réglez les deux pointes du trusquin pour que le tenon prenne le tiers central.",
                    "سُمك العارضة 24 مم. اضبط رأسي المخطط ليأخذ اللسان الثلث الأوسط.",
                ),
                "learn": L(
                    "One third for the tenon leaves one third of wood on each side of the mortise. Neither part is the weak one.",
                    "Un tiers pour le tenon laisse un tiers de bois de chaque côté de la mortaise. Aucune des deux pièces n'est le point faible.",
                    "ثلث للسان يترك ثلثاً من الخشب على كل جانب من النقر. فلا تكون أي قطعة هي الأضعف.",
                ),
                "hints": [L("24 divided by 3.", "24 divisé par 3.", "24 مقسومة على 3.")],
                "goal": {"thickness": 24, "tolerance": 0.5},
                "rubric": {"thickness": 55, "centred": 45},
                "mustPass": [],
                "passScore": 85,
                "solution": {"near": 8, "far": 16},
            },
            {
                "id": "square-frame",
                "level": "beginner",
                "minutes": 3,
                "title": L("Two diagonals", "Deux diagonales", "القطران"),
                "story": L(
                    "This frame was clamped in a hurry and it leans. Push the corner until both diagonals agree, then read their length.",
                    "Ce cadre a été serré trop vite et il penche. Poussez l'angle jusqu'à ce que les deux diagonales s'accordent, puis lisez leur longueur.",
                    "شُدَّ هذا الإطار على عجل فمال. ادفع الزاوية حتى يتساوى القطران ثم اقرأ طولهما.",
                ),
                "learn": L(
                    "A frame can have four right lengths and still lean. Equal diagonals prove it is square, without any set square.",
                    "Un cadre peut avoir ses quatre longueurs justes et pencher quand même. Des diagonales égales prouvent l'équerrage, sans équerre.",
                    "قد تكون أطوال الإطار الأربعة صحيحة وهو مائل. تساوي القطرين يثبت الاستقامة دون كوس.",
                ),
                "hints": [
                    L(
                        "300 and 400 make a famous right triangle.",
                        "300 et 400 forment un triangle rectangle célèbre.",
                        "300 و400 يصنعان مثلثاً قائماً مشهوراً.",
                    )
                ],
                "goal": {"width": 300, "height": 400, "startLean": 28, "tolerance": 1.0, "readTolerance": 2.0},
                "rubric": {"diagonals": 65, "reading": 35},
                "mustPass": ["diagonals"],
                "passScore": 85,
                "solution": {"lean": 0, "diagonal": 500},
            },
            {
                "id": "panel-movement",
                "level": "intermediate",
                "minutes": 4,
                "title": L("Leave room for the season", "Laisser la place à la saison", "اترك مكاناً للموسم"),
                "story": L(
                    "An oak panel 300 mm wide will take on 6 points of moisture before summer ends. Choose the board that moves least and the gap it needs in its groove.",
                    "Un panneau de chêne de 300 mm prendra 6 points d'humidité avant la fin de l'été. Choisissez la planche qui bouge le moins et le jeu à prévoir dans la rainure.",
                    "لوح بلوط عرضه 300 مم سيكتسب 6 نقاط من الرطوبة قبل نهاية الصيف. اختر اللوح الأقل حركة والفراغ اللازم في مجراه.",
                ),
                "learn": L(
                    "Wood moves about twice as much along the rings as across them. A panel that cannot move will split.",
                    "Le bois bouge environ deux fois plus le long des cernes qu'en travers. Un panneau bloqué finit par fendre.",
                    "يتحرك الخشب على امتداد الحلقات نحو ضعف حركته عبرها. واللوح المحبوس يتشقق.",
                ),
                "hints": [
                    L(
                        "Movement = width × rate × change in moisture.",
                        "Mouvement = largeur × taux × variation d'humidité.",
                        "الحركة = العرض × المعدل × تغير الرطوبة.",
                    ),
                    L(
                        "Quarter-sawn boards show rings standing upright on their end.",
                        "Une planche sur quartier montre des cernes debout en bout.",
                        "اللوح الربعي تظهر حلقاته قائمة عند طرفه.",
                    ),
                ],
                "goal": {
                    "width": 300,
                    "points": 6,
                    "rates": {"tangential": 0.35, "radial": 0.187},
                    "bestCut": "radial",
                    "tolerance": 0.8,
                    "species": "white oak",
                },
                "rubric": {"cut": 40, "gap": 60},
                "mustPass": ["gap"],
                "passScore": 85,
                "solution": {"cut": "radial", "gap": 3.4},
            },
            {
                "id": "stool",
                "level": "advanced",
                "minutes": 10,
                "title": L(
                    "Eleven parts, one closing move",
                    "Onze pièces, un seul geste de fermeture",
                    "إحدى عشرة قطعة وحركة إغلاق واحدة",
                ),
                "story": L(
                    "Build the stool dry. The order matters: a tenon needs room to enter, and one push can only close joints that point the same way.",
                    "Montez le tabouret à blanc. L'ordre compte : un tenon a besoin de place pour entrer, et une poussée ne ferme que des joints parallèles.",
                    "ركّب الكرسي دون غراء. الترتيب مهم: يحتاج اللسان إلى مجال ليدخل، والدفعة الواحدة لا تغلق إلا الوصلات المتوازية.",
                ),
                "learn": L(
                    "Two ladders first, then the sides, then one push. Every frame, door and table follows the same reasoning.",
                    "Deux échelles d'abord, puis les côtés, puis une seule poussée. Cadres, portes et tables suivent le même raisonnement.",
                    "سلّمان أولاً ثم الجانبان ثم دفعة واحدة. كل إطار وباب وطاولة يتبع المنطق نفسه.",
                ),
                "hints": [
                    L(
                        "Build the back pair of legs on the side bench.",
                        "Montez la paire de pieds arrière sur l'établi d'à côté.",
                        "ركّب زوج الأرجل الخلفي على الطاولة الجانبية.",
                    ),
                    L(
                        "Put both side rails into the front frame before you close.",
                        "Mettez les deux traverses latérales dans le cadre avant avant de fermer.",
                        "ضع العارضتين الجانبيتين في الإطار الأمامي قبل الإغلاق.",
                    ),
                ],
                "goal": {},
                "rubric": {"joints": 50, "parts": 20, "clean": 30},
                "mustPass": ["joints", "parts"],
                "passScore": 80,
                "solution": {"ops": good},
            },
        ],
    }


def golden(module, variants) -> list[dict]:
    cases = []
    for ch in module.load_definition()["challenges"]:
        for name, state in [("solution", ch["solution"]), ("empty", {}), *variants(ch)]:
            res = module.validate(ch["id"], state)
            cases.append(
                {
                    "challenge": ch["id"],
                    "name": name,
                    "state": state,
                    "score": res["score"],
                    "passed": res["passed"],
                    "criteria": res["criteria"],
                    "report": res["report"],
                }
            )
            if name == "solution" and res["score"] != 100.0:
                raise SystemExit(f"{ch['id']}: the reference solution scores {res['score']}: {res['criteria']}")
    return cases


if __name__ == "__main__":
    for name, data in (("loom", loom()), ("woodworking", woodworking())):
        (OUT / f"{name}.json").write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    from app.services.simulations import loom as loom_engine
    from app.services.simulations import woodworking as wood_engine

    def loom_variants(ch):
        p = ch["solution"]["picks"]
        yield "one-short", {"picks": p[:-1]}
        yield "same-treadle", {"picks": [{"t": 0, "y": "ivory"}] * len(p)}
        if ch.get("start"):
            yield "start", ch["start"]

    def wood_variants(ch):
        if ch["id"] == "stool":
            ops = ch["solution"]["ops"]
            yield "no-side-rails", {"ops": [o for o in ops if o.get("slot") not in ("rail-l", "rail-r")]}
            yield "one-bench", {"ops": [{**o, "bench": "A"} if "bench" in o else o for o in ops if o["op"] != "close"]}
            yield "leg-turned", {"ops": [{**ops[0], "turn": 2}, *ops[1:]]}
        elif ch["id"] == "mark-tenon":
            yield "off-centre", {"near": 6, "far": 14}
            yield "too-thick", {"near": 6, "far": 18}
        elif ch["id"] == "square-frame":
            yield "leaning", {"lean": 6, "diagonal": 500}
        else:
            yield "flat-sawn", {"cut": "tangential", "gap": 6.3}
            yield "tight", {"cut": "radial", "gap": 0}

    for name, module, variants in (("loom", loom_engine, loom_variants), ("woodworking", wood_engine, wood_variants)):
        cases = golden(module, variants)
        (OUT / "golden" / f"{name}.json").write_text(json.dumps({"cases": cases}, indent=1), encoding="utf-8")
        for c in cases:
            print(f"{c['challenge']:15} {c['name']:14} score={c['score']:5} passed={c['passed']}")
