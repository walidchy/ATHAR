"""The exercises done with the hand in front of the camera, and made-up hands that do them well or badly.

None of these exercises comes from a practitioner. Each one asks for a gesture that repeats and measures it against
itself; what the hand of a master does is still to be recorded.
"""

from __future__ import annotations

import math
from collections.abc import Iterator

from patterns.words import L

LIMITATION = L(
    "The camera sees where the hand goes. It sees neither the weight of the tool, nor its sound, nor the matter. "
    "These exercises and their limits are ours: no practitioner has set them yet.",
    "La caméra voit où va la main. Elle ne voit ni le poids de l'outil, ni son bruit, ni la matière. "
    "Ces exercices et leurs limites sont les nôtres : aucun praticien ne les a encore fixés.",
    "ترى الكاميرا أين تذهب اليد، ولا ترى ثقل الأداة ولا صوتها ولا المادة. "
    "هذه التمارين وحدودها من وضعنا، ولم يحددها أي حِرفيّ بعد.",
)

EXERCISES = [
    {
        "id": "even-blow",
        "studio": "zellige",
        "level": "beginner",
        "minutes": 2,
        "title": L("The even blow", "Le coup régulier", "الضربة المنتظمة"),
        "story": L(
            "Let your empty hand fall twelve times, as if it held the hammer. The same height, the same beat.",
            "Laissez tomber votre main vide douze fois, comme si elle tenait le marteau. Même hauteur, même cadence.",
            "أسقط يدك الفارغة اثنتي عشرة مرة كأنها تمسك المطرقة: الارتفاع نفسه والإيقاع نفسه.",
        ),
        "learn": L(
            "Your hand can repeat a movement without being watched. What the hammer weighs, and where its edge lands, "
            "is learned beside a cutter.",
            "Votre main sait répéter un mouvement sans qu'on la regarde. Le poids du marteau et l'endroit où tombe son "
            "tranchant s'apprennent auprès d'un tailleur.",
            "يدك قادرة على تكرار حركة دون أن تراقبها. أما ثقل المطرقة وموضع سقوط حدها فيُتعلمان بجانب قاطع زليج.",
        ),
        "hints": [
            L(
                "Count out loud, one number for each blow.",
                "Comptez à voix haute, un nombre par coup.",
                "عُدّ بصوت مسموع، رقماً لكل ضربة.",
            ),
            L(
                "Smaller blows are easier to repeat than big ones.",
                "De petits coups se répètent plus facilement que de grands.",
                "الضربات الصغيرة أسهل تكراراً من الكبيرة.",
            ),
        ],
        "gesture": {"way": "down", "counts": "blow", "count": 12},
        "rubric": {"count": 20, "beat": 40, "reach": 25, "place": 15},
        "mustPass": ["count", "beat"],
        "passScore": 75,
    },
    {
        "id": "keep-the-beat",
        "studio": "zellige",
        "level": "intermediate",
        "minutes": 2,
        "title": L("Keep the beat", "Garder la cadence", "الحفاظ على الإيقاع"),
        "story": L(
            "Four beats are shown to you, then nothing more. Go on for sixteen blows at the same pace.",
            "Quatre temps vous sont montrés, puis plus rien. Continuez pendant seize coups, à la même cadence.",
            "تُعرض عليك أربع دقات ثم لا شيء. واصل ست عشرة ضربة بالسرعة نفسها.",
        ),
        "learn": L(
            "You can hold a pace that was given to you. The pace a cutter works at is still to be asked of a cutter.",
            "Vous savez tenir une cadence donnée. Celle d'un tailleur au travail reste à lui demander.",
            "تستطيع الحفاظ على إيقاع أُعطي لك. أما إيقاع القاطع في عمله فعلينا أن نسأله عنه.",
        ),
        "hints": [
            L(
                "Move with the four beats already: your hand will remember them better than your ear.",
                "Bougez déjà avec les quatre temps : votre main les retiendra mieux que votre oreille.",
                "تحرّك مع الدقات الأربع منذ البداية: ستتذكرها يدك أفضل من أذنك.",
            )
        ],
        "gesture": {"way": "down", "counts": "blow", "count": 16, "tempo": 640},
        "rubric": {"count": 15, "tempo": 40, "beat": 30, "reach": 15},
        "mustPass": ["count", "tempo"],
        "passScore": 75,
    },
    {
        "id": "edge-to-edge",
        "studio": "loom",
        "level": "beginner",
        "minutes": 2,
        "title": L("From edge to edge", "D'un bord à l'autre", "من طرف إلى طرف"),
        "story": L(
            "Carry an imaginary shuttle from one side to the other, sixteen times. The way back like the way there, "
            "on one level.",
            "Lancez une navette imaginaire, seize fois. Le retour comme l'aller, à la même hauteur.",
            "مرّر مكوكاً متخيلاً من جانب إلى آخر ست عشرة مرة. الإياب كالذهاب، وعلى مستوى واحد.",
        ),
        "learn": L(
            "Both directions of your pass are alike. The pull of the thread, which decides the edge of a cloth, "
            "only exists on a loom.",
            "Vos deux sens se ressemblent. La tension du fil, qui décide de la lisière, n'existe que sur un métier.",
            "اتجاها تمريرتك متشابهان. أما شد الخيط الذي يقرر حافة القماش فلا يوجد إلا على النول.",
        ),
        "hints": [
            L(
                "Watch the slower side: most hands have one.",
                "Surveillez le côté le plus lent : la plupart des mains en ont un.",
                "راقب الجانب الأبطأ: لمعظم الأيدي جانب أبطأ.",
            )
        ],
        "gesture": {"way": "across", "counts": "pass", "count": 16},
        "rubric": {"count": 20, "ways": 30, "level": 20, "beat": 15, "reach": 15},
        "mustPass": ["count", "ways"],
        "passScore": 75,
    },
    {
        "id": "even-turns",
        "studio": "loom",
        "level": "intermediate",
        "minutes": 2,
        "title": L("Turning evenly", "Tourner rond", "دوران منتظم"),
        "story": L(
            "Turn your hand in ten circles, as if you turned the wheel that winds a bobbin. One size, one pace.",
            "Faites dix tours avec la main, comme si vous tourniez la roue qui remplit une canette. "
            "Une seule taille, une seule allure.",
            "أدر يدك عشر دورات كأنك تدير العجلة التي تلف الخيط على البكرة. حجم واحد وسرعة واحدة.",
        ),
        "learn": L(
            "Your circles are round and alike. How tight the thread is wound is felt between the fingers: "
            "no camera sees it.",
            "Vos cercles sont ronds et pareils. Le serrage du fil se sent entre les doigts : aucune caméra ne le voit.",
            "دوائرك مستديرة ومتشابهة. أما شدة لف الخيط فتُحس بين الأصابع ولا تراها أي كاميرا.",
        ),
        "hints": [
            L(
                "Face the camera: seen from the side, a circle is a line.",
                "Mettez-vous face à la caméra : vu de côté, un cercle est une ligne.",
                "واجه الكاميرا: الدائرة إذا رُئيت من الجانب صارت خطاً.",
            )
        ],
        "gesture": {"way": "round", "counts": "turn", "count": 10},
        "rubric": {"count": 20, "round": 30, "beat": 30, "reach": 20},
        "mustPass": ["count", "round"],
        "passScore": 75,
    },
    {
        "id": "one-line",
        "studio": "woodworking",
        "level": "beginner",
        "minutes": 2,
        "title": L("One line", "Un seul trait", "خط واحد"),
        "story": L(
            "Twenty short strokes on one line, there and back, as if you followed the mark of a saw cut.",
            "Vingt passages courts sur une même ligne, aller et retour, comme si vous suiviez un trait de scie.",
            "عشرون حركة قصيرة على خط واحد، ذهاباً وإياباً، كأنك تتبع علامة النشر.",
        ),
        "learn": L(
            "You come back to the same line every time. A real saw must also stay upright, and that is checked with "
            "a square.",
            "Vous revenez chaque fois sur la même ligne. Une vraie scie doit aussi rester d'aplomb, "
            "et cela se vérifie à l'équerre.",
            "تعود كل مرة إلى الخط نفسه. أما المنشار الحقيقي فيجب أن يبقى قائماً أيضاً، ويُتحقق من ذلك بالزاوية القائمة.",
        ),
        "hints": [
            L(
                "Choose something straight behind the screen, a shelf or a window, and follow it.",
                "Choisissez derrière l'écran quelque chose de droit, une étagère ou une fenêtre, et suivez-le.",
                "اختر خلف الشاشة شيئاً مستقيماً، رفاً أو نافذة، واتبعه.",
            )
        ],
        "gesture": {"way": "own", "counts": "pass", "count": 20},
        "rubric": {"count": 20, "place": 35, "straight": 25, "beat": 20},
        "mustPass": ["count", "place"],
        "passScore": 75,
    },
    {
        "id": "long-stroke",
        "studio": "woodworking",
        "level": "intermediate",
        "minutes": 2,
        "title": L("The long stroke", "Le long coup de rabot", "الدفعة الطويلة"),
        "story": L(
            "Push an imaginary plane ten times along one long straight line, and bring it back each time.",
            "Poussez dix fois un rabot imaginaire en une longue ligne droite, et ramenez-le à chaque fois.",
            "ادفع مسحاجاً متخيلاً عشر مرات في خط طويل مستقيم، وأعده في كل مرة.",
        ),
        "learn": L(
            "Your arm follows a straight line over its whole length. How deep the plane bites is felt in the wood.",
            "Votre bras suit une ligne droite sur toute sa longueur. Ce que mord le rabot se sent dans le bois.",
            "ذراعك تتبع خطاً مستقيماً على طوله كله. أما عمق ما يقتطعه المسحاج فيُحس في الخشب.",
        ),
        "hints": [
            L(
                "A hand that turns around the elbow draws an arc. Let the shoulder move too.",
                "Une main qui tourne autour du coude trace un arc. Laissez bouger l'épaule aussi.",
                "اليد التي تدور حول المرفق ترسم قوساً. دع الكتف تتحرك أيضاً.",
            )
        ],
        "gesture": {"way": "own", "counts": "blow", "count": 10, "least": 3.5},
        "rubric": {"count": 20, "long": 20, "straight": 35, "reach": 25},
        "mustPass": ["count", "straight"],
        "passScore": 75,
    },
]


