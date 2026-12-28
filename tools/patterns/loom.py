"""The pattern book of the loom: cloths for four shafts, written the way weavers write them.

A cloth is five short lines. Shafts and treadles are counted from 1, a yarn is a letter, and every line is repeated
until the cloth is wide or long enough:

    threading  the shaft that carries each warp thread, from left to right
    tieup      the shafts each treadle lifts
    treadles   the treadle pressed for each row, from the first row on
    warp       the colour of each warp thread
    weft       the yarn of each row
"""

from __future__ import annotations

from itertools import groupby
from typing import Any

from app.services.simulations import loom
from patterns.words import L, Text, arabic

YARNS = {"i": "ivory", "m": "madder", "n": "indigo", "s": "saffron", "w": "walnut", "g": "mint"}

STRAIGHT = "1234"
#: Two sheds, each thread held at every crossing.
PLAIN = "13 24"
#: Each treadle lifts two neighbours, one further than the treadle before it.
TWILL = "12 23 34 14"
#: Two pairs of shafts for the colour, after the two sheds of the ground.
GROUND_AND_PAIRS = "13 24 12 34"
#: The four pairs of neighbours, after the two sheds of the ground.
GROUND_AND_STEPS = "13 24 34 14 12 23"

FAMILIES = [
    {
        "id": "colour",
        "title": L("Two treadles", "Deux pédales", "دواستان"),
        "note": L(
            "Two sheds in turn, and nothing else. The drawing comes from the colours, in the warp and in the weft.",
            "Deux foules à tour de rôle, et rien d'autre. Le dessin vient des couleurs, en chaîne et en trame.",
            "فتحتان بالتناوب ولا شيء غيرهما. الرسم يأتي من الألوان، في السدى وفي اللحمة.",
        ),
    },
    {
        "id": "slope",
        "title": L("Slopes", "Diagonales", "خطوط مائلة"),
        "note": L(
            "Each row moves over by one thread, and the crossings line up in a slope. It can run on, turn back, or climb in steps.",
            "Chaque rang se décale d'un fil, et les croisements s'alignent en diagonale. Elle peut filer, revenir ou monter en marches.",
            "ينزاح كل صف بخيط واحد فتصطف التقاطعات في خط مائل. قد يمضي، أو يعود، أو يصعد درجات.",
        ),
    },
    {
        "id": "point",
        "title": L("There and back", "Aller et retour", "ذهاب وإياب"),
        "note": L(
            "The warp is threaded from shaft 1 to shaft 4 and back again. Two slopes meet, and where they close there is a lozenge.",
            "La chaîne est enfilée du cadre 1 au cadre 4, puis en sens inverse. Deux diagonales se rencontrent ; là où elles se ferment, il y a un losange.",
            "السدى ممرّر من الإطار 1 إلى الإطار 4 ثم بالعكس. يلتقي خطان مائلان، وحيث ينغلقان يظهر معين.",
        ),
    },
    {
        "id": "block",
        "title": L("Blocks", "Blocs", "كتل"),
        "note": L(
            "The shafts work in pairs. Where a pair stays down, the weft passes over several threads and shows its colour.",
            "Les cadres travaillent par deux. Là où une paire reste en bas, la trame passe sur plusieurs fils et montre sa couleur.",
            "تعمل الإطارات أزواجاً. وحيث يبقى زوج في الأسفل تمرّ اللحمة فوق عدة خيوط فيظهر لونها.",
        ),
    },
    {
        "id": "reading",
        "title": L("Reading a cloth", "Lire une étoffe", "قراءة قماش"),
        "note": L(
            "The loom is not set up for these. Their picture says how it was: change the threading or the tie-up, then weave. A cloth can be made again this way when nobody remembers how it was done.",
            "Le métier n'est pas monté pour celles-ci. Leur image dit comment il l'était : changez le rentrage ou l'attachage, puis tissez. C'est ainsi qu'on refait une étoffe quand plus personne ne sait comment elle a été tissée.",
            "النول غير مهيّأ لهذه الأقمشة. صورتها تقول كيف كان: غيّر التوزيع أو الربط ثم انسج. هكذا يُعاد نسج قماش لم يعد أحد يتذكر كيف صُنع.",
        ),
    },
]


def there_and_back(far: int) -> str:
    """1, 2, 3, 4 and on, `far` steps, then the same way back: the order of a lozenge of that size."""
    steps = [*range(far), *range(far, 0, -1)]
    return "".join(str(step % 4 + 1) for step in steps)


def pairs(*blocks: tuple[str, int]) -> str:
    """Threads hung in turn on the two shafts of a pair, an odd one and an even one, so that the ground stays plain."""
    threads = ""
    for shafts, count in blocks:
        for _ in range(count):
            threads += next(s for s in shafts if int(s) % 2 != len(threads) % 2)
    return threads


def on_ground(rows: str) -> str:
    """The treadles of the colour, with a row of ground after each one: 1 and 2 in turn."""
    return "".join(treadle + "12"[i % 2] for i, treadle in enumerate(rows))


