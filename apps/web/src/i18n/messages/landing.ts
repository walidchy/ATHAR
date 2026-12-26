import { m } from "@/i18n";

export const landing = {
  hero: {
    title: m(
      "The future is built on human knowledge.",
      "L'avenir se construit sur le savoir humain.",
      "المستقبل يُبنى على المعرفة الإنسانية.",
    ),
    body: m(
      "ATHAR transforms real human expertise into intelligent learning experiences, interactive workshops, and practical skills for future generations.",
      "ATHAR transforme le savoir-faire réel en expériences d'apprentissage intelligentes, en ateliers interactifs et en compétences pratiques pour les générations futures.",
      "يحوّل أثر الخبرة الإنسانية الحقيقية إلى تجارب تعلّم ذكية وورشات تفاعلية ومهارات عملية للأجيال القادمة.",
    ),
    explore: m("Explore the crafts", "Explorer les métiers", "استكشف الحرف"),
    enter: m("Enter the workshop", "Entrer dans l'atelier", "ادخل الورشة"),
    legend: m("Each star is a craft", "Chaque étoile est un métier", "كل نجمة حرفة"),
    count: m(
      "{total} crafts on this wall. {taught} are taught here. {raw} are still raw clay: nobody has recorded them.",
      "{total} métiers sur ce mur. {taught} sont enseignés ici. {raw} sont encore en terre crue : personne ne les a enregistrés.",
      "{total} حرفة على هذا الجدار. {taught} منها تُدرَّس هنا. و{raw} ما زالت طيناً خاماً: لم يسجّلها أحد.",
    ),
    emptyPlace: m(
      "An empty place. Name the craft that is missing.",
      "Une place vide. Nommez le métier qui manque.",
      "مكان فارغ. سمِّ الحرفة الناقصة.",
    ),
    wallLabel: m(
      "The wall of crafts. Each star opens a craft.",
      "Le mur des métiers. Chaque étoile ouvre un métier.",
      "جدار الحرف. كل نجمة تفتح حرفة.",
    ),
    listLabel: m("The crafts on the wall", "Les métiers du mur", "حرف الجدار"),
    hint: m("Move over the wall. Open a star.", "Survolez le mur. Ouvrez une étoile.", "مرّر على الجدار وافتح نجمة."),
  },
  problem: {
    eyebrow: m("Why", "Pourquoi", "لماذا"),
    title: m(
      "A craft does not die in a day. It stops being shown.",
      "Un métier ne meurt pas en un jour. On cesse de le montrer.",
      "الحرفة لا تموت في يوم واحد. بل يتوقف أحدٌ عن إظهارها.",
    ),
    body: m(
      "A master sets down their tools, and thirty years of gestures leave with them. Morocco's national programme lists the crafts threatened with disappearance and trains apprentices beside masters. That work needs hands. ATHAR adds what a screen can honestly add: a place where the gesture is recorded, explained and practised before the first day at the bench.",
      "Un maître pose ses outils, et trente ans de gestes partent avec lui. Le programme national marocain recense les métiers menacés de disparition et forme des apprentis auprès des maîtres. Ce travail a besoin de mains. ATHAR ajoute ce qu'un écran peut honnêtement ajouter : un lieu où le geste est enregistré, expliqué et exercé avant le premier jour à l'établi.",
      "يضع المعلّم أدواته فترحل معه ثلاثون سنة من الحركات. البرنامج الوطني المغربي يحصي الحرف المهددة بالاندثار ويكوّن المتعلمين إلى جانب المعلّمين. هذا العمل يحتاج إلى أيدٍ. ويضيف أثر ما تستطيع الشاشة أن تضيفه بصدق: مكاناً تُسجَّل فيه الحركة وتُشرح ويُتمرَّن عليها قبل اليوم الأول في الورشة.",
    ),
    covered: m("crafts listed as threatened", "métiers recensés comme menacés", "حرفة مصنّفة مهددة"),
    preserved: m("of them counted as passed on", "d'entre eux comptés comme transmis", "منها اعتُبرت منقولة"),
    masters: m("masters teaching", "maîtres qui enseignent", "معلّماً يدرّسون"),
    apprentices: m(
      "apprentices, trained or in training",
      "apprentis, formés ou en formation",
      "متعلم، مكوَّنون أو في طور التكوين",
    ),
    source: m(
      "Figures from the public record of the programme “{name}” ({operator}), as of {date}. ATHAR is independent and only cites it.",
      "Chiffres issus du bilan public du programme « {name} » ({operator}), état {date}. ATHAR est indépendant et ne fait que le citer.",
      "أرقام من الحصيلة العلنية لبرنامج «{name}» ({operator})، بتاريخ {date}. أثر مستقل ويكتفي بالاستشهاد بها.",
    ),
    sources: m("Sources", "Sources", "المصادر"),
  },
  how: {
    eyebrow: m("How it works", "Comment ça marche", "كيف يعمل"),
    title: m(
      "From one recording to a lesson you can practise",
      "D'un enregistrement à une leçon que l'on peut exercer",
      "من تسجيل واحد إلى درس يمكن التمرّن عليه",
    ),
    s1t: m("A practitioner records", "Un praticien enregistre", "حِرفيّ يسجّل"),
    s1b: m(
      "A film or a voice, with a signed statement of rights. Nothing is processed without it.",
      "Un film ou une voix, avec une déclaration de droits signée. Rien n'est traité sans elle.",
      "فيلم أو صوت مع تصريح موقَّع بالحقوق. لا يُعالَج شيء من دونه.",
    ),
    s2t: m("ATHAR listens", "ATHAR écoute", "أثر يستمع"),
    s2b: m(
      "Speech becomes text, the film is cut into gestures, tools and materials are recognised. All of it is a draft.",
      "La parole devient texte, le film est découpé en gestes, outils et matières sont reconnus. Tout cela reste un brouillon.",
      "يصير الكلام نصاً ويُقسَّم الفيلم إلى حركات ويُتعرَّف على الأدوات والمواد. وكل ذلك مسودة.",
    ),
    s3t: m("A person checks", "Une personne vérifie", "إنسان يتحقق"),
    s3b: m(
      "A reviewer corrects the transcript and the steps, and answers four questions by hand: accuracy, safety, sources, respect.",
      "Un relecteur corrige la transcription et les étapes, et répond lui-même à quatre questions : exactitude, sécurité, sources, respect.",
      "مراجع يصحّح النص والخطوات ويجيب بنفسه عن أربعة أسئلة: الدقة والسلامة والمصادر والاحترام.",
    ),
    s4t: m("You learn, then you try", "Vous apprenez, puis vous essayez", "تتعلّم ثم تجرّب"),
    s4b: m(
      "The lesson opens with its studio. An engine checks your work and the coach tells you why.",
      "La leçon s'ouvre avec son atelier. Un moteur vérifie votre travail et le coach vous dit pourquoi.",
      "يُفتح الدرس مع ورشته. محرّك يتحقق من عملك والمدرّب يخبرك بالسبب.",
    ),
  },
  worlds: {
    eyebrow: m("Worlds", "Mondes", "العوالم"),
    title: m("Each craft has a workshop of its own", "Chaque métier a son propre atelier", "لكل حرفة ورشتها الخاصة"),
    body: m(
      "A craft is not a playlist. Zellige is geometry, a stool is an order of assembly, a cloth is a rhythm. Each world is built around what the craft really asks of you.",
      "Un métier n'est pas une liste de vidéos. Le zellige est une géométrie, un tabouret un ordre de montage, une étoffe un rythme. Chaque monde est construit autour de ce que le métier vous demande vraiment.",
      "الحرفة ليست قائمة مقاطع. الزليج هندسة، والكرسي ترتيب تركيب، والقماش إيقاع. كل عالَم مبني حول ما تطلبه الحرفة منك حقاً.",
    ),
    enter: m("Enter this world", "Entrer dans ce monde", "ادخل هذا العالَم"),
    open: m("{n} of 10 steps open", "{n} étapes ouvertes sur 10", "{n} من 10 خطوات مفتوحة"),
    all: m("See all {n} crafts in the atlas", "Voir les {n} métiers de l'atlas", "شاهد الحرف الـ{n} في الأطلس"),
  },
  bench: {
    eyebrow: m("Try it now", "Essayez maintenant", "جرّب الآن"),
    title: m("Eight almonds around a star", "Huit amandes autour d'une étoile", "ثماني لوزات حول نجمة"),
    body: m(
      "No account needed. Slide a piece into each notch: the engine checks the angles the way a wall would.",
      "Sans compte. Glissez une pièce dans chaque creux : le moteur vérifie les angles comme le ferait un mur.",
      "دون حساب. أدخل قطعة في كل تجويف: المحرّك يتحقق من الزوايا كما يفعل الجدار.",
    ),
    cta: m("Open the studio", "Ouvrir l'atelier", "افتح الورشة"),
  },
  ask: {
    eyebrow: m("Ask the sources", "Interroger les sources", "اسأل المصادر"),
    title: m(
      "An answer with its source, or an honest “not here”",
      "Une réponse avec sa source, ou un honnête « pas ici »",
      "جواب مع مصدره، أو «ليس هنا» بصدق",
    ),
    body: m(
      "This searches the approved lessons and recordings. ATHAR quotes the passage and links to it. When nothing answers, it says so.",
      "La recherche porte sur les leçons et enregistrements validés. ATHAR cite le passage et y renvoie. Quand rien ne répond, il le dit.",
      "يبحث هذا في الدروس والتسجيلات المعتمدة. يقتبس أثر المقطع ويحيل إليه. وإن لم يُجب شيء قال ذلك.",
    ),
  },
  human: {
    eyebrow: m("What a screen cannot do", "Ce qu'un écran ne peut pas faire", "ما لا تستطيعه الشاشة"),
    title: m(
      "The hand is learned beside a master",
      "Le geste s'apprend auprès d'un maître",
      "اليد تتعلّم إلى جانب معلّم",
    ),
    b1t: m("Studios teach reasoning", "Les ateliers enseignent le raisonnement", "الورشات تعلّم التفكير"),
    b1: m(
      "Geometry, order, measurement. They cannot teach the weight of a hammer, and they say so on every bench.",
      "Géométrie, ordre, mesure. Ils ne peuvent pas enseigner le poids d'un marteau, et chaque établi le dit.",
      "الهندسة والترتيب والقياس. لا تستطيع تعليم وزن المطرقة، وكل طاولة تقول ذلك.",
    ),
    b2t: m("A person signs every lesson", "Une personne signe chaque leçon", "إنسان يوقّع كل درس"),
    b2: m(
      "What the machine drafts stays a draft until a reviewer has checked it against the recording.",
      "Ce que la machine rédige reste un brouillon tant qu'un relecteur ne l'a pas confronté à l'enregistrement.",
      "ما تكتبه الآلة يبقى مسودة حتى يقارنه مراجع بالتسجيل.",
    ),
    b3t: m("A recording stays its owner's", "Un enregistrement reste à son auteur", "التسجيل يبقى لصاحبه"),
    b3: m(
      "Rights are stated before anything is processed. The owner can withdraw: the files and the lessons leave together.",
      "Les droits sont déclarés avant tout traitement. L'auteur peut se retirer : fichiers et leçons partent ensemble.",
      "تُصرَّح الحقوق قبل أي معالجة. ولصاحبه أن ينسحب: فتُحذف الملفات والدروس معاً.",
    ),
  },
  give: {
    title: m(
      "Do you know a craft that is not on the wall?",
      "Connaissez-vous un métier absent du mur ?",
      "هل تعرف حرفة ليست على الجدار؟",
    ),
    body: m(
      "Name it in two minutes. Or record a gesture and turn it into a lesson with us.",
      "Nommez-le en deux minutes. Ou enregistrez un geste et faites-en une leçon avec nous.",
      "سمِّها في دقيقتين. أو سجّل حركة وحوّلها معنا إلى درس.",
    ),
    name: m("Name a craft", "Nommer un métier", "سمِّ حرفة"),
    record: m("Record a gesture", "Enregistrer un geste", "سجّل حركة"),
  },
} as const;