# ------------------------------------------------------------------------------------------------ made-up hands

#: How long a palm looks in a picture whose height is 1, and how many pictures a slow camera gives in a second.
PALM = 0.16
RATE = 15

Point = list[float]
Stop = tuple[float, float, float]


def _picture(k: int, x: float, y: float) -> Point:
    """What the camera would have given: the hand trembles a little, and its palm is never measured twice the same."""
    shake = 0.003 * math.sin(k * 2.39), 0.003 * math.sin(k * 1.73 + 1)
    return [
        round(k * 1000 / RATE),
        round(0.8 + x * PALM + shake[0], 3),
        round(0.5 + y * PALM + shake[1], 3),
        round(PALM * (1 + 0.03 * math.sin(k * 0.9)), 3),
    ]


def along(stops: list[Stop], bow: float = 0.0) -> list[Point]:
    """A hand that goes from stop to stop, each a moment and a place in palms, and bends its way by `bow`."""
    out, at = [], 0
    for k in range(math.floor(stops[-1][0] * RATE / 1000)):
        t = k * 1000 / RATE
        while stops[at + 1][0] < t:
            at += 1
        (ta, xa, ya), (tb, xb, yb) = stops[at], stops[at + 1]
        part = (1 - math.cos(math.pi * (t - ta) / (tb - ta))) / 2
        dx, dy = xb - xa, yb - ya
        out.append(
            _picture(
                k,
                xa + dx * part + 4 * bow * dy * part * (1 - part),
                ya + dy * part - 4 * bow * abs(dx) * part * (1 - part),
            )
        )
    return out


