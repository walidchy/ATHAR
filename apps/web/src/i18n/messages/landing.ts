import { m } from "@/i18n";

export const landing = {
  hero: {
    title: m(
      "The future is built on human knowledge.",
      "L'avenir se construit sur le savoir humain.",
      "المستقبل يُبنى على المعرفة الإنسانية.",
    ),
    body: m(
      "one:{n} Moroccan craft on the wall. Watch it at work, learn the rule behind the gesture, then try it yourself at the bench.|other:{n} Moroccan crafts on one wall. Watch them at work, learn the rule behind the gesture, then try it yourself at the bench.",
      "one:{n} métier marocain sur le mur. Regardez-le à l'œuvre, comprenez la règle derrière le geste, puis essayez à l'établi.|other:{n} métiers marocains sur un même mur. Regardez-les à l'œuvre, comprenez la règle derrière le geste, puis essayez à l'établi.",
      "one:حرفة مغربية واحدة على الجدار. شاهدها أثناء العمل، وافهم القاعدة وراء الحركة، ثم جرّبها بنفسك على الطاولة.|two:حرفتان مغربيتان على جدار واحد. شاهدهما أثناء العمل، وافهم القاعدة وراء الحركة، ثم جرّبها بنفسك على الطاولة.|few:{n} حرف مغربية على جدار واحد. شاهدها أثناء العمل، وافهم القاعدة وراء الحركة، ثم جرّبها بنفسك على الطاولة.|many:{n} حرفة مغربية على جدار واحد. شاهدها أثناء العمل، وافهم القاعدة وراء الحركة، ثم جرّبها بنفسك على الطاولة.|other:{n} حرفة مغربية على جدار واحد. شاهدها أثناء العمل، وافهم القاعدة وراء الحركة، ثم جرّبها بنفسك على الطاولة.",
    ),
    // the same without the number, for what is said of ATHAR elsewhere: search results, shared links
    about: m(
      "Moroccan crafts on one wall. Watch them at work, learn the rule behind the gesture, then try it yourself at the bench.",
      "Des métiers marocains sur un même mur. Regardez-les à l'œuvre, comprenez la règle derrière le geste, puis essayez à l'établi.",
      "حرف مغربية على جدار واحد. شاهدها أثناء العمل، وافهم القاعدة وراء الحركة، ثم جرّبها بنفسك على الطاولة.",
    ),
    explore: m("Explore the crafts", "Explorer les métiers", "استكشف الحرف"),
    enter: m("Enter the workshop", "Entrer dans l'atelier", "ادخل الورشة"),
    legend: m("Each star is a craft", "Chaque étoile est un métier", "كل نجمة حرفة"),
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
    title: m(
      "A craft does not die in a day.\nIt stops being shown.",
      "Un métier ne meurt pas en un jour.\nOn cesse de le montrer.",
      "الحرفة لا تموت في يوم واحد.\nبل يتوقف أحدٌ عن إظهارها.",
    ),
    body: m(
      "A master sets down their tools, and a lifetime of gestures leaves with them. ATHAR adds what a screen can honestly add: a place where the gesture is kept, explained and practised before the first day at the bench.",
      "Un maître pose ses outils, et les gestes d'une vie partent avec lui. ATHAR ajoute ce qu'un écran peut honnêtement ajouter : un lieu où le geste est gardé, expliqué et exercé avant le premier jour à l'établi.",
      "يضع المعلّم أدواته فترحل معه حركات عمر كامل. ويضيف أثر ما تستطيع الشاشة أن تضيفه بصدق: مكاناً تُحفظ فيه الحركة وتُشرح ويُتمرَّن عليها قبل اليوم الأول في الورشة.",
    ),
    programme: m(
      "“{name}” ({operator}) lists {covered} crafts as threatened and counts {preserved} of them as passed on. {masters} masters teach there, for {apprentices} apprentices trained or in training. Figures of {date}. ATHAR is independent and only cites them.",
      "« {name} » ({operator}) recense {covered} métiers menacés et en compte {preserved} comme transmis. {masters} maîtres y enseignent, pour {apprentices} apprentis formés ou en formation. Chiffres de {date}. ATHAR est indépendant et ne fait que les citer.",
      "يحصي برنامج «{name}» ({operator}) {covered} من الحرف المهددة، ويعتبر {preserved} منها منقولة. ويدرّس فيه {masters} من المعلّمين، لفائدة {apprentices} من المتعلمين المكوَّنين أو في طور التكوين. أرقام {date}. أثر مستقل ويكتفي بالاستشهاد بها.",
    ),
    watch: m(
      "one:Watch {n} craft at work|other:Watch {n} crafts at work",
      "one:Voir {n} métier à l'œuvre|other:Voir {n} métiers à l'œuvre",
      "one:شاهد حرفة أثناء العمل|two:شاهد حرفتين أثناء العمل|few:شاهد {n} حرف أثناء العمل|many:شاهد {n} حرفة أثناء العمل|other:شاهد {n} حرفة أثناء العمل",
    ),
  },
  how: {
    title: m(
      "From one recording to a lesson you can practise",
      "D'un enregistrement à une leçon que l'on peut exercer",
      "من تسجيل واحد إلى درس يمكن التمرّن عليه",
    ),
    raw: m(
      "{raw} of the {total} stars on the wall are still raw clay. This is how one gets its glaze.",
      "{raw} des {total} étoiles du mur sont encore en terre crue. Voici comment l'une d'elles reçoit son émail.",
      "{raw} من نجوم الجدار الـ{total} ما زالت طيناً خاماً. هكذا تنال النجمة طلاءها.",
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
    s3t: m("Two people check", "Deux personnes vérifient", "شخصان يتحققان"),
    s3b: m(
      "The practitioner corrects the words and the steps. Then a reviewer answers four questions by hand: accuracy, safety, sources, respect.",
      "Le praticien corrige les paroles et les étapes. Puis un relecteur répond lui-même à quatre questions : exactitude, sécurité, sources, respect.",
      "يصحّح الحِرفيّ الكلام والخطوات. ثم يجيب مراجع بنفسه عن أربعة أسئلة: الدقة والسلامة والمصادر والاحترام.",
    ),
    s4t: m("You learn, then you try", "Vous apprenez, puis vous essayez", "تتعلّم ثم تجرّب"),
    s4b: m(
      "The lesson opens with its studio. An engine checks your work and the coach tells you why.",
      "La leçon s'ouvre avec son atelier. Un moteur vérifie votre travail et le coach vous dit pourquoi.",
      "يُفتح الدرس مع ورشته. محرّك يتحقق من عملك والمدرّب يخبرك بالسبب.",
    ),
  },
  worlds: {
    title: m("Each craft has a workshop of its own", "Chaque métier a son propre atelier", "لكل حرفة ورشتها الخاصة"),
    body: m(
      "A craft is not a playlist. Zellige is geometry, a stool is an order of assembly, a cloth is a rhythm. Each world is built around what the craft really asks of you.",
      "Un métier n'est pas une liste de vidéos. Le zellige est une géométrie, un tabouret un ordre de montage, une étoffe un rythme. Chaque monde est construit autour de ce que le métier vous demande vraiment.",
      "الحرفة ليست قائمة مقاطع. الزليج هندسة، والكرسي ترتيب تركيب، والقماش إيقاع. كل عالَم مبني حول ما تطلبه الحرفة منك حقاً.",
    ),
    all: m("See all {n} crafts in the atlas", "Voir les {n} métiers de l'atlas", "شاهد الحرف الـ{n} في الأطلس"),
  },
  bench: {
    body: m(
      "Three almonds are missing. Put them in their places.",
      "Il manque trois amandes. Posez-les à leur place.",
      "تنقص ثلاث لوزات. ضعها في أماكنها.",
    ),
    place: m("Put an almond in notch {n}", "Poser une amande dans le creux {n}", "ضع لوزة في التجويف {n}"),
    left: m(
      "one:{n} almond to go.|other:{n} almonds to go.",
      "one:Encore {n} amande.|other:Encore {n} amandes.",
      "one:بقيت لوزة واحدة.|two:بقيت لوزتان.|few:بقيت {n} لوزات.|many:بقيت {n} لوزة.|other:بقيت {n} لوزة.",
    ),
    closed: m(
      "The ring is closed. Eight fit, because each one fills an eighth of the turn: 8 × 45° = 360°.",
      "L'anneau est fermé. Huit suffisent, car chacune occupe un huitième de tour : 8 × 45° = 360°.",
      "اكتملت الحلقة. ثمانٍ تكفي، لأن كل واحدة تملأ ثُمن الدورة: 8 × 45° = 360°.",
    ),
    cta: m("Go on in the studio", "Continuer dans l'atelier", "تابع في الورشة"),
  },
  ask: {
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