CLOTHS: list[dict[str, Any]] = [
    # ------------------------------------------------------------------ colour
    {
        "id": "bands",
        "family": "colour",
        "level": "beginner",
        "title": L("Bands", "Bandes", "أشرطة"),
        "ask": L(
            "Count the rows of a band before you change yarn.",
            "Comptez les rangs d'une bande avant de changer de fil.",
            "عُدّ صفوف كل شريط قبل أن تغيّر الخيط.",
        ),
        "learn": L(
            "A row of plain weave covers one warp thread in two: each band mixes its yarn with the colour of the warp.",
            "Un rang de toile couvre un fil de chaîne sur deux : chaque bande mêle son fil à la couleur de la chaîne.",
            "صف النسج البسيط يغطي خيطاً من كل خيطين من السدى: فكل شريط يمزج خيطه بلون السدى.",
        ),
        "threads": 32,
        "rows": 32,
        "threading": STRAIGHT,
        "tieup": PLAIN,
        "treadles": "12",
        "warp": "i",
        "weft": "mmmmmiinnnniissssssiinnnniimmmmm",
    },
    {
        "id": "panes",
        "family": "colour",
        "level": "beginner",
        "title": L("Window panes", "Carreaux de fenêtre", "زجاج نافذة"),
        "ask": L(
            "The warp already has its dark threads. Give the weft the same spacing.",
            "La chaîne a déjà ses fils foncés. Donnez à la trame le même écart.",
            "خيوط السدى الداكنة في مكانها. أعطِ اللحمة المسافة نفسها.",
        ),
        "learn": L(
            "One dark thread in eight is enough to draw a grid.",
            "Un fil foncé sur huit suffit à dessiner un quadrillage.",
            "خيط داكن واحد من كل ثمانية يكفي لرسم شبكة.",
        ),
        "threads": 33,
        "rows": 33,
        "threading": STRAIGHT,
        "tieup": PLAIN,
        "treadles": "12",
        "warp": "niiiiiii",
        "weft": "niiiiiii",
    },
    {
        "id": "checks",
        "family": "colour",
        "level": "beginner",
        "title": L("Small checks", "Petits carreaux", "مربعات صغيرة"),
        "ask": L(
            "Weave the colours of the warp, in the same order.",
            "Tissez les couleurs de la chaîne, dans le même ordre.",
            "انسج ألوان السدى بالترتيب نفسه.",
        ),
        "learn": L(
            "Where both threads are red the square is full. Where they differ, the two colours share it.",
            "Là où les deux fils sont rouges, le carré est plein. Là où ils diffèrent, les deux couleurs se le partagent.",
            "حيث يكون الخيطان أحمرين يمتلئ المربع، وحيث يختلفان يتقاسمه اللونان.",
        ),
        "threads": 36,
        "rows": 36,
        "threading": STRAIGHT,
        "tieup": PLAIN,
        "treadles": "12",
        "warp": "mmmmiiii",
        "weft": "mmmmiiii",
    },
    {
        "id": "pinwheels",
        "family": "colour",
        "level": "beginner",
        "title": L("Pinwheels", "Moulinets", "مراوح صغيرة"),
        "ask": L(
            "Two dark, two light, along and across. Look on which treadle each colour begins.",
            "Deux foncés, deux clairs, en long et en large. Regardez sur quelle pédale commence chaque couleur.",
            "خيطان داكنان وخيطان فاتحان، طولاً وعرضاً. انظر على أي دواسة يبدأ كل لون.",
        ),
        "learn": L(
            "The cloth is plain weave from edge to edge. The figure is made by the colours alone.",
            "L'étoffe est une toile d'un bord à l'autre. Seules les couleurs font la figure.",
            "القماش نسج بسيط من حافة إلى حافة. الألوان وحدها تصنع الشكل.",
        ),
        "threads": 32,
        "rows": 32,
        "threading": STRAIGHT,
        "tieup": PLAIN,
        "treadles": "12",
        "warp": "wwii",
        "weft": "wwii",
    },
    {
        "id": "brackets",
        "family": "colour",
        "level": "intermediate",
        "title": L("Brackets", "Crochets", "أقواس"),
        "ask": L(
            "Two red, one undyed. With two treadles, a colour does not always fall on the same one.",
            "Deux rouges, un écru. Avec deux pédales, une couleur ne tombe pas toujours sur la même.",
            "خيطان أحمران وخيط طبيعي. ومع دواستين لا يقع اللون دائماً على الدواسة نفسها.",
        ),
        "learn": L(
            "Three yarns in a round, two treadles: the drawing comes back after six rows, not after three.",
            "Trois fils par tour, deux pédales : le dessin revient au bout de six rangs, pas de trois.",
            "ثلاثة خيوط في الدورة ودواستان: يعود الرسم بعد ستة صفوف لا بعد ثلاثة.",
        ),
        "threads": 32,
        "rows": 32,
        "threading": STRAIGHT,
        "tieup": PLAIN,
        "treadles": "12",
        "warp": "mmi",
        "weft": "mmi",
    },
    {
        "id": "three-yarns",
        "family": "colour",
        "level": "intermediate",
        "title": L("Three yarns in turn", "Trois fils à tour de rôle", "ثلاثة خيوط بالتناوب"),
        "ask": L(
            "Walnut, saffron, undyed: always in that order, whatever the treadle.",
            "Brou de noix, safran, écru : toujours dans cet ordre, quelle que soit la pédale.",
            "بني ثم زعفراني ثم طبيعي: دائماً بهذا الترتيب مهما كانت الدواسة.",
        ),
        "learn": L(
            "Each yarn falls on one treadle, then on the other: its lines never stay on the same threads.",
            "Chaque fil tombe sur une pédale, puis sur l'autre : ses lignes ne restent jamais sur les mêmes fils.",
            "يقع كل خيط على دواسة ثم على الأخرى، فلا تبقى خطوطه على الخيوط نفسها.",
        ),
        "threads": 32,
        "rows": 32,
        "threading": STRAIGHT,
        "tieup": PLAIN,
        "treadles": "12",
        "warp": "wsi",
        "weft": "wsi",
    },
    {
        "id": "turning-lines",
        "family": "colour",
        "level": "intermediate",
        "title": L("Lines that turn", "Des lignes qui tournent", "خطوط تدور"),
        "ask": L(
            "Dark and light in turn. Find the row where two of the same colour follow each other.",
            "Foncé et clair, à tour de rôle. Trouvez le rang où deux fils de même couleur se suivent.",
            "داكن ثم فاتح بالتناوب. ابحث عن الصف الذي يتوالى فيه خيطان من اللون نفسه.",
        ),
        "learn": L(
            "The order of the treadles never changes. One colour laid twice is enough to turn standing lines into lying ones.",
            "L'ordre des pédales ne change jamais. Une couleur posée deux fois suffit à coucher les lignes qui étaient debout.",
            "ترتيب الدواستين لا يتغير أبداً. تكرار لون واحد مرتين يكفي لتستلقي الخطوط الواقفة.",
        ),
        "threads": 32,
        "rows": 32,
        "threading": STRAIGHT,
        "tieup": PLAIN,
        "treadles": "12",
        "warp": "wiwiwiwiiwiwiwiw",
        "weft": "wiwiwiwiiwiwiwiw",
    },
    {
        "id": "two-by-two",
        "family": "colour",
        "level": "intermediate",
        "title": L("Two by two", "Deux par deux", "اثنان اثنان"),
        "ask": L(
            "Each treadle is pressed twice before the other one.",
            "Chaque pédale s'appuie deux fois avant l'autre.",
            "تُضغط كل دواسة مرتين قبل الأخرى.",
        ),
        "learn": L(
            "Threads that go by two are held half as often: the cloth is softer, and less firm.",
            "Des fils qui vont par deux sont tenus deux fois moins souvent : l'étoffe est plus souple, et moins ferme.",
            "الخيوط التي تمضي اثنين اثنين تُمسك نصف المرات: فالقماش ألين وأقل تماسكاً.",
        ),
        "threads": 36,
        "rows": 36,
        "threading": STRAIGHT,
        "tieup": "12 34",
        "treadles": "1122",
        "warp": "nnnniiii",
        "weft": "nnnniiii",
    },
    # ------------------------------------------------------------------- slope
    {
        "id": "slanted-bands",
        "family": "slope",
        "level": "beginner",
        "title": L("Slanted bands", "Bandes sergées", "أشرطة مائلة"),
        "ask": L(
            "The yarn changes, the order of the treadles goes on.",
            "Le fil change, l'ordre des pédales continue.",
            "يتغير الخيط ويستمر ترتيب الدواسات.",
        ),
        "learn": L(
            "The slope runs from one band to the next, even where the yarn has the colour of the warp and hides it.",
            "La diagonale file d'une bande à l'autre, même là où le fil a la couleur de la chaîne et la cache.",
            "يمتد الخط المائل من شريط إلى آخر، حتى حيث يكون الخيط بلون السدى فيخفيه.",
        ),
        "threads": 32,
        "rows": 32,
        "threading": STRAIGHT,
        "tieup": TWILL,
        "treadles": "1234",
        "warp": "i",
        "weft": "nnnnnnnniiiissssssssiiiinnnnnnnn",
    },
    {
        "id": "stairs",
        "family": "slope",
        "level": "beginner",
        "title": L("Stairs", "Escaliers", "درج"),
        "ask": L(
            "One dark, one light, on four treadles in order.",
            "Un foncé, un clair, sur quatre pédales dans l'ordre.",
            "خيط داكن وخيط فاتح على أربع دواسات بالترتيب.",
        ),
        "learn": L(
            "In one colour this twill draws a slope. One dark and one light, both ways, break it into steps.",
            "D'une seule couleur, ce sergé dessine une diagonale. Un foncé, un clair, dans les deux sens, la cassent en marches.",
            "بلون واحد يرسم هذا المبرد خطاً مائلاً. وخيط داكن وآخر فاتح في الاتجاهين يكسرانه درجات.",
        ),
        "threads": 32,
        "rows": 32,
        "threading": STRAIGHT,
        "tieup": TWILL,
        "treadles": "1234",
        "warp": "wi",
        "weft": "wi",
    },
    {
        "id": "zigzag",
        "family": "slope",
        "level": "beginner",
        "title": L("Zigzag", "Zigzag", "خط متعرّج"),
        "ask": L(
            "Eight rows one way, eight rows the other.",
            "Huit rangs dans un sens, huit dans l'autre.",
            "ثمانية صفوف في اتجاه وثمانية في الاتجاه الآخر.",
        ),
        "learn": L(
            "The threading runs straight on. The slope turns back because the treadles do.",
            "Le rentrage va tout droit. La diagonale revient parce que les pédales reviennent.",
            "التوزيع يمضي مستقيماً. الخط يعود لأن الدواسات تعود.",
        ),
        "threads": 32,
        "rows": 33,
        "threading": STRAIGHT,
        "tieup": TWILL,
        "treadles": there_and_back(8),
        "warp": "i",
        "weft": "m",
    },
    {
        "id": "herringbone",
        "family": "slope",
        "level": "intermediate",
        "title": L("Herringbone", "Chevron", "عظم السمك"),
        "ask": L(
            "The treadles go straight on. The threading does the rest.",
            "Les pédales vont tout droit. Le rentrage fait le reste.",
            "الدواسات تمضي باستقامة، والتوزيع يقوم بالباقي.",
        ),
        "learn": L(
            "Where the threading turns, it skips a shaft: the slopes meet without a point, and no thread floats over more than two.",
            "Là où le rentrage tourne, il saute un cadre : les diagonales se rencontrent sans pointe, et aucun fil ne flotte sur plus de deux.",
            "حيث ينعطف التوزيع يقفز إطاراً: يلتقي الخطان بلا رأس، ولا يطفو أي خيط فوق أكثر من خيطين.",
        ),
        "threads": 32,
        "rows": 32,
        "threading": "1234123421432143",
        "tieup": TWILL,
        "treadles": "1234",
        "warp": "i",
        "weft": "w",
    },
    {
        "id": "houndstooth",
        "family": "slope",
        "level": "intermediate",
        "title": L("Houndstooth", "Pied-de-poule", "مربعات مسنّنة"),
        "ask": L(
            "Four dark rows, four light ones, on the four treadles in order.",
            "Quatre rangs foncés, quatre clairs, sur les quatre pédales dans l'ordre.",
            "أربعة صفوف داكنة وأربعة فاتحة، على الدواسات الأربع بالترتيب.",
        ),
        "learn": L(
            "The squares come from the colours, the teeth from the slope of the twill.",
            "Les carrés viennent des couleurs, les dents de la diagonale du sergé.",
            "المربعات من الألوان، والأسنان من ميل المبرد.",
        ),
        "threads": 32,
        "rows": 32,
        "threading": STRAIGHT,
        "tieup": TWILL,
        "treadles": "1234",
        "warp": "wwwwiiii",
        "weft": "wwwwiiii",
    },
    {
        "id": "hooks",
        "family": "slope",
        "level": "intermediate",
        "title": L("Hooks", "Hameçons", "خطاطيف"),
        "ask": L(
            "Three red rows and an undyed one. The warp has the same count, and begins elsewhere.",
            "Trois rangs rouges et un écru. La chaîne a le même compte, et commence ailleurs.",
            "ثلاثة صفوف حمراء وصف طبيعي. للسدى العدد نفسه لكنه يبدأ من موضع آخر.",
        ),
        "learn": L(
            "Move the light row by one treadle and the figure changes: with colours, where you begin matters as much as the count.",
            "Décalez le rang clair d'une pédale et la figure change : avec les couleurs, le départ compte autant que le nombre.",
            "أزح الصف الفاتح بدواسة واحدة فيتغير الشكل: مع الألوان، موضع البداية مهم بقدر العدد.",
        ),
        "threads": 32,
        "rows": 32,
        "threading": STRAIGHT,
        "tieup": TWILL,
        "treadles": "1234",
        "warp": "mmmi",
        "weft": "immm",
    },
    {
        "id": "two-faces",
        "family": "slope",
        "level": "advanced",
        "title": L("Two faces", "Deux faces", "وجهان"),
        "ask": L(
            "Eight treadles: four lift one shaft, four lift three.",
            "Huit pédales : quatre lèvent un cadre, quatre en lèvent trois.",
            "ثماني دواسات: أربع ترفع إطاراً واحداً، وأربع ترفع ثلاثة.",
        ),
        "learn": L(
            "One shaft lifted, and the weft shows. Three lifted, and the warp hides it. The same threads make the dark band and the pale one.",
            "Un cadre levé, et la trame se voit. Trois levés, et la chaîne la cache. Les mêmes fils font la bande foncée et la bande claire.",
            "إطار واحد مرفوع فتظهر اللحمة، وثلاثة مرفوعة فيخفيها السدى. الخيوط نفسها تصنع الشريط الداكن والشريط الفاتح.",
        ),
        "threads": 32,
        "rows": 32,
        "threading": STRAIGHT,
        "tieup": "1 2 3 4 234 134 124 123",
        "treadles": "1243124356875687",
        "warp": "i",
        "weft": "n",
    },
    {
        "id": "plaid",
        "family": "slope",
        "level": "advanced",
        "title": L("Plaid", "Écossais", "مربعات متداخلة"),
        "ask": L(
            "Follow the warp: its colours from left to right are those of the weft, from the first row to the last.",
            "Suivez la chaîne : ses couleurs de gauche à droite sont celles de la trame, du premier rang au dernier.",
            "اتبع السدى: ألوانه من اليسار إلى اليمين هي ألوان اللحمة من أول صف إلى آخره.",
        ),
        "learn": L(
            "The same order both ways puts the pure colours on one diagonal of the cloth. Everywhere else, two of them mix.",
            "Le même ordre dans les deux sens place les couleurs pures sur une diagonale de l'étoffe. Partout ailleurs, deux se mêlent.",
            "الترتيب نفسه في الاتجاهين يضع الألوان الخالصة على قطر القماش. وفي كل موضع آخر يمتزج لونان.",
        ),
        "threads": 36,
        "rows": 36,
        "threading": STRAIGHT,
        "tieup": TWILL,
        "treadles": "1234",
        "warp": "mmmmmmmmwwiiwwmmmmmmmmnnnnssnnnnmmmm",
        "weft": "mmmmmmmmwwiiwwmmmmmmmmnnnnssnnnnmmmm",
    },
    # ------------------------------------------------------------------- point
    {
        "id": "ridges",
        "family": "point",
        "level": "beginner",
        "title": L("Ridges", "Crêtes", "قمم"),
        "ask": L(
            "The treadles in order, and a new yarn every four rows.",
            "Les pédales dans l'ordre, et un nouveau fil tous les quatre rangs.",
            "الدواسات بالترتيب، وخيط جديد كل أربعة صفوف.",
        ),
        "learn": L(
            "The threading goes there and back, the treadles do not: the slopes meet in points and never close.",
            "Le rentrage va et revient, les pédales non : les diagonales se rejoignent en pointes et ne se ferment jamais.",
            "التوزيع يذهب ويعود والدواسات لا: تلتقي الخطوط في رؤوس ولا تنغلق أبداً.",
        ),
        "threads": 31,
        "rows": 32,
        "threading": there_and_back(3),
        "tieup": TWILL,
        "treadles": "1234",
        "warp": "i",
        "weft": "mmmmsssswwwwssss",
    },
    {
        "id": "small-lozenges",
        "family": "point",
        "level": "beginner",
        "title": L("Small lozenges", "Petits losanges", "معينات صغيرة"),
        "ask": L(
            "There and back with the treadles too, six rows for each round.",
            "Aller et retour avec les pédales aussi, six rangs par tour.",
            "ذهاب وإياب بالدواسات أيضاً، ستة صفوف في كل دورة.",
        ),
        "learn": L(
            "A lozenge closes where the threading and the treadles both turn back.",
            "Un losange se ferme là où le rentrage et les pédales reviennent tous deux.",
            "ينغلق المعين حيث يعود التوزيع والدواسات معاً.",
        ),
        "threads": 31,
        "rows": 31,
        "threading": there_and_back(3),
        "tieup": TWILL,
        "treadles": there_and_back(3),
        "warp": "i",
        "weft": "w",
    },
    {
        "id": "trellis",
        "family": "point",
        "level": "intermediate",
        "title": L("Trellis", "Treillis", "تعريشة"),
        "ask": L(
            "Here the warp is dark and the weft light: it is the warp that draws.",
            "Ici la chaîne est foncée et la trame claire : c'est la chaîne qui dessine.",
            "السدى هنا داكن واللحمة فاتحة: السدى هو الذي يرسم.",
        ),
        "learn": L(
            "Swap the colours of the warp and the weft, and what was the drawing becomes the ground.",
            "Échangez les couleurs de la chaîne et de la trame : ce qui était le dessin devient le fond.",
            "بدّل لوني السدى واللحمة، فيصير ما كان رسماً خلفيةً.",
        ),
        "threads": 33,
        "rows": 33,
        "threading": there_and_back(4),
        "tieup": TWILL,
        "treadles": there_and_back(4),
        "warp": "n",
        "weft": "i",
    },
    {
        "id": "medallions",
        "family": "point",
        "level": "intermediate",
        "title": L("Medallions", "Médaillons", "أقراص"),
        "ask": L(
            "One treadle comes twice in a row, where a figure ends and the next begins.",
            "Une pédale revient deux fois de suite, là où une figure finit et où la suivante commence.",
            "تتكرر دواسة مرتين متتاليتين حيث ينتهي شكل ويبدأ التالي.",
        ),
        "learn": L(
            "A row laid twice makes the figure taller, and lets a warp thread float one crossing longer.",
            "Un rang posé deux fois allonge la figure, et laisse un fil de chaîne flotter un croisement de plus.",
            "الصف المكرر يطيل الشكل، ويترك خيط سدى يطفو تقاطعاً إضافياً.",
        ),
        "threads": 31,
        "rows": 35,
        "threading": there_and_back(3),
        "tieup": TWILL,
        "treadles": "1234321",
        "warp": "i",
        "weft": "n",
    },
    {
        "id": "waves",
        "family": "point",
        "level": "intermediate",
        "title": L("Waves", "Vagues", "أمواج"),
        "ask": L(
            "The treadles are in order. It is the threads that go by two.",
            "Les pédales sont dans l'ordre. Ce sont les fils qui vont par deux.",
            "الدواسات بالترتيب. الخيوط هي التي تمضي اثنين اثنين.",
        ),
        "learn": L(
            "Two neighbours on the same shaft rise together: the slope grows gentler, and the treadles have nothing to do with it.",
            "Deux voisins sur le même cadre se lèvent ensemble : la pente s'adoucit, et les pédales n'y sont pour rien.",
            "خيطان متجاوران على الإطار نفسه يرتفعان معاً: فيلين الميل، ولا شأن للدواسات بذلك.",
        ),
        "threads": 36,
        "rows": 32,
        "threading": "112233443322",
        "tieup": TWILL,
        "treadles": "1234",
        "warp": "i",
        "weft": "n",
    },
    {
        "id": "meanders",
        "family": "point",
        "level": "intermediate",
        "title": L("Meanders", "Méandres", "منعرجات"),
        "ask": L(
            "The threading turns back every eight threads, the treadles every four rows.",
            "Le rentrage revient tous les huit fils, les pédales tous les quatre rangs.",
            "يعود التوزيع كل ثمانية خيوط، والدواسات كل أربعة صفوف.",
        ),
        "learn": L(
            "One turns twice as often as the other: beside the lozenges, lines run on from one end of the cloth to the other.",
            "L'un revient deux fois plus souvent que l'autre : à côté des losanges, des lignes filent d'un bout à l'autre de l'étoffe.",
            "أحدهما يعود ضعف الآخر: فإلى جانب المعينات تمتد خطوط من طرف القماش إلى طرفه.",
        ),
        "threads": 33,
        "rows": 33,
        "threading": there_and_back(8),
        "tieup": TWILL,
        "treadles": there_and_back(4),
        "warp": "s",
        "weft": "n",
    },
    {
        "id": "lanterns",
        "family": "point",
        "level": "advanced",
        "title": L("Lanterns", "Lanternes", "فوانيس"),
        "ask": L(
            "Every shed takes two rows. The yarn changes where the figure is narrowest.",
            "Chaque foule reçoit deux rangs. Le fil change là où la figure est la plus étroite.",
            "كل فتحة تأخذ صفين. ويتغير الخيط حيث يضيق الشكل.",
        ),
        "learn": L(
            "The threading is that of the trellis. Two rows in each shed stretch it, and two yarns make other figures of it.",
            "Le rentrage est celui du treillis. Deux rangs par foule l'étirent, et deux fils en font d'autres figures.",
            "التوزيع هو توزيع التعريشة. صفان في كل فتحة يمدّانها، وخيطان يصنعان منها أشكالاً أخرى.",
        ),
        "threads": 33,
        "rows": 32,
        "threading": there_and_back(4),
        "tieup": TWILL,
        "treadles": "3322114411223344",
        "warp": "i",
        "weft": "ggggmmmmmmggggmm",
    },
    {
        "id": "great-lozenge",
        "family": "point",
        "level": "advanced",
        "title": L("The great lozenge", "Le grand losange", "المعين الكبير"),
        "ask": L(
            "Sixteen rows before the drawing comes back.",
            "Seize rangs avant que le dessin revienne.",
            "ستة عشر صفاً قبل أن يعود الرسم.",
        ),
        "learn": L(
            "Four shafts can make a lozenge of any size: the threading says how far to go before turning back.",
            "Quatre cadres peuvent faire un losange de n'importe quelle taille : le rentrage dit jusqu'où aller avant de revenir.",
            "أربعة إطارات تكفي لمعين بأي حجم: التوزيع هو الذي يحدد إلى أين تمضي قبل أن تعود.",
        ),
        "threads": 33,
        "rows": 33,
        "threading": there_and_back(8),
        "tieup": TWILL,
        "treadles": there_and_back(8),
        "warp": "i",
        "weft": "g",
    },
    # ------------------------------------------------------------------- block
    {
        "id": "chequers",
        "family": "block",
        "level": "beginner",
        "title": L("Chequers", "Damier", "رقعة شطرنج"),
        "ask": L(
            "Two sheds only: four rows in one, four in the other.",
            "Deux foules seulement : quatre rangs dans l'une, quatre dans l'autre.",
            "فتحتان فقط: أربعة صفوف في إحداهما وأربعة في الأخرى.",
        ),
        "learn": L(
            "On a real loom, four rows in the same shed slide onto one another. A row of ground between them keeps them in place.",
            "Sur un vrai métier, quatre rangs dans la même foule glissent les uns sur les autres. Un rang de fond entre eux les tient en place.",
            "على نول حقيقي تنزلق أربعة صفوف في الفتحة نفسها بعضها على بعض. صف من الأرضية بينها يثبتها في مكانها.",
        ),
        "threads": 36,
        "rows": 36,
        "threading": "12123434",
        "tieup": "12 34",
        "treadles": "11112222",
        "warp": "i",
        "weft": "g",
    },
    {
        "id": "parquet",
        "family": "block",
        "level": "beginner",
        "title": L("Parquet", "Parquet", "أرضية خشبية"),
        "ask": L(
            "The yarn and the treadle change together.",
            "Le fil et la pédale changent ensemble.",
            "الخيط والدواسة يتغيران معاً.",
        ),
        "learn": L(
            "Each row covers the threads of the other colour and passes under its own: the band stays pure, and only the direction of the threads draws the squares.",
            "Chaque rang couvre les fils de l'autre couleur et passe sous les siens : la bande reste pure, et seul le sens des fils dessine les carrés.",
            "كل صف يغطي خيوط اللون الآخر ويمرّ تحت خيوط لونه: فيبقى الشريط خالصاً، واتجاه الخيوط وحده يرسم المربعات.",
        ),
        "threads": 36,
        "rows": 36,
        "threading": "12123434",
        "tieup": "12 34",
        "treadles": "11112222",
        "warp": "nnnnssss",
        "weft": "nnnnssss",
    },
    {
        "id": "flags",
        "family": "block",
        "level": "intermediate",
        "title": L("Flags", "Drapeaux", "رايات"),
        "ask": L(
            "A coloured row, a row of ground, in turn. Two treadles for the colour, two for the ground.",
            "Un rang de couleur, un rang de fond, à tour de rôle. Deux pédales pour la couleur, deux pour le fond.",
            "صف ملوّن ثم صف للأرضية بالتناوب. دواستان للّون ودواستان للأرضية.",
        ),
        "learn": L(
            "The rows of ground make a plain weave of their own: take the coloured ones away, and the cloth still holds.",
            "Les rangs de fond forment une toile à eux seuls : retirez les rangs de couleur, l'étoffe tient encore.",
            "صفوف الأرضية نسج بسيط قائم بذاته: انزع الصفوف الملونة ويبقى القماش متماسكاً.",
        ),
        "threads": 30,
        "rows": 40,
        "threading": pairs(("12", 6), ("34", 6)),
        "tieup": GROUND_AND_PAIRS,
        "treadles": on_ground("33333" + "44444"),
        "warp": "i",
        "weft": "mimimimimi" + "ninininini",
    },
    {
        "id": "lit-windows",
        "family": "block",
        "level": "intermediate",
        "title": L("Lit windows", "Fenêtres éclairées", "نوافذ مضيئة"),
        "ask": L(
            "Four coloured rows for a window, each with its row of ground, then the other yarn.",
            "Quatre rangs de couleur par fenêtre, chacun avec son rang de fond, puis l'autre fil.",
            "أربعة صفوف ملونة لكل نافذة، ومع كل منها صف أرضيته، ثم الخيط الآخر.",
        ),
        "learn": L(
            "The ground peeps out one thread in two; the colour lies over four at once. That is why it looks brighter.",
            "Le fond affleure un fil sur deux ; la couleur en couvre quatre d'un coup. C'est pourquoi elle paraît plus vive.",
            "الأرضية تطل بين خيط وآخر، أما اللون فيمتد فوق أربعة دفعة واحدة. لذلك يبدو أزهى.",
        ),
        "threads": 36,
        "rows": 40,
        "threading": pairs(("12", 4), ("34", 4)),
        "tieup": GROUND_AND_PAIRS,
        "treadles": on_ground("3333" + "4444"),
        "warp": "w",
        "weft": "mimimimi" + "sisisisi",
    },
    {
        "id": "towers",
        "family": "block",
        "level": "advanced",
        "title": L("Towers", "Tours", "أبراج"),
        "ask": L(
            "The blocks have two widths, and two heights to match.",
            "Les blocs ont deux largeurs, et deux hauteurs qui leur répondent.",
            "للكتل عرضان وارتفاعان يقابلانهما.",
        ),
        "learn": L(
            "The width of a block is decided when the warp is threaded, its height while weaving.",
            "La largeur d'un bloc se décide au rentrage, sa hauteur au tissage.",
            "عرض الكتلة يُحدَّد عند تمرير السدى، وارتفاعها أثناء النسج.",
        ),
        "threads": 34,
        "rows": 34,
        "threading": pairs(("12", 6), ("34", 2), ("12", 2), ("34", 6), ("12", 2), ("34", 2)),
        "tieup": GROUND_AND_PAIRS,
        "treadles": on_ground("333" + "4" + "3" + "444" + "3" + "4"),
        "warp": "i",
        "weft": "mi",
    },
    {
        "id": "tables",
        "family": "block",
        "level": "advanced",
        "title": L("Laid tables", "Tables dressées", "موائد"),
        "ask": L(
            "Read one corner: the blocks come in the same order upwards and sideways.",
            "Lisez un coin : les blocs viennent dans le même ordre vers le haut et vers le côté.",
            "اقرأ زاوية واحدة: تأتي الكتل بالترتيب نفسه صعوداً وعرضاً.",
        ),
        "learn": L(
            "Weave the blocks in the order they are threaded and the drawing is the same along and across.",
            "Tissez les blocs dans l'ordre où ils sont enfilés, et le dessin est le même en long et en large.",
            "انسج الكتل بترتيب تمريرها فيكون الرسم نفسه طولاً وعرضاً.",
        ),
        "threads": 38,
        "rows": 38,
        "threading": pairs(("12", 2), ("34", 2), ("12", 2), ("34", 6), ("12", 2), ("34", 2), ("12", 2), ("34", 6)),
        "tieup": GROUND_AND_PAIRS,
        "treadles": on_ground("4" + "3" + "4" + "333" + "4" + "3" + "4" + "333"),
        "warp": "i",
        "weft": "ni",
    },
    {
        "id": "sidesteps",
        "family": "block",
        "level": "advanced",
        "title": L("Side steps", "Pas de côté", "خطوات جانبية"),
        "ask": L(
            "Four coloured sheds, one after the other, and a row of ground after each row of colour.",
            "Quatre foules de couleur, l'une après l'autre, et un rang de fond après chaque rang de couleur.",
            "أربع فتحات ملونة واحدة بعد أخرى، وصف أرضية بعد كل صف ملوّن.",
        ),
        "learn": L(
            "Each block shares a shaft with the next one: the colour moves sideways in steps instead of jumping.",
            "Chaque bloc partage un cadre avec le suivant : la couleur avance de côté par paliers, au lieu de sauter.",
            "كل كتلة تشترك مع التالية في إطار: فيتقدم اللون جانباً خطوة خطوة بدل أن يقفز.",
        ),
        "threads": 34,
        "rows": 32,
        "threading": pairs(("12", 4), ("23", 4), ("34", 4), ("14", 4)),
        "tieup": GROUND_AND_STEPS,
        "treadles": on_ground("33445566"),
        "warp": "i",
        "weft": "mi",
    },
    {
        "id": "woven-star",
        "family": "block",
        "level": "advanced",
        "title": L("A star on the loom", "Une étoile au métier", "نجمة على النول"),
        "ask": L(
            "From the middle on, the cloth reads backwards. The ground keeps its own turn all the way.",
            "À partir du milieu, l'étoffe se lit à rebours. Le fond, lui, garde son alternance jusqu'au bout.",
            "ابتداءً من الوسط يُقرأ القماش بالعكس. أما الأرضية فتحافظ على تناوبها حتى النهاية.",
        ),
        "learn": L(
            "The blocks are woven in the order of the threading, there and back: a figure closes on four shafts.",
            "Les blocs se tissent dans l'ordre du rentrage, aller et retour : une figure se ferme sur quatre cadres.",
            "تُنسج الكتل بترتيب التوزيع ذهاباً وإياباً: فينغلق شكل على أربعة إطارات.",
        ),
        "threads": 36,
        "rows": 36,
        "threading": pairs(
            ("12", 4), ("23", 4), ("34", 4), ("14", 4), ("12", 4), ("14", 4), ("34", 4), ("23", 4), ("12", 4)
        ),
        "tieup": GROUND_AND_STEPS,
        "treadles": on_ground("334455663366554433"),
        "warp": "i",
        "weft": "ni",
    },
    # ----------------------------------------------------------------- reading
    {
        "id": "first-reading",
        "family": "reading",
        "level": "intermediate",
        "title": L("First reading", "Première lecture", "القراءة الأولى"),
        "ask": L(
            "This cloth has points, and a straight threading makes none. Move the threads that go back, then weave with the treadles in order.",
            "Cette étoffe a des pointes, et un rentrage droit n'en fait pas. Déplacez les fils qui reviennent, puis tissez avec les pédales dans l'ordre.",
            "لهذا القماش رؤوس، والتوزيع المستقيم لا يصنعها. انقل الخيوط التي تعود، ثم انسج بالدواسات بالترتيب.",
        ),
        "learn": L(
            "Two threads that rise and sink on the same rows hang from the same shaft.",
            "Deux fils qui montent et descendent aux mêmes rangs sont portés par le même cadre.",
            "خيطان يرتفعان وينخفضان في الصفوف نفسها يحملهما الإطار نفسه.",
        ),
        "threads": 20,
        "rows": 16,
        "loom": STRAIGHT,
        "threading": there_and_back(3),
        "tieup": TWILL,
        "treadles": "1234",
        "warp": "i",
        "weft": "m",
    },
    {
        "id": "second-reading",
        "family": "reading",
        "level": "intermediate",
        "title": L("Second reading", "Deuxième lecture", "القراءة الثانية"),
        "ask": L(
            "The threading is right. It is the treadles that are tied wrong.",
            "Le rentrage est bon. Ce sont les pédales qui sont mal attachées.",
            "التوزيع صحيح. الدواسات هي التي رُبطت خطأً.",
        ),
        "learn": L(
            "In a row, every thread that is up says one thing: its shaft is tied to that treadle.",
            "Dans un rang, chaque fil levé dit une chose : son cadre est attaché à cette pédale.",
            "في كل صف، كل خيط مرفوع يقول شيئاً واحداً: إطاره مربوط بتلك الدواسة.",
        ),
        "threads": 20,
        "rows": 16,
        "threading": STRAIGHT,
        "loom_tieup": TWILL,
        "tieup": "123 1 134 3",
        "treadles": "1234",
        "warp": "i",
        "weft": "n",
    },
    {
        "id": "third-reading",
        "family": "reading",
        "level": "advanced",
        "title": L("Third reading", "Troisième lecture", "القراءة الثالثة"),
        "ask": L(
            "The slopes meet without a point: somewhere the threading skips a shaft.",
            "Les diagonales se rencontrent sans pointe : quelque part, le rentrage saute un cadre.",
            "يلتقي الخطان بلا رأس: في موضع ما يقفز التوزيع إطاراً.",
        ),
        "learn": L(
            "Read one row from edge to edge, then the next: four rows are enough to place every thread.",
            "Lisez un rang d'un bord à l'autre, puis le suivant : quatre rangs suffisent à placer chaque fil.",
            "اقرأ صفاً من حافة إلى حافة ثم الذي يليه: أربعة صفوف تكفي لوضع كل خيط في مكانه.",
        ),
        "threads": 20,
        "rows": 16,
        "loom": STRAIGHT,
        "threading": "12342143",
        "tieup": TWILL,
        "treadles": "1234",
        "warp": "i",
        "weft": "g",
    },
    {
        "id": "last-reading",
        "family": "reading",
        "level": "advanced",
        "title": L("Last reading", "Dernière lecture", "القراءة الأخيرة"),
        "ask": L(
            "Nothing on the loom is as it was. The picture is all that is left.",
            "Rien sur le métier n'est comme il était. Il ne reste que l'image.",
            "لا شيء على النول كما كان. لم تبقَ إلا الصورة.",
        ),
        "learn": L(
            "The columns give the threading, the rows give the tie-up, and their order gives the treadling. A cloth holds its own instructions.",
            "Les colonnes donnent le rentrage, les rangs l'attachage, et leur ordre le pédalage. Une étoffe contient son propre mode d'emploi.",
            "الأعمدة تعطي التوزيع، والصفوف تعطي الربط، وتتابعها يعطي ترتيب الدواسات. القماش يحمل طريقة صنعه.",
        ),
        "threads": 20,
        "rows": 16,
        "loom": STRAIGHT,
        "threading": "1213431213",
        "loom_tieup": TWILL,
        "tieup": "13 24 12 34",
        "treadles": "13142324",
        "warp": "i",
        "weft": "w",
    },
]