def blows(
    count: int, beat: float = 640, height: float = 1.6, slower: float = 0.0, lower: float = 0.0, limp: float = 0.0
):
    """Up, down, and a moment on the stone. `slower` and `lower` are what the last blow has lost, `limp` every other."""
    t, stops = 700.0, [(0.0, 0.0, 0.0), (700.0, 0.0, 0.0)]
    for i in range(count):
        long = beat * (1 + slower * i / count) * (1 + (limp if i % 2 else -limp))
        top = -height * (1 - lower * i / count)
        stops += [(t + 0.5 * long, 0.0, top), (t + 0.86 * long, 0.0, 0.0), (t + long, 0.0, 0.0)]
        t += long
    return along([*stops, (t + 500, 0.0, 0.0)])


def passes(
    count: int,
    there: float = 620,
    back: float = 620,
    reach: float = 3.0,
    rise: float = 0.0,
    bow: float = 0.0,
    stray: float = 0.0,
):
    """From one side to the other. `rise` lifts the far side, `stray` moves the line a little at every pass."""
    t, side, stops = 600.0, -reach / 2, [(0.0, -reach / 2, 0.0), (600.0, -reach / 2, 0.0)]
    for i in range(count):
        side = -side
        t += there if i % 2 == 0 else back
        y = (-rise if side > 0 else 0.0) + stray * (i % 3 - 1)
        stops += [(t, side, y), (t + 90, side, y)]
        t += 90
    return along([*stops, (t + 500, side, stops[-1][2])], bow)


def turns(count: int, lap: float = 900, radius: float = 1.1, flat: float = 1.0, way: int = 1):
    """Round and round; `flat` squeezes the circle."""
    out = []
    for k in range(math.floor((900 + (count + 0.1) * lap) * RATE / 1000)):
        angle = way * 2 * math.pi * max(0.0, k * 1000 / RATE - 600) / lap
        out.append(_picture(k, radius * math.cos(angle), flat * radius * math.sin(angle)))
    return out


def out_of_sight(trace: list[Point], start: float, end: float) -> list[Point]:
    return [p for p in trace if not start < p[0] < end]


def cases() -> Iterator[tuple[str, str, list[Point]]]:
    """For each exercise a hand that does it well, and hands that fail in one way each."""
    yield "even-blow", "good", blows(12)
    yield "even-blow", "slows-down", blows(12, slower=0.9)
    yield "even-blow", "gets-smaller", blows(12, lower=0.8)
    yield "even-blow", "limps", blows(12, limp=0.25)
    yield "even-blow", "seven-blows", blows(7)
    yield "even-blow", "hand-lost", out_of_sight(blows(12), 4000, 5600)
    yield "even-blow", "still", along([(0.0, 0.0, 0.0), (6000.0, 0.0, 0.0)])
    yield "even-blow", "nothing", []
    yield "keep-the-beat", "good", blows(16)
    yield "keep-the-beat", "too-fast", blows(16, beat=500)
    yield "edge-to-edge", "good", passes(16)
    yield "edge-to-edge", "slow-way-back", passes(16, there=480, back=980)
    yield "edge-to-edge", "climbs", passes(16, rise=1.2)
    yield "even-turns", "good", turns(10)
    yield "even-turns", "other-way-round", turns(10, way=-1)
    yield "even-turns", "flat", turns(10, flat=0.4)
    yield "one-line", "good", passes(20, 420, 420, 2.0)
    yield "one-line", "wanders", passes(20, 420, 420, 2.0, stray=0.7)
    yield "long-stroke", "good", passes(20, 900, 600, 4.6)
    yield "long-stroke", "an-arc", passes(20, 900, 600, 4.6, bow=0.16)
    yield "long-stroke", "too-short", passes(20, 900, 600, 2.0)