def shafts(line: str) -> list[int]:
    return [int(shaft) - 1 for shaft in line]


def lifts(tieup: str) -> list[int]:
    return [sum(1 << shaft for shaft in shafts(treadle)) for treadle in tieup.split()]


def fill(line: Any, length: int) -> list[Any]:
    """A line of a draft, repeated until it is long enough."""
    return [line[i % len(line)] for i in range(length)]


def round_of(rows: list[Any]) -> int:
    """After how many rows a drawing comes back, even when the cloth stops in the middle of a round."""
    return next(n for n in range(1, len(rows) + 1) if all(rows[i] == rows[i - n] for i in range(n, len(rows))))


def told(numbers: list[int], lang: str) -> str:
    return ("، " if lang == "ar" else ", ").join(str(n + 1) for n in numbers)


def first_yarns(order: list[str]) -> Text:
    """How a cloth begins: the first stretches of one yarn in a round of colours, with the rows of each."""
    runs = [(yarn, len(list(rows))) for yarn, rows in groupby(order[: round_of(order)])][:4]
    names = {yarn: loom.load_definition()["yarns"][yarn]["names"] for yarn, _ in runs}
    english, french, arabic_ = (
        [say.format(n=n, yarn=names[yarn][lang].lower()) for yarn, n in runs]
        for lang, say in (("en", "{n} in {yarn}"), ("fr", "{n} en {yarn}"), ("ar", "{yarn} {n}"))
    )
    return L(
        f"The first rows: {', '.join(english)}.",
        f"Les premiers rangs : {', '.join(french)}.",
        f"الصفوف الأولى بالترتيب: {'، '.join(arabic_)}.",
    )


def hints(cloth: dict[str, Any], threading: list[int], target: list[dict[str, Any]]) -> list[Text]:
    rows = [(pick["t"], pick["y"]) for pick in target]
    again, out = round_of(rows), []
    if "loom" in cloth:
        thread = round_of(threading)
        first = threading[:thread]
        out.append(
            L(
                f"The first {thread} threads hang on shafts {told(first, 'en')}. Then the same again.",
                f"Les {thread} premiers fils sont sur les cadres {told(first, 'fr')}. Puis on recommence.",
                f"أول {arabic(thread, 'خيط', 'خيطين', 'خيوط', 'خيطاً')} على الإطارات {told(first, 'ar')}. ثم يتكرر ذلك.",
            )
        )
    if "loom_tieup" in cloth:
        first = [s for s in range(4) if lifts(cloth["tieup"])[target[0]["t"]] >> s & 1]
        out.append(
            L(
                f"The treadle of the first row lifts shafts {told(first, 'en')}.",
                f"La pédale du premier rang lève les cadres {told(first, 'fr')}.",
                f"دواسة الصف الأول ترفع الإطارات {told(first, 'ar')}.",
            )
        )
        return out
    if again <= len(rows) * 2 / 3:
        out.append(
            L(
                f"The drawing comes back every {again} rows.",
                f"Le dessin revient tous les {again} rangs.",
                f"يعود الرسم كل {arabic(again, 'صف', 'صفين', 'صفوف', 'صفاً')}.",
            )
        )
    if all(treadle == i % 2 for i, (treadle, _) in enumerate(rows)):
        # two treadles in turn say nothing: what has to be read is the order of the yarns
        return [*out, first_yarns([yarn for _, yarn in rows])]
    begin = [t for t, _ in rows[: 8 if len(set(cloth["tieup"].split())) > 4 else 6]]
    out.append(
        L(
            f"The first treadles: {told(begin, 'en')}.",
            f"Les premières pédales : {told(begin, 'fr')}.",
            f"الدواسات الأولى: {told(begin, 'ar')}.",
        )
    )
    return out


def model(cloth: dict[str, Any]) -> dict[str, Any]:
    threads, rows = cloth["threads"], cloth["rows"]
    threading = shafts("".join(fill(cloth["threading"], threads)))
    tieup = lifts(cloth["tieup"])
    target = [
        {"t": int(treadle) - 1, "y": YARNS[yarn]}
        for treadle, yarn in zip(fill(cloth["treadles"], rows), fill(cloth["weft"], rows), strict=True)
    ]
    woven = loom.analyse(loom.drawdown(threading, tieup, target))
    assert not woven["deadSheds"] and not woven["looseEnds"], f"{cloth['id']} would not hold together"
    treadles, yarns = len(tieup), len({pick["y"] for pick in target})
    count = L(
        f"{rows} rows on {treadles} treadles, with {yarns} {'yarn' if yarns == 1 else 'yarns'}.",
        f"{rows} rangs sur {treadles} pédales, avec {yarns} {'fil' if yarns == 1 else 'fils'}.",
        f"{arabic(rows, 'صف واحد', 'صفان', 'صفوف', 'صفاً')} على {arabic(treadles, 'دواسة واحدة', 'دواستين', 'دواسات', 'دواسة')}،"
        f" {'بـ' if yarns > 2 else ''}{arabic(yarns, 'بخيط واحد', 'بخيطين', 'خيوط', 'خيطاً')}.",
    )
    goal: dict[str, Any] = {"target": target, "maxFloat": max(woven["weftFloat"], woven["warpFloat"])}
    to_find = "loom" in cloth or "loom_tieup" in cloth
    out = {
        "id": cloth["id"],
        "family": cloth["family"],
        "pieces": rows,
        "level": cloth["level"],
        "minutes": 4 + rows // 8 + (4 if to_find else 0),
        "assist": True,
        "title": cloth["title"],
        "story": {lang: f"{count[lang]} {cloth['ask'][lang]}" for lang in ("en", "fr", "ar")},
        "learn": cloth["learn"],
        "hints": hints(cloth, threading, target),
        "threading": threading,
        "tieup": tieup,
        "warp": [YARNS[yarn] for yarn in fill(cloth["warp"], threads)],
        "goal": goal,
        "rubric": {"pattern": 60, "yarn": 10, "floats": 20, "sheds": 10},
        "mustPass": ["pattern"],
        "passScore": 80,
    }
    if to_find:
        # the loom as the learner finds it; how it was set up for this cloth is part of the answer
        goal["draft"] = {"threading": threading, "tieup": tieup}
        out["editable"] = True
        out["threading"] = shafts("".join(fill(cloth.get("loom", cloth["threading"]), threads)))
        out["tieup"] = lifts(cloth.get("loom_tieup", cloth["tieup"]))
        assert len(out["tieup"]) == treadles
    return out


def book() -> dict[str, Any]:
    return {"version": "1.0.0", "cover": "plaid", "families": FAMILIES, "models": [model(cloth) for cloth in CLOTHS]}


def work(model: dict[str, Any]) -> dict[str, Any]:
    """What a learner would send after weaving the cloth exactly as it is drawn."""
    return {"picks": model["goal"]["target"], **model["goal"].get("draft", {})}
