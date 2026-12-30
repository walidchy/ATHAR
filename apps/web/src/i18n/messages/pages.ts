import { m } from "@/i18n";

/** The pages that explain the project and its rules. They are rendered on the server only. */
export const pages = {
  nav: {
    project: m("About the project", "À propos du projet", "عن المشروع"),
    rules: m("Rules of the place", "Règles du lieu", "قواعد المكان"),
  },
  count: {
    lessons: m(
      "one:{n} lesson|other:{n} lessons",
      "one:{n} leçon|other:{n} leçons",
      "one:درس واحد|two:درسان|few:{n} دروس|many:{n} درساً|other:{n} درس",
    ),
    studios: m(
      "one:{n} studio|other:{n} studios",
      "one:{n} atelier|other:{n} ateliers",
      "one:ورشة واحدة|two:ورشتان|few:{n} ورشات|many:{n} ورشة|other:{n} ورشة",
    ),
  },

  about: {
    title: m("About ATHAR", "À propos d'ATHAR", "عن أثر"),
    lead: m(
      "ATHAR (أثر, a trace) writes a craft down before its last master is gone, and teaches it from what was written.",
      "ATHAR (أثر, une trace) consigne un métier avant que son dernier maître ne parte, et l'enseigne à partir de ce qui a été consigné.",
      "أثر يدوّن الحرفة قبل أن يرحل آخر معلّميها، ويعلّمها ممّا دُوِّن.",
    ),
    today: {
      title: m("What is here today", "Ce qu'on y trouve aujourd'hui", "ما يوجد هنا اليوم"),
      body: m(
        "The atlas is a wall of Moroccan crafts. Each one stands at one of four levels, and the wall shows honestly how little is recorded so far.",
        "L'atlas est un mur de métiers marocains. Chacun se tient à l'un de quatre niveaux, et le mur montre sans fard combien peu est enregistré jusqu'ici.",
        "الأطلس جدار من الحرف المغربية. كل حرفة تقف عند مستوى من أربعة، والجدار يُظهر بصدق قلّة ما سُجّل حتى الآن.",
      ),
      onTheWall: m("On the wall", "Au mur", "على الجدار"),
      stars: m(
        "The wall today: one star for each of its {n} crafts.",
        "Le mur aujourd'hui : une étoile pour chacun de ses {n} métiers.",
        "الجدار اليوم: نجمة واحدة لكل حرفة، وعددها {n}.",
      ),
      toLearn: m("To learn with", "Pour apprendre", "للتعلّم"),
    },
    sample: {
      title: m("One thing to know", "Une chose à savoir", "أمر ينبغي معرفته"),
      none: m(
        "No practitioner has been recorded for ATHAR yet.",
        "Aucun praticien n'a encore été enregistré pour ATHAR.",
        "لم يُسجَّل أي حِرفيّ لأثر بعد.",
      ),
      body: m(
        "Any recording you find here today is a sample, sent by a demonstration account to show how a recording becomes a lesson. It is marked as a sample wherever it appears.",
        "Tout enregistrement que vous trouverez ici aujourd'hui est un exemple, envoyé par un compte de démonstration pour montrer comment un enregistrement devient une leçon. Il est signalé comme exemple partout où il apparaît.",
        "كل تسجيل تجده هنا اليوم تجريبي، أرسله حساب تجريبي ليُظهر كيف يصير التسجيل درساً، وهو موسوم بذلك حيثما ظهر.",
      ),
    },
    not: {
      title: m("What ATHAR is not", "Ce qu'ATHAR n'est pas", "ما ليس أثر"),
      school: m(
        "A school that certifies. Finishing an exercise shows that you understood, not that your hand is trained.",
        "Une école qui délivre des titres. Réussir un exercice montre que vous avez compris, pas que votre main est formée.",
        "مدرسة تمنح شهادات. إتمام تمرين يدلّ على أنك فهمت، لا على أن يدك تدرّبت.",
      ),
      master: m(
        "A replacement for a master. It works beside the people who know, and sends you towards them.",
        "Un remplaçant du maître. Il travaille aux côtés de ceux qui savent, et vous envoie vers eux.",
        "بديلاً عن المعلّم. يعمل إلى جانب من يعرفون ويرسلك إليهم.",
      ),
      video: m(
        "A video site. A recording is the raw material: it becomes steps, questions and an exercise before it is called a lesson.",
        "Un site de vidéos. Un enregistrement est une matière première : il devient des étapes, des questions et un exercice avant de s'appeler leçon.",
        "موقع فيديوهات. التسجيل مادة خام: يصير خطوات وأسئلة وتمريناً قبل أن يُسمّى درساً.",
      ),
      official: m(
        "An official body. ATHAR is independent and is not affiliated with any ministry or programme it cites.",
        "Un organisme officiel. ATHAR est indépendant et n'est lié à aucun ministère ni programme qu'il cite.",
        "جهة رسمية. أثر مستقل ولا يرتبط بأي وزارة أو برنامج يستشهد به.",
      ),
    },
    who: {
      title: m("Who makes it", "Qui le fait", "من يصنعه"),
      body: m(
        "ATHAR is designed and built by {name}, in Morocco. The code is public, under the {license} licence.",
        "ATHAR est conçu et construit par {name}, au Maroc. Le code est public, sous licence {license}.",
        "أثر من تصميم وبناء {name}، في المغرب. الشيفرة علنية برخصة {license}.",
      ),
      site: m("Personal site", "Site personnel", "الموقع الشخصي"),
      code: m("The code on GitHub", "Le code sur GitHub", "الشيفرة على GitHub"),
    },
    next: {
      atlas: m("Open the atlas", "Ouvrir l'atlas", "افتح الأطلس"),
      mission: m("Read the mission", "Lire la mission", "اقرأ الرسالة"),
    },
  },

  mission: {
    title: m("The mission", "La mission", "الرسالة"),
    problem: {
      title: m("What is being lost", "Ce qui se perd", "ما الذي يضيع"),
      p1: m(
        "A craft lives in hands. When a master stops working without having taught, what those hands knew is in no book: the order of the gestures, the sound of a good cut, the mistake to avoid.",
        "Un métier vit dans des mains. Quand un maître cesse de travailler sans avoir transmis, ce que ces mains savaient n'est dans aucun livre : l'ordre des gestes, le bruit d'une bonne coupe, l'erreur à éviter.",
        "الحرفة تعيش في الأيدي. حين يتوقف معلّم عن العمل دون أن يعلّم، فما كانت تعرفه يداه ليس في أي كتاب: ترتيب الحركات، صوت القطع الجيد، الخطأ الذي يجب تجنّبه.",
      ),
      p2: m(
        "Morocco's programme “{name}” lists {covered} crafts as threatened and counts {preserved} of them as passed on so far (figures of {asOf}, sources below). ATHAR is not part of that programme. It cites its public record.",
        "Le programme marocain « {name} » recense {covered} métiers comme menacés et en compte {preserved} comme transmis à ce jour (chiffres de {asOf}, sources ci-dessous). ATHAR ne fait pas partie de ce programme. Il cite son bilan public.",
        "برنامج «{name}» المغربي يصنّف {covered} حرفة مهددة ويعتبر {preserved} منها منقولة حتى الآن (أرقام {asOf}، والمصادر أسفله). أثر ليس جزءاً من هذا البرنامج، وإنما يستشهد بحصيلته العلنية.",
      ),
      sources: m("Sources of these figures", "Sources de ces chiffres", "مصادر هذه الأرقام"),
    },
    work: {
      title: m("What ATHAR does about it", "Ce qu'ATHAR y fait", "ما يفعله أثر"),
      name: m(
        "Name. Every craft gets a place on the wall, even when nothing else is known yet.",
        "Nommer. Chaque métier reçoit une place au mur, même quand rien d'autre n'est encore connu.",
        "التسمية. لكل حرفة مكان على الجدار ولو لم يُعرف عنها شيء آخر بعد.",
      ),
      source: m(
        "Source. What is said about a craft comes with the public document it was taken from.",
        "Documenter. Ce qui est dit d'un métier vient avec le document public d'où il est tiré.",
        "التوثيق. ما يُقال عن حرفة يأتي مع الوثيقة العلنية التي أُخذ منها.",
      ),
      record: m(
        "Record. A practitioner is filmed at work, with their agreement, and a statement of who holds the rights.",
        "Enregistrer. Un praticien est filmé au travail, avec son accord, et une déclaration de qui détient les droits.",
        "التسجيل. يُصوَّر الحِرفيّ وهو يعمل، بموافقته، مع تصريح بمن يملك الحقوق.",
      ),
      teach: m(
        "Teach. The recording becomes steps, a lesson and an exercise at the bench, read by a second person before anyone learns from it.",
        "Enseigner. L'enregistrement devient des étapes, une leçon et un exercice à l'établi, relus par une deuxième personne avant que quiconque n'y apprenne.",
        "التعليم. يصير التسجيل خطوات ودرساً وتمريناً على الطاولة، يراجعها شخص ثانٍ قبل أن يتعلّم منها أحد.",
      ),
    },
    rules: {
      title: m("The rules it keeps", "Les règles qu'il tient", "القواعد التي يلتزم بها"),
      beside: m(
        "Beside masters, never in their place. The words of a master stay theirs, and are never rewritten by a machine and passed off as theirs.",
        "Aux côtés des maîtres, jamais à leur place. Les mots d'un maître restent les siens ; aucune machine ne les réécrit pour les faire passer pour siens.",
        "إلى جانب المعلّمين لا مكانهم. كلام المعلّم يبقى له، ولا تعيد آلة صياغته ثم تنسبه إليه.",
      ),
      invent: m(
        "Nothing invented. The mentor answers only from lessons and recordings that were approved, shows the passages, and says so when they are silent.",
        "Rien d'inventé. Le mentor ne répond qu'à partir de leçons et d'enregistrements validés, montre les passages, et le dit quand ils se taisent.",
        "لا شيء مختلَق. المرشد يجيب فقط من الدروس والتسجيلات المعتمدة، ويُظهر المقاطع، ويقول ذلك حين لا تجيب.",
      ),
      rights: m(
        "Rights first. Nothing is processed before the person who holds the rights has said what may be done with it.",
        "Les droits d'abord. Rien n'est traité avant que la personne qui détient les droits ait dit ce qu'on peut en faire.",
        "الحقوق أولاً. لا يُعالَج شيء قبل أن يقول صاحب الحقوق ما الذي يجوز فعله به.",
      ),
      screen: m(
        "Honest about the screen. A studio teaches geometry, order and measure. It does not make a hand safe with a blade or a kiln.",
        "Honnête sur l'écran. Un atelier enseigne la géométrie, l'ordre et la mesure. Il ne rend pas une main sûre devant une lame ou un four.",
        "الصدق في شأن الشاشة. الورشة تعلّم الهندسة والترتيب والقياس، ولا تجعل اليد آمنة أمام نصل أو فرن.",
      ),
    },
    closing: m(
      "It starts with the crafts of Morocco because that is where it was born. Nothing in how it is built belongs to one country.",
      "Il commence par les métiers du Maroc parce que c'est là qu'il est né. Rien dans sa construction n'appartient à un seul pays.",
      "يبدأ بحرف المغرب لأنه وُلد فيه. ولا شيء في بنائه يخصّ بلداً واحداً.",
    ),
    next: {
      contribute: m("Name or record a craft", "Nommer ou enregistrer un métier", "سمِّ حرفة أو سجّلها"),
      roadmap: m("See the roadmap", "Voir la feuille de route", "اطّلع على خارطة الطريق"),
    },
  },

  roadmap: {
    title: m("Roadmap", "Feuille de route", "خارطة الطريق"),
    lead: m(
      "Five levels, each resting on the one before. The first two are built and working. The third and the fourth have begun. Nothing of the last exists yet.",
      "Cinq niveaux, chacun posé sur le précédent. Les deux premiers sont construits et en service. Le troisième et le quatrième sont commencés. Rien du dernier n'existe encore.",
      "خمسة مستويات، يقوم كل منها على ما قبله. الأولان مبنيّان ويعملان. الثالث والرابع بدآ. ولا شيء من الأخير موجود بعد.",
    ),
    state: {
      built: m("Built and working", "Construit et en service", "مبنيّ ويعمل"),
      begun: m("Begun", "Commencé", "بدأ"),
      later: m("Not started", "Pas commencé", "لم يبدأ بعد"),
    },
    works: m("Works today", "En service aujourd'hui", "يعمل اليوم"),
    comes: m("Still to come", "Encore à venir", "ما سيأتي"),
    keep: {
      title: m("Keep what is known", "Garder ce qui se sait", "حفظ ما يُعرف"),
      lead: m(
        "Collect what a craft knows, put it in order, and say where every sentence comes from.",
        "Recueillir ce que sait un métier, le mettre en ordre, et dire d'où vient chaque phrase.",
        "جمع ما تعرفه الحرفة وترتيبه وذكر مصدر كل جملة.",
      ),
      atlas: m(
        "The atlas: every craft with its level, its place on the map and its public sources.",
        "L'atlas : chaque métier avec son niveau, sa place sur la carte et ses sources publiques.",
        "الأطلس: كل حرفة بمستواها ومكانها على الخريطة ومصادرها العلنية.",
      ),
      pipeline: m(
        "The path of a recording: upload, rights statement, transcript, steps, draft lesson, review, publication, withdrawal.",
        "Le chemin d'un enregistrement : envoi, déclaration de droits, transcription, étapes, brouillon de leçon, relecture, publication, retrait.",
        "مسار التسجيل: الرفع، تصريح الحقوق، النص، الخطوات، مسودة الدرس، المراجعة، النشر، السحب.",
      ),
      first: m(
        "A first recording with a practitioner. Until then the wall shows no craft as recorded.",
        "Un premier enregistrement avec un praticien. D'ici là, le mur ne montre aucun métier comme enregistré.",
        "أول تسجيل مع حِرفيّ. وإلى ذلك الحين لا يُظهر الجدار أي حرفة على أنها مسجَّلة.",
      ),
      interview: m(
        "A guide for the person who records: the questions to ask a master so that a lesson can be built from the answers.",
        "Un guide pour la personne qui enregistre : les questions à poser à un maître pour qu'une leçon puisse naître des réponses.",
        "دليل لمن يسجّل: الأسئلة التي تُطرح على المعلّم ليُبنى الدرس من أجوبته.",
      ),
      languages: m(
        "The interface in Tamazight, and Darija in transcripts.",
        "L'interface en tamazight, et la darija dans les transcriptions.",
        "الواجهة بالأمازيغية، والدارجة في نصوص التسجيلات.",
      ),
    },
    learn: {
      title: m("Learn by doing", "Apprendre en faisant", "التعلّم بالممارسة"),
      lead: m(
        "Short lessons, a mentor who shows its sources, and benches where the hand is corrected at once.",
        "Des leçons courtes, un mentor qui montre ses sources, et des établis où la main est corrigée tout de suite.",
        "دروس قصيرة، ومرشد يُظهر مصادره، وطاولات تُصحَّح فيها اليد فوراً.",
      ),
      lessons: m(
        "Lessons in English, French and Arabic, with figures to move and questions marked by the server.",
        "Des leçons en anglais, français et arabe, avec des figures à manipuler et des questions corrigées par le serveur.",
        "دروس بالإنجليزية والفرنسية والعربية، بأشكال تُحرَّك وأسئلة يصحّحها الخادم.",
      ),
      studios: m(
        "Four benches: zellige, the loom, joinery, and a bench cut from a recording. Each verdict comes from rules, not from a language model.",
        "Quatre établis : le zellige, le métier à tisser, la menuiserie, et un établi tiré d'un enregistrement. Chaque verdict vient de règles, pas d'un modèle de langage.",
        "أربع طاولات: الزليج والنول والنجارة وطاولة مأخوذة من تسجيل. كل حكم يصدر عن قواعد لا عن نموذج لغوي.",
      ),
      books: m(
        "A pattern book beside each of the first three: panels, cloths and pieces of joinery to make for practice.",
        "Un cahier de modèles à côté de chacun des trois premiers : des panneaux, des étoffes et des ouvrages de menuiserie à faire pour s'entraîner.",
        "دفتر نماذج بجانب كل من الثلاث الأولى: ألواح وأقمشة وأعمال نجارة تُنجَز للتدرّب.",
      ),
      mentor: m(
        "The mentor, which answers from approved passages and shows them.",
        "Le mentor, qui répond à partir de passages validés et les montre.",
        "المرشد الذي يجيب من مقاطع معتمدة ويُظهرها.",
      ),
      accounts: m(
        "Accounts with confirmation by e-mail, password reset, a list of devices, and export or deletion of everything kept.",
        "Des comptes avec confirmation par e-mail, réinitialisation du mot de passe, liste des appareils, et export ou suppression de tout ce qui est gardé.",
        "حسابات بتأكيد بالبريد واستعادة لكلمة المرور وقائمة بالأجهزة، مع تصدير أو حذف كل ما هو محفوظ.",
      ),
      benches: m(
        "One more bench for each craft that reaches the level “taught”.",
        "Un établi de plus pour chaque métier qui atteint le niveau « enseigné ».",
        "طاولة إضافية لكل حرفة تبلغ مستوى «يُدرَّس».",
      ),
    },
    see: {
      title: m("See the hands", "Voir les mains", "رؤية اليدين"),
      lead: m(
        "A camera that knows the tool, follows the hands, and says what a master would correct.",
        "Une caméra qui reconnaît l'outil, suit les mains, et dit ce qu'un maître corrigerait.",
        "كاميرا تتعرّف على الأداة وتتبع اليدين وتقول ما كان المعلّم سيصحّحه.",
      ),
      gestures: m(
        "Six gestures to make before the camera, or with a mouse: blows, passes, turns. The bench measures how even they are, and no picture leaves the device.",
        "Six gestes à faire devant la caméra, ou à la souris : des coups, des passages, des tours. L'établi mesure leur régularité, et aucune image ne quitte l'appareil.",
        "ست حركات تُؤدّى أمام الكاميرا أو بالفأرة: ضربات وتمريرات ودورات. تقيس الطاولة انتظامها، ولا تغادر أي صورة الجهاز.",
      ),
      hand: m(
        "At the zellige bench, a hand before the camera takes the pieces, carries them, turns them and lays them. Nothing about the hand is sent.",
        "À l'établi du zellige, une main devant la caméra prend les pièces, les porte, les tourne et les pose. Rien de la main n'est envoyé.",
        "على طاولة الزليج، تأخذ يدٌ أمام الكاميرا القطع وتحملها وتديرها وتضعها. ولا يُرسَل شيء عن اليد.",
      ),
      benches: m(
        "The hand at the loom and at the joiner's bench, as at the zellige.",
        "La main au métier à tisser et à l'établi du menuisier, comme au zellige.",
        "اليد على النول وعلى طاولة النجّار، كما على الزليج.",
      ),
      given: m(
        "A practitioner can give a gesture of their own: shown to the camera, kept as a path and never as a film, looked at by a reviewer, then followed by learners. None has been given yet, and the six gestures above keep limits of ATHAR's own.",
        "Un praticien peut donner son propre geste : montré à la caméra, gardé comme un trajet et jamais comme un film, regardé par un relecteur, puis suivi par les apprenants. Aucun n'a encore été donné, et les six gestes ci-dessus gardent des limites fixées par ATHAR.",
        "يستطيع الحِرفيّ أن يقدّم حركة من حركاته: تُعرض على الكاميرا، وتُحفظ مساراً لا فيلماً، ويراها مراجِع، ثم يتّبعها المتعلّمون. لم تُقدَّم أي حركة بعد، والحركات الست أعلاه تحتفظ بحدود وضعها أثر بنفسه.",
      ),
      tool: m(
        "The tool in the hand, recognised and named.",
        "L'outil dans la main, reconnu et nommé.",
        "الأداة في اليد، تُعرَف وتُسمّى.",
      ),
      piece: m(
        "A master's eye on a learner's real piece, from a photograph or a short film.",
        "Le regard d'un maître sur la pièce réelle d'un apprenant, à partir d'une photo ou d'un court film.",
        "نظرة معلّم إلى قطعة حقيقية صنعها متعلّم، من صورة أو فيلم قصير.",
      ),
      films: m(
        "Films of real gestures, made with the consent of the people in them, and masters who say which gesture is right.",
        "Des films de vrais gestes, tournés avec l'accord des personnes filmées, et des maîtres pour dire quel geste est juste.",
        "أفلام لحركات حقيقية صُوّرت بموافقة أصحابها، ومعلّمون يقولون أي حركة هي الصحيحة.",
      ),
    },
    meet: {
      title: m("Bring masters and learners together", "Réunir maîtres et apprentis", "جمع المعلّمين والمتعلّمين"),
      lead: m(
        "After the screen, the workshop: beside a person, for a fair pay.",
        "Après l'écran, l'atelier : auprès de quelqu'un, pour une juste rémunération.",
        "بعد الشاشة تأتي الورشة: إلى جانب إنسان، وبأجر منصف.",
      ),
      places: m(
        "A practitioner opens a place in their workshop and says on what terms. A reviewer reads it before learners do, a learner asks for it, and the practitioner answers yes or no.",
        "Un praticien ouvre une place dans son atelier et dit à quelles conditions. Un relecteur la lit avant les apprenants, un apprenant la demande, et le praticien répond par oui ou par non.",
        "يفتح حِرفيّ مكاناً في ورشته ويقول بأي شروط. يقرؤه مراجِع قبل المتعلّمين، ويطلبه متعلّم، ويجيب الحِرفيّ بنعم أو لا.",
      ),
      notebook: m(
        "A notebook the two of them keep: notes, pieces the learner made at a bench with the practitioner's remarks under them, and the sums they say were paid from hand to hand, each confirmed by the other.",
        "Un carnet que tous deux tiennent : des notes, des pièces faites à l'établi par l'apprenant avec les remarques du praticien dessous, et les sommes qu'ils disent avoir été payées de la main à la main, chacune confirmée par l'autre.",
        "دفتر يكتبه الاثنان معاً: ملاحظات، وقطع صنعها المتعلّم عند طاولة العمل وتحتها ملاحظات الحِرفيّ، والمبالغ التي يقولان إنها دُفعت يداً بيد، وكلٌّ منها يؤكّده الآخر.",
      ),
      real: m(
        "A first place opened by a person who practises a craft. Until then the list is empty, or holds samples opened from a demonstration account, which say so.",
        "Une première place ouverte par une personne qui pratique un métier. D'ici là, la liste est vide, ou contient des exemples ouverts depuis un compte de démonstration, qui le disent.",
        "أول مكان يفتحه شخص يمارس حرفة. وإلى ذلك الحين تبقى القائمة فارغة، أو فيها أمثلة فُتحت من حساب تجريبي وتقول ذلك.",
      ),
      pay: m(
        "A way to pay practitioners through ATHAR for what they pass on. Today no money goes through it.",
        "Un moyen de payer les praticiens par ATHAR pour ce qu'ils transmettent. Aujourd'hui, aucun argent ne passe par lui.",
        "وسيلة لدفع أجر الحِرفيّين عبر أثر عمّا ينقلونه. اليوم لا يمرّ عبره أي مال.",
      ),
      law: m(
        "A written agreement for the two, and these pages read by a lawyer against Moroccan law on apprenticeship.",
        "Un accord écrit pour les deux, et ces pages relues par un juriste au regard du droit marocain de l'apprentissage.",
        "اتفاق مكتوب للطرفين، ومراجعة قانونيّ لهذه الصفحات وفق القانون المغربي للتدرّج المهني.",
      ),
      young: m(
        "Places for learners under 18, once it is settled what protects them. For now a place is asked for by an adult.",
        "Des places pour les apprenants de moins de 18 ans, une fois établi ce qui les protège. Pour l'instant, une place est demandée par un adulte.",
        "أماكن للمتعلّمين دون 18 سنة، بعد تحديد ما يحميهم. حالياً لا يطلب المكان إلا راشد.",
      ),
      far: m(
        "A practitioner who follows a learner from afar, for those who live far from any workshop.",
        "Un suivi à distance par un praticien, pour celles et ceux qui vivent loin de tout atelier.",
        "متابعة عن بُعد من حِرفيّ، لمن يعيشون بعيداً عن أي ورشة.",
      ),
    },
    join: {
      title: m("Join other countries", "Rejoindre d'autres pays", "الالتقاء ببلدان أخرى"),
      lead: m(
        "The same wall for the crafts of the world, each in the languages of those who practise it.",
        "Le même mur pour les métiers du monde, chacun dans les langues de ceux qui le pratiquent.",
        "الجدار نفسه لحرف العالم، كل حرفة بلغات من يمارسونها.",
      ),
      world: m("Crafts beyond Morocco.", "Des métiers au-delà du Maroc.", "حرف من خارج المغرب."),
      words: m(
        "Collections of words and gestures in several languages, shared only as far as those who gave them allow.",
        "Des recueils de mots et de gestes en plusieurs langues, partagés seulement dans les limites fixées par ceux qui les ont donnés.",
        "مجموعات من الكلمات والحركات بلغات عدة، لا تُشارك إلا بقدر ما يسمح به من قدّموها.",
      ),
    },
    note: m(
      "The detailed list, with what is decided and what is not, is kept in the repository.",
      "La liste détaillée, avec ce qui est décidé et ce qui ne l'est pas, est tenue dans le dépôt.",
      "القائمة المفصّلة، بما تقرّر وما لم يتقرّر، محفوظة في المستودع.",
    ),
  },

  contact: {
    title: m("Contact", "Contact", "اتصل بنا"),
    lead: m(
      "One person maintains ATHAR. Write for a craft to add, a fact to correct, a recording to offer, or a problem with the site.",
      "Une seule personne maintient ATHAR. Écrivez pour un métier à ajouter, un fait à corriger, un enregistrement à proposer, ou un problème sur le site.",
      "شخص واحد يشرف على أثر. اكتب لإضافة حرفة أو تصحيح معلومة أو اقتراح تسجيل أو للإبلاغ عن مشكلة في الموقع.",
    ),
    matter: {
      answerBody: m(
        "Say what you know and how you know it: your own work, your family, a book. A person reads it, and a fact enters the atlas with its source.",
        "Dites ce que vous savez et d'où vous le savez : votre travail, votre famille, un livre. Une personne le lit, et un fait entre dans l'atlas avec sa source.",
        "قل ما تعرفه ومن أين تعرفه: عملك أو عائلتك أو كتاب. يقرؤه شخص، وتدخل المعلومة الأطلس مع مصدرها.",
      ),
      fact: m("Something to correct?", "Quelque chose à corriger ?", "هل من شيء يُصحَّح؟"),
      factBody: m(
        "Say what should change and where you know it from. A fact is added to the atlas with its public source.",
        "Dites ce qui doit changer et d'où vous le savez. Un fait entre dans l'atlas avec sa source publique.",
        "اذكر ما ينبغي تغييره ومن أين تعرفه. تُضاف المعلومة إلى الأطلس مع مصدرها العلني.",
      ),
      film: m("Do you know a film?", "Connaissez-vous un film ?", "هل تعرف فيلماً؟"),
      filmBody: m(
        "A film is shown here from where its author published it. Send its address, and say what is seen in it.",
        "Un film se lit ici depuis l'endroit où son auteur l'a publié. Envoyez son adresse, et dites ce qu'on y voit.",
        "يُعرض الفيلم هنا من حيث نشره صاحبه. أرسل عنوانه وقل ما يُرى فيه.",
      ),
      answer: m("Answer by e-mail", "Répondre par e-mail", "أجب بالبريد الإلكتروني"),
      write: m("Write by e-mail", "Écrire par e-mail", "اكتب بالبريد الإلكتروني"),
      copy: m("Copy the message", "Copier le message", "انسخ الرسالة"),
      note: m(
        "Your mail program opens with the message begun. If nothing opens, copy it and send it to {email}.",
        "Votre messagerie s'ouvre avec le message commencé. Si rien ne s'ouvre, copiez-le et envoyez-le à {email}.",
        "يُفتح برنامج بريدك والرسالة مبدوءة. إن لم يُفتح شيء فانسخها وأرسلها إلى {email}.",
      ),
      other: m(
        "Correct something else about this craft",
        "Corriger autre chose sur ce métier",
        "صحّح شيئاً آخر عن هذه الحرفة",
      ),
    },
    letter: {
      about: m("ATHAR, about {craft}", "ATHAR, au sujet de {craft}", "أثر، بخصوص {craft}"),
      filmOf: m("ATHAR, a film: {craft}", "ATHAR, un film : {craft}", "أثر، فيلم: {craft}"),
      aFilm: m("ATHAR, a film", "ATHAR, un film", "أثر، فيلم"),
      craft: m("Craft: {name}", "Métier : {name}", "الحرفة: {name}"),
      question: m("Question: {question}", "Question : {question}", "السؤال: {question}"),
      answer: m("My answer:", "Ma réponse :", "جوابي:"),
      source: m("How I know it:", "D'où je le sais :", "من أين أعرفه:"),
      change: m("What should change:", "Ce qui doit changer :", "ما ينبغي تغييره:"),
      film: m("Address of the film:", "Adresse du film :", "عنوان الفيلم:"),
      seen: m("What is seen in it:", "Ce qu'on y voit :", "ما يُرى فيه:"),
    },
    mail: {
      title: m("By e-mail", "Par e-mail", "بالبريد الإلكتروني"),
      body: m(
        "The address opens in your own mail program. There is no form here, so nothing you write passes through ATHAR.",
        "L'adresse s'ouvre dans votre propre messagerie. Il n'y a pas de formulaire ici : rien de ce que vous écrivez ne passe par ATHAR.",
        "يُفتح العنوان في برنامج بريدك. لا توجد استمارة هنا، فلا شيء ممّا تكتبه يمرّ عبر أثر.",
      ),
      write: m("Write to {name}", "Écrire à {name}", "اكتب إلى {name}"),
      copy: m("Copy the address", "Copier l'adresse", "انسخ العنوان"),
      subject: m("ATHAR", "ATHAR", "أثر"),
    },
    code: {
      title: m("Code and problems", "Code et problèmes", "الشيفرة والمشاكل"),
      body: m(
        "The code is public. A bug or an idea can be opened as an issue there.",
        "Le code est public. Un bogue ou une idée peut y être ouvert comme ticket.",
        "الشيفرة علنية. يمكن فتح بلاغ هناك عن خلل أو فكرة.",
      ),
      open: m("Open the repository", "Ouvrir le dépôt", "افتح المستودع"),
    },
    security: {
      title: m("A security problem", "Un problème de sécurité", "مشكلة أمنية"),
      body: m(
        "Report it privately by e-mail, with the steps to reproduce it. Please do not open a public issue for it.",
        "Signalez-le en privé par e-mail, avec les étapes pour le reproduire. Merci de ne pas ouvrir de ticket public.",
        "أبلغ عنها بالبريد بشكل خاص مع خطوات إعادة إنتاجها. الرجاء عدم فتح بلاغ علني.",
      ),
    },
    craft: {
      title: m("A craft that is not on the wall", "Un métier absent du mur", "حرفة ليست على الجدار"),
      body: m(
        "You do not need to write: name it, and it is read by a reviewer.",
        "Inutile d'écrire : nommez-le, et un relecteur le lira.",
        "لا حاجة إلى الكتابة: سمِّها وسيقرؤها مراجع.",
      ),
      open: m("Name a craft", "Nommer un métier", "سمِّ حرفة"),
    },
  },

  privacy: {
    title: m("Privacy", "Confidentialité", "الخصوصية"),
    lead: m(
      "What ATHAR keeps about you, why, and how to take it back.",
      "Ce qu'ATHAR garde sur vous, pourquoi, et comment le reprendre.",
      "ما يحتفظ به أثر عنك، ولماذا، وكيف تستردّه.",
    ),
    kept: {
      title: m("What is kept", "Ce qui est gardé", "ما يُحفظ"),
      account: m(
        "Your account: name, e-mail address, language, and your password as a hash that cannot be read back.",
        "Votre compte : nom, adresse e-mail, langue, et votre mot de passe sous la forme d'une empreinte qu'on ne peut pas relire.",
        "حسابك: الاسم وعنوان البريد واللغة، وكلمة مرورك في صورة بصمة لا يمكن قراءتها.",
      ),
      profile: m(
        "What you choose to add: a few lines about you, a region, interests.",
        "Ce que vous choisissez d'ajouter : quelques lignes sur vous, une région, des centres d'intérêt.",
        "ما تختار إضافته: بضعة أسطر عنك، منطقة، اهتمامات.",
      ),
      learning: m(
        "Your learning: lessons opened and finished, answers and marks, exercises at the bench, the pieces you keep and what they earned you, notes, saved items.",
        "Votre apprentissage : leçons ouvertes et terminées, réponses et résultats, exercices à l'établi, pièces gardées et ce qu'elles vous ont valu, notes personnelles, éléments enregistrés.",
        "تعلّمك: الدروس المفتوحة والمنتهية، الأجوبة والعلامات، تمارين الطاولة، القطع التي تحتفظ بها وما نلته بها، ملاحظاتك وما حفظته.",
      ),
      mentor: m(
        "Your questions to the mentor and its answers.",
        "Vos questions au mentor et ses réponses.",
        "أسئلتك للمرشد وأجوبته.",
      ),
      recordings: m(
        "Recordings you send, with the rights statement you made.",
        "Les enregistrements que vous envoyez, avec la déclaration de droits que vous avez faite.",
        "التسجيلات التي ترسلها مع تصريح الحقوق الذي قدّمته.",
      ),
      mail: m(
        "Messages sent to you, to confirm your address, to reset your password, or to say that a request for a place or its answer waits for you: the address, the subject and the date. The text of a message is erased once it is sent.",
        "Les messages qui vous sont envoyés, pour confirmer votre adresse, réinitialiser votre mot de passe, ou vous dire qu'une demande de place ou sa réponse vous attend : l'adresse, l'objet et la date. Le texte d'un message est effacé une fois envoyé.",
        "الرسائل المرسلة إليك لتأكيد عنوانك، أو استعادة كلمة مرورك، أو إخبارك بأن طلب مكان أو جوابه ينتظرك: العنوان والموضوع والتاريخ. ويُمحى نص الرسالة بعد إرسالها.",
      ),
      safety: m(
        "For safety: the devices signed in to your account, as each browser names itself, and a log of sensitive actions with the network address they came from.",
        "Pour la sécurité : les appareils connectés à votre compte, tels que chaque navigateur se nomme, et un journal des actions sensibles avec l'adresse réseau d'où elles venaient.",
        "للأمان: الأجهزة المتصلة بحسابك كما يسمّي كل متصفح نفسه، وسجلّ بالإجراءات الحساسة مع عنوان الشبكة الذي صدرت منه.",
      ),
    },
    not: {
      title: m("What is not done", "Ce qui n'est pas fait", "ما لا يُفعل"),
      body: m(
        "ATHAR carries no advertising, no audience measurement and no tracker from another company. Nothing about you is sold or handed to anyone.",
        "ATHAR ne porte ni publicité, ni mesure d'audience, ni traceur d'une autre société. Rien sur vous n'est vendu ni remis à quiconque.",
        "ليس في أثر إعلانات ولا قياس للجمهور ولا متتبّع من شركة أخرى. لا يُباع شيء عنك ولا يُسلَّم لأحد.",
      ),
    },
    camera: {
      title: m("The camera", "La caméra", "الكاميرا"),
      on: m(
        "Some exercises are done with the hand, before a camera. It goes on when you press the button for it and your browser has asked you. It goes off with the page, and by itself after two minutes in which nothing was done with it. A mouse or a finger does the same exercises without it.",
        "Certains exercices se font avec la main, devant une caméra. Elle s'allume quand vous appuyez sur son bouton et que votre navigateur vous a demandé votre accord. Elle s'éteint avec la page, et d'elle-même après deux minutes sans que rien n'ait été fait avec elle. Une souris ou un doigt font les mêmes exercices sans elle.",
        "بعض التمارين تُؤدّى باليد أمام كاميرا. تُشغَّل حين تضغط على زرّها ويطلب متصفحك موافقتك. وتنطفئ مع الصفحة، ومن تلقاء نفسها بعد دقيقتين لم يُفعَل بها فيهما شيء. وتكفي فأرة أو إصبع لأداء التمارين نفسها من دونها.",
      ),
      sent: m(
        "Its picture is read on your own device: it is not recorded and not sent. Where a gesture is measured, what is sent is the path of your hand, in numbers: where its middle was at each moment, and how large it looked. The server measures the path and forgets it; your account keeps the measures and the result. The last path stays in this browser until you start the exercise over.",
        "Son image est lue sur votre propre appareil : elle n'est ni enregistrée ni envoyée. Là où un geste est mesuré, ce qui est envoyé, c'est le trajet de votre main, en nombres : où se trouvait son milieu à chaque instant, et quelle taille elle avait à l'image. Le serveur mesure le trajet et l'oublie ; votre compte garde les mesures et le résultat. Le dernier trajet reste dans ce navigateur jusqu'à ce que vous repreniez l'exercice à zéro.",
        "تُقرأ صورتها على جهازك أنت: لا تُسجَّل ولا تُرسَل. حيث تُقاس حركة، ما يُرسَل هو مسار يدك بالأرقام: أين كان وسطها في كل لحظة، وكم بدا حجمها. يقيس الخادم المسار ثم ينساه، ويحتفظ حسابك بالقياسات والنتيجة. ويبقى آخر مسار في هذا المتصفح إلى أن تبدأ التمرين من جديد.",
      ),
      bench: m(
        "At the zellige bench the camera lets your hand take the pieces and lay them. Nothing about your hand is sent there, not even its path: the server receives the pieces as they lie, exactly as when a mouse laid them.",
        "À l'établi du zellige, la caméra permet à votre main de prendre les pièces et de les poser. Là, rien de votre main n'est envoyé, pas même son trajet : le serveur reçoit les pièces telles qu'elles sont posées, exactement comme lorsqu'une souris les a posées.",
        "على طاولة الزليج، تتيح الكاميرا ليدك أن تأخذ القطع وتضعها. وهناك لا يُرسَل شيء عن يدك، ولا حتى مسارها: يتلقّى الخادم القطع كما وُضعت، تماماً كما لو وضعتها فأرة.",
      ),
      given: m(
        "If you give a gesture of your own under “Contribute”, the path of your hand is kept with your account, with the name you chose to show beside it, or none. A reviewer sees it first, then learners do. You take it back at any moment, and can then delete it. It is in the export of your account, and goes with the account.",
        "Si vous donnez un geste sous « Contribuer », le trajet de votre main est gardé avec votre compte, avec le nom que vous avez choisi d'afficher à côté, ou sans nom. Un relecteur le voit d'abord, puis les apprenants. Vous le reprenez à tout moment, et pouvez ensuite le supprimer. Il figure dans l'export de votre compte, et disparaît avec le compte.",
        "إذا قدّمت حركة من حركاتك في «ساهم»، يُحفظ مسار يدك مع حسابك، مع الاسم الذي اخترت عرضه بجانبها أو بلا اسم. يراها مراجِع أولاً ثم المتعلّمون. تستعيدها في أي لحظة، ثم يمكنك حذفها. وهي ضمن تصدير حسابك، وتزول مع الحساب.",
      ),
    },
    beside: {
      title: m("Learning beside a practitioner", "Apprendre auprès d'un praticien", "التعلّم عند حِرفيّ"),
      place: m(
        "A place you open is kept with your account: the name you chose to show, the town, what you teach and on what terms. Once a reviewer has let it in, everybody reads it, except how to reach you. That is read by the reviewers, and by the learners you have said yes to.",
        "Une place que vous ouvrez est gardée avec votre compte : le nom que vous avez choisi d'afficher, la ville, ce que vous enseignez et à quelles conditions. Une fois acceptée par un relecteur, tout le monde la lit, sauf le moyen de vous joindre. Celui-ci est lu par les relecteurs, et par les apprenants à qui vous avez dit oui.",
        "المكان الذي تفتحه يُحفظ مع حسابك: الاسم الذي اخترت عرضه، والمدينة، وما تعلّمه وبأي شروط. بعد أن يقبله مراجِع يقرؤه الجميع، ما عدا طريقة الاتصال بك. هذه يقرؤها المراجعون، والمتعلّمون الذين قلت لهم نعم.",
      ),
      request: m(
        "A request you send is read, with your name, by the practitioner it is sent to. How to reach you is shown to that person once they have said yes, and not before. You state that you are 18 or older: ATHAR cannot check it, and keeps your answer.",
        "Une demande que vous envoyez est lue, avec votre nom, par le praticien à qui elle est adressée. Le moyen de vous joindre n'est montré à cette personne qu'une fois qu'elle a dit oui. Vous déclarez avoir 18 ans ou plus : ATHAR ne peut pas le vérifier, et garde votre réponse.",
        "الطلب الذي ترسله يقرؤه، مع اسمك، الحِرفيّ الموجَّه إليه. طريقة الاتصال بك لا تُعرض على هذا الشخص إلا بعد أن يقول نعم. تصرّح بأن عمرك 18 سنة أو أكثر: لا يستطيع أثر التحقق من ذلك، ويحتفظ بجوابك.",
      ),
      notebook: m(
        "A notebook is read by the two people who keep it: no page shows it to anybody else, reviewers included. It holds your notes, the pieces you chose to show, and the sums the two of you wrote down. No money goes through ATHAR, and it keeps no card or bank detail. If either of you deletes their account, the notebook is erased with it.",
        "Un carnet est lu par les deux personnes qui le tiennent : aucune page ne le montre à quelqu'un d'autre, relecteurs compris. Il contient vos notes, les pièces que vous avez choisi de montrer, et les sommes que vous avez notées tous les deux. Aucun argent ne passe par ATHAR, qui ne garde aucune donnée de carte ou de banque. Si l'un de vous deux supprime son compte, le carnet est effacé avec lui.",
        "الدفتر يقرؤه الشخصان اللذان يكتبانه: لا تعرضه أي صفحة على غيرهما، ولا على المراجعين. فيه ملاحظاتك، والقطع التي اخترت عرضها، والمبالغ التي دوّنتماها. لا يمرّ أي مال عبر أثر، ولا يحتفظ بأي معطيات بطاقة أو حساب بنكي. إذا حذف أحدكما حسابه مُحي الدفتر معه.",
      ),
      report: m(
        "A report you send about a place is read by the reviewers, with your name. The practitioner is not told who wrote it.",
        "Un signalement que vous envoyez au sujet d'une place est lu par les relecteurs, avec votre nom. Le praticien ne sait pas qui l'a écrit.",
        "التبليغ الذي ترسله عن مكان يقرؤه المراجعون مع اسمك. ولا يُخبَر الحِرفيّ بمن كتبه.",
      ),
    },
    films: {
      title: m("Films from YouTube", "Les films de YouTube", "أفلام يوتيوب"),
      service: m(
        "ATHAR uses YouTube API Services to know the title and the length of the films beside its crafts, and shows them in YouTube's own player. Opening a page asks YouTube for nothing: the pictures come from this server. ATHAR never asks for your YouTube account, and learns nothing about you from YouTube.",
        "ATHAR utilise les services API de YouTube (YouTube API Services) pour connaître le titre et la durée des films placés près de ses métiers, et les montre dans le lecteur de YouTube. Ouvrir une page ne demande rien à YouTube : les images viennent de ce serveur. ATHAR ne demande jamais votre compte YouTube et n'apprend rien sur vous par YouTube.",
        "يستعمل أثر خدمات واجهة يوتيوب البرمجية (YouTube API Services) لمعرفة عناوين الأفلام الموضوعة بجانب حرفه ومدتها، ويعرضها بمشغّل يوتيوب نفسه. فتح الصفحة لا يطلب من يوتيوب شيئاً: الصور تأتي من هذا الخادم. لا يطلب أثر حسابك على يوتيوب أبداً، ولا يعرف عنك شيئاً من يوتيوب.",
      ),
      play: m(
        "When you press play, YouTube's player opens in what YouTube calls its privacy-enhanced mode. From then on Google receives what any site you visit receives, your network address among it, and may keep cookies in your browser. Its own policy says what it does with them.",
        "Quand vous lancez la lecture, le lecteur de YouTube s'ouvre dans ce que YouTube appelle son mode de confidentialité avancé. À partir de là, Google reçoit ce que reçoit tout site que vous visitez, dont votre adresse réseau, et peut garder des cookies dans votre navigateur. Ses propres règles disent ce qu'il en fait.",
        "حين تضغط زر التشغيل يُفتح مشغّل يوتيوب في ما يسمّيه يوتيوب وضع الخصوصية المحسَّن. منذ ذلك الحين تتلقّى غوغل ما يتلقّاه أي موقع تزوره، ومنه عنوان شبكتك، وقد تحتفظ بملفات تعريف في متصفحك. وسياستها تبيّن ما تفعله بذلك.",
      ),
      google: m("Google's privacy policy", "Les règles de confidentialité de Google", "سياسة خصوصية غوغل"),
    },
    cookies: {
      title: m("Cookies", "Cookies", "ملفات تعريف الارتباط"),
      body: m(
        "Three, none of them used to follow you: one keeps you signed in and cannot be read by scripts, one remembers your language, one remembers light or dark.",
        "Trois, dont aucun ne sert à vous suivre : l'un vous garde connecté et reste illisible pour les scripts, un autre retient votre langue, le dernier retient clair ou sombre.",
        "ثلاثة، لا يُستعمل أيّ منها لتتبّعك: واحد يُبقيك متصلاً ولا تستطيع السكربتات قراءته، وآخر يتذكّر لغتك، وثالث يتذكّر الفاتح أو الداكن.",
      ),
    },
    models: {
      title: m("The mentor and language models", "Le mentor et les modèles de langue", "المرشد والنماذج اللغوية"),
      off: m(
        "No language model is connected to this installation. The mentor quotes the lessons word for word, and nothing you ask it leaves this server.",
        "Aucun modèle de langue n'est relié à cette installation. Le mentor cite les leçons mot pour mot, et rien de ce que vous lui demandez ne quitte ce serveur.",
        "لا نموذج لغوي مرتبط بهذه النسخة. المرشد يقتبس الدروس حرفياً، ولا يغادر هذا الخادم شيء ممّا تسأله عنه.",
      ),
      on: m(
        "A language model is connected to this installation. Your question and the passages found for it are sent to it to word the answer, and only while you allow it in your profile. Turn it off there and the mentor quotes the passages instead.",
        "Un modèle de langue est relié à cette installation. Votre question et les passages trouvés lui sont envoyés pour rédiger la réponse, et seulement tant que vous l'autorisez dans votre profil. Désactivez-le là-bas et le mentor citera les passages à la place.",
        "نموذج لغوي مرتبط بهذه النسخة. يُرسَل إليه سؤالك والمقاطع التي وُجدت ليصوغ الجواب، وفقط ما دمت تسمح بذلك في ملفك. أوقفه هناك فيقتبس المرشد المقاطع بدلاً من ذلك.",
      ),
      unknown: m(
        "The server could not be reached to say whether a language model is connected to this installation. Your profile shows it next to the mentor's switch.",
        "Le serveur n'a pas pu être joint pour dire si un modèle de langue est relié à cette installation. Votre profil l'indique à côté du réglage du mentor.",
        "تعذّر الوصول إلى الخادم لمعرفة هل يرتبط نموذج لغوي بهذه النسخة. ملفك يبيّن ذلك بجانب خيار المرشد.",
      ),
      training: m(
        "ATHAR trains no model. Your profile records your answer to that question, which is no unless you change it, so that it is already written down if this ever changes.",
        "ATHAR n'entraîne aucun modèle. Votre profil consigne votre réponse à cette question, qui est non tant que vous ne la changez pas, pour qu'elle soit déjà écrite si cela venait à changer.",
        "أثر لا يدرّب أي نموذج. ملفك يسجّل جوابك عن هذا السؤال، وهو لا ما لم تغيّره، حتى يكون مدوَّناً إن تغيّر ذلك يوماً.",
      ),
    },
    yours: {
      title: m("What you can do", "Ce que vous pouvez faire", "ما تستطيع فعله"),
      body: m(
        "From “Profile and privacy” you can read and correct what you gave, download everything kept about you in one file, close any device, and delete your account. Deleting it removes your recordings with their files.",
        "Depuis « Profil et confidentialité », vous pouvez lire et corriger ce que vous avez donné, télécharger en un fichier tout ce qui est gardé sur vous, fermer n'importe quel appareil, et supprimer votre compte. Le supprimer retire vos enregistrements avec leurs fichiers.",
        "من «الملف والخصوصية» تستطيع قراءة ما قدّمته وتصحيحه، وتنزيل كل ما يُحفظ عنك في ملف واحد، وإغلاق أي جهاز، وحذف حسابك. حذفه يزيل تسجيلاتك مع ملفاتها.",
      ),
      open: m("Open profile and privacy", "Ouvrir profil et confidentialité", "افتح الملف والخصوصية"),
    },
    law: {
      title: m("Who answers, and under what law", "Qui répond, et sous quelle loi", "من المسؤول، وبأي قانون"),
      body: m(
        "{name} is responsible for this installation of ATHAR and answers at the address on the contact page. This notice was written with Morocco's Law 09-08 on personal data in mind. It has not been reviewed by a lawyer and does not claim compliance with that law or with any other.",
        "{name} est responsable de cette installation d'ATHAR et répond à l'adresse de la page de contact. Cette notice a été rédigée en pensant à la loi marocaine 09-08 sur les données personnelles. Elle n'a pas été relue par un juriste et ne prétend à aucune conformité, ni à cette loi ni à une autre.",
        "تقع مسؤولية هذه النسخة من أثر على {name}، والجواب يأتي من العنوان الوارد في صفحة الاتصال. كُتب هذا الإشعار مع استحضار القانون المغربي 09-08 المتعلق بالمعطيات الشخصية. لم يراجعه رجل قانون، ولا يدّعي المطابقة لذلك القانون ولا لغيره.",
      ),
    },
  },

  terms: {
    title: m("Terms of use", "Conditions d'utilisation", "شروط الاستعمال"),
    lead: m(
      "The few rules of the place, in plain words. They have not been reviewed by a lawyer.",
      "Les quelques règles du lieu, en mots simples. Elles n'ont pas été relues par un juriste.",
      "القواعد القليلة للمكان بكلمات بسيطة. لم يراجعها رجل قانون.",
    ),
    use: {
      title: m("What ATHAR is for", "À quoi sert ATHAR", "لأي غرض وُجد أثر"),
      body: m(
        "Learning about crafts and helping to record them. It is free, and it is offered as it is, without a promise that it is always available or free of mistakes. If you find one, say so.",
        "Apprendre sur les métiers et aider à les enregistrer. C'est gratuit, et proposé tel quel, sans promesse d'être toujours disponible ni exempt d'erreurs. Si vous en trouvez une, dites-le.",
        "التعلّم عن الحرف والمساعدة على تسجيلها. هو مجاني ويُقدَّم كما هو، دون وعد بأن يكون متاحاً دائماً أو خالياً من الأخطاء. إن وجدت خطأ فأخبرنا.",
      ),
    },
    safety: {
      title: m("What a screen cannot teach", "Ce qu'un écran ne peut pas enseigner", "ما لا تعلّمه الشاشة"),
      body: m(
        "The studios teach geometry, order and measure. They do not train a hand, and they do not make anyone safe with a saw, a chisel, a kiln or a dye bath. Finishing an exercise, a lesson or a path here is not a professional qualification and proves no skill with real tools. Learn those from a master, with the protection the work requires.",
        "Les ateliers enseignent la géométrie, l'ordre et la mesure. Ils n'entraînent pas une main, et ne rendent personne sûr devant une scie, un ciseau, un four ou un bain de teinture. Terminer ici un exercice, une leçon ou un parcours n'est pas une qualification professionnelle et ne prouve aucune maîtrise des vrais outils. Apprenez-les auprès d'un maître, avec les protections que le travail exige.",
        "الورشات تعلّم الهندسة والترتيب والقياس. لا تدرّب اليد، ولا تجعل أحداً آمناً أمام منشار أو إزميل أو فرن أو حوض صباغة. إتمام تمرين أو درس أو مسار هنا ليس مؤهّلاً مهنياً ولا يثبت أي مهارة بالأدوات الحقيقية. تعلّمها عند معلّم، مع الوقاية التي يتطلّبها العمل.",
      ),
    },
    films: {
      title: m("The films", "Les films", "الأفلام"),
      body: m(
        "The films beside the crafts belong to those who published them on YouTube, and play in YouTube's own player. By playing one here you also agree to YouTube's Terms of Service.",
        "Les films placés près des métiers appartiennent à ceux qui les ont publiés sur YouTube, et se lisent dans le lecteur de YouTube. En lançant un film ici, vous acceptez aussi les conditions d'utilisation de YouTube.",
        "الأفلام الموضوعة بجانب الحرف ملك لمن نشروها على يوتيوب، وتُعرض بمشغّل يوتيوب نفسه. بتشغيل فيلم هنا فإنك تقبل أيضاً شروط خدمة يوتيوب.",
      ),
      youtube: m("YouTube's Terms of Service", "Les conditions d'utilisation de YouTube", "شروط خدمة يوتيوب"),
    },
    account: {
      title: m("Your account", "Votre compte", "حسابك"),
      body: m(
        "One account for one person, with your own details. Keep your password to yourself. You can delete the account at any time from your profile.",
        "Un compte pour une personne, avec vos propres informations. Gardez votre mot de passe pour vous. Vous pouvez supprimer le compte à tout moment depuis votre profil.",
        "حساب واحد لشخص واحد، ببياناتك أنت. احتفظ بكلمة مرورك لنفسك. تستطيع حذف الحساب في أي وقت من ملفك.",
      ),
    },
    yours: {
      title: m("What you send", "Ce que vous envoyez", "ما ترسله"),
      body: m(
        "What you send stays yours. A recording is accepted only with the statement described under “Content and rights”, and you can withdraw it. Send only what is yours to send, or what its owner allowed you to send.",
        "Ce que vous envoyez reste à vous. Un enregistrement n'est accepté qu'avec la déclaration décrite dans « Contenus et droits », et vous pouvez le retirer. N'envoyez que ce qui vous appartient, ou ce que son détenteur vous a permis d'envoyer.",
        "ما ترسله يبقى لك. لا يُقبل تسجيل إلا مع التصريح الموصوف في «المحتوى والحقوق»، وتستطيع سحبه. أرسل فقط ما هو لك، أو ما أذن لك صاحبه بإرساله.",
      ),
    },
    conduct: {
      title: m("What is not accepted", "Ce qui n'est pas accepté", "ما لا يُقبل"),
      body: m(
        "Trying to break the site, to overload it, to copy it in bulk, or to reach another person's account. Putting on a public portfolio what is not your own work.",
        "Tenter de casser le site, de le surcharger, de le copier en masse, ou d'atteindre le compte d'une autre personne. Mettre dans un portfolio public ce qui n'est pas votre propre travail.",
        "محاولة تعطيل الموقع أو إثقاله أو نسخه بالجملة أو الوصول إلى حساب شخص آخر. ووضع ما ليس من عملك في ملف أعمال علني.",
      ),
    },
    code: {
      title: m("The code", "Le code", "الشيفرة"),
      body: m(
        "The software is public under the {license} licence. That licence covers the code. It does not cover the recordings, which belong to the people who made them.",
        "Le logiciel est public sous licence {license}. Cette licence couvre le code. Elle ne couvre pas les enregistrements, qui appartiennent à ceux qui les ont faits.",
        "البرنامج علني برخصة {license}. هذه الرخصة تشمل الشيفرة ولا تشمل التسجيلات، فهي ملك من أنجزوها.",
      ),
    },
  },

  content: {
    title: m("Content and rights", "Contenus et droits", "المحتوى والحقوق"),
    lead: m(
      "Where the knowledge on ATHAR comes from, and what must be true before it appears.",
      "D'où vient le savoir présenté sur ATHAR, et ce qui doit être vrai avant qu'il n'apparaisse.",
      "من أين تأتي المعرفة في أثر، وما الذي يجب أن يصحّ قبل أن تظهر.",
    ),
    kinds: {
      title: m("Four kinds of content", "Quatre sortes de contenus", "أربعة أنواع من المحتوى"),
      atlas: m(
        "Facts in the atlas, each with the public document it comes from.",
        "Les faits de l'atlas, chacun avec le document public d'où il vient.",
        "حقائق الأطلس، وكلٌّ منها مع الوثيقة العلنية التي جاءت منها.",
      ),
      editorial: m(
        "Lessons written for ATHAR from sources that are cited at the foot of each one.",
        "Des leçons écrites pour ATHAR à partir de sources citées au bas de chacune.",
        "دروس كُتبت لأثر من مصادر مذكورة في أسفل كل درس.",
      ),
      recordings: m(
        "Recordings of practitioners, and the lessons built from them.",
        "Des enregistrements de praticiens, et les leçons construites à partir d'eux.",
        "تسجيلات لحِرفيين، والدروس المبنية منها.",
      ),
      films: m(
        "Films that others published on YouTube, chosen by a person and shown in YouTube's own player with the name of who published them.",
        "Des films que d'autres ont publiés sur YouTube, choisis par une personne et montrés dans le lecteur de YouTube avec le nom de qui les a publiés.",
        "أفلام نشرها آخرون على يوتيوب، اختارها شخص وتُعرض بمشغّل يوتيوب نفسه مع اسم من نشرها.",
      ),
    },
    statement: {
      title: m("Before a recording is touched", "Avant de toucher à un enregistrement", "قبل أن يُمسّ التسجيل"),
      body: m(
        "The person who sends it states who holds the rights and that the people who appear in it agreed. Then they allow, one by one, what may be done: making the transcript and the steps, publishing a lesson, and use for training a model, which is refused unless they tick it. The server checks this statement itself and refuses to process a recording without it.",
        "La personne qui l'envoie déclare qui détient les droits et que les personnes qui y apparaissent ont donné leur accord. Puis elle autorise, point par point, ce qu'on peut en faire : établir la transcription et les étapes, publier une leçon, et l'usage pour entraîner un modèle, refusé sauf si elle le coche. Le serveur vérifie lui-même cette déclaration et refuse de traiter un enregistrement qui n'en a pas.",
        "من يرسله يصرّح بمن يملك الحقوق وبأن الظاهرين فيه وافقوا. ثم يأذن، بنداً بنداً، بما يجوز فعله: إعداد النص والخطوات، ونشر درس، والاستعمال لتدريب نموذج، وهو مرفوض ما لم يُؤشَّر عليه. الخادم يتحقق بنفسه من هذا التصريح ويرفض معالجة تسجيل بدونه.",
      ),
    },
    status: {
      title: m("What each source is allowed", "Ce que chaque source autorise", "ما يُسمح به لكل مصدر"),
      body: m(
        "Every source carries one of seven statuses. The server reads it before doing anything.",
        "Chaque source porte l'un de sept statuts. Le serveur le lit avant de faire quoi que ce soit.",
        "لكل مصدر حالة من سبع. الخادم يقرؤها قبل أن يفعل أي شيء.",
      ),
      name: {
        EMBED_ONLY: m("Shown only", "Montrée seulement", "للعرض فقط"),
        AUTHORIZED_TRANSCRIPT: m("Transcript allowed", "Transcription autorisée", "النص مأذون به"),
        AUTHORIZED_PROCESSING: m("Processing allowed", "Traitement autorisé", "المعالجة مأذون بها"),
        AUTHORIZED_TRAINING: m("Training allowed", "Entraînement autorisé", "التدريب مأذون به"),
        PUBLIC_DOMAIN: m("Public domain", "Domaine public", "الملك العام"),
        REVIEW_REQUIRED: m("Waiting for review", "En attente d'examen", "في انتظار المراجعة"),
        RESTRICTED: m("Kept out", "Écartée", "مُستبعَد"),
      },
      says: {
        EMBED_ONLY: m(
          "A public page or video, linked or shown through its own platform's player. It is never downloaded and never transcribed.",
          "Une page ou une vidéo publique, liée ou montrée par le lecteur de sa propre plateforme. Jamais téléchargée, jamais transcrite.",
          "صفحة أو فيديو علني، يُربَط به أو يُعرض بمشغّل منصته نفسها. لا يُنزَّل أبداً ولا يُفرَّغ نصاً.",
        ),
        AUTHORIZED_TRANSCRIPT: m(
          "A transcript supplied by its author may be read and turned into steps. The film itself is not processed.",
          "Une transcription fournie par son auteur peut être lue et transformée en étapes. Le film lui-même n'est pas traité.",
          "نصّ قدّمه صاحبه يجوز أن يُقرأ ويُحوَّل إلى خطوات. أما الفيلم نفسه فلا يُعالَج.",
        ),
        AUTHORIZED_PROCESSING: m(
          "The film may be processed: a copy for playback, speech to text, still frames, steps.",
          "Le film peut être traité : copie de lecture, parole vers texte, images fixes, étapes.",
          "يجوز أن يُعالَج الفيلم: نسخة للعرض، تحويل الكلام إلى نص، صور ثابتة، خطوات.",
        ),
        AUTHORIZED_TRAINING: m(
          "As above, and the holder also allowed use for training a model. ATHAR trains none today.",
          "Comme ci-dessus, et le détenteur a aussi autorisé l'usage pour entraîner un modèle. ATHAR n'en entraîne aucun aujourd'hui.",
          "كما سبق، وقد أذن صاحب الحقوق أيضاً بالاستعمال لتدريب نموذج. أثر لا يدرّب أي نموذج اليوم.",
        ),
        PUBLIC_DOMAIN: m(
          "No one holds exclusive rights any more. It may be processed.",
          "Plus personne ne détient de droits exclusifs. La source peut être traitée.",
          "لم يعد لأحد حقوق حصرية عليه. يجوز أن يُعالَج.",
        ),
        REVIEW_REQUIRED: m(
          "Nothing is done and nothing is shown until a person has looked at it.",
          "Rien n'est fait et rien n'est montré tant qu'une personne ne l'a pas examinée.",
          "لا يُفعل شيء ولا يُعرض شيء حتى ينظر فيه شخص.",
        ),
        RESTRICTED: m(
          "Nothing is done with it and it is never shown. A withdrawn recording ends here.",
          "Rien n'en est fait et elle n'est jamais montrée. Un enregistrement retiré finit ici.",
          "لا يُفعل به شيء ولا يُعرض أبداً. التسجيل المسحوب ينتهي هنا.",
        ),
      },
    },
    review: {
      title: m("Read by a second person", "Relu par une deuxième personne", "يراجعه شخص ثانٍ"),
      body: m(
        "A lesson built from a recording is a draft until a reviewer has answered four questions about it: is it accurate, is it safe, are its sources named, is it respectful of the people and the craft. Nobody reviews their own recording.",
        "Une leçon tirée d'un enregistrement reste un brouillon tant qu'un relecteur n'a pas répondu à quatre questions : est-elle exacte, est-elle sûre, ses sources sont-elles nommées, respecte-t-elle les personnes et le métier. Personne ne relit son propre enregistrement.",
        "الدرس المبني من تسجيل يبقى مسودة حتى يجيب مراجع عن أربعة أسئلة: هل هو دقيق، هل هو آمن، هل مصادره مذكورة، هل يحترم الأشخاص والحرفة. لا أحد يراجع تسجيله بنفسه.",
      ),
    },
    refused: {
      title: m("What ATHAR refuses", "Ce qu'ATHAR refuse", "ما يرفضه أثر"),
      download: m(
        "Downloading or scraping someone else's video, or taking a transcript against a platform's terms.",
        "Télécharger ou aspirer la vidéo d'autrui, ou prendre une transcription contre les conditions d'une plateforme.",
        "تنزيل فيديو الغير أو سحبه، أو أخذ نص بما يخالف شروط منصة.",
      ),
      invent: m(
        "A quotation, a source or a transcript that was made up.",
        "Une citation, une source ou une transcription inventée.",
        "اقتباس أو مصدر أو نص مختلَق.",
      ),
      voice: m(
        "Text written by a model and presented as a master's words.",
        "Un texte écrit par un modèle et présenté comme la parole d'un maître.",
        "نص كتبه نموذج ويُقدَّم على أنه كلام معلّم.",
      ),
      safety: m(
        "A safety instruction that comes from a model and from no source.",
        "Une consigne de sécurité qui vient d'un modèle et d'aucune source.",
        "تعليمة سلامة مصدرها نموذج لا مرجع لها.",
      ),
      place: m(
        "A practitioner's home address or any place they did not choose to give.",
        "L'adresse personnelle d'un praticien, ou tout lieu qu'il n'a pas choisi de donner.",
        "عنوان منزل حِرفيّ أو أي مكان لم يختر أن يذكره.",
      ),
    },
    withdraw: {
      title: m("Taking it back", "Le reprendre", "استرداده"),
      recording: m(
        "The person who sent a recording can withdraw it from “My recordings”. Its lesson and its bench leave the site, the mentor stops quoting it, and its files, its transcript and its steps are erased. Deleting it afterwards removes the record itself.",
        "La personne qui a envoyé un enregistrement peut le retirer depuis « Mes enregistrements ». Sa leçon et son établi quittent le site, le mentor cesse de le citer, et ses fichiers, sa transcription et ses étapes sont effacés. Le supprimer ensuite retire la fiche elle-même.",
        "من أرسل تسجيلاً يستطيع سحبه من «تسجيلاتي». يغادر درسه وطاولته الموقع، ويكفّ المرشد عن الاقتباس منه، وتُمحى ملفاته ونصّه وخطواته. وحذفه بعد ذلك يزيل السجلّ نفسه.",
      ),
      film: m(
        "A film that its author takes off YouTube, or closes to other sites, no longer plays here, and leaves its craft's page the next time ATHAR asks YouTube about it. If a film is yours and you do not want it here, write to us.",
        "Un film que son auteur retire de YouTube, ou ferme aux autres sites, ne se lit plus ici, et quitte la page de son métier la prochaine fois qu'ATHAR interroge YouTube à son sujet. Si un film est à vous et que vous ne le voulez pas ici, écrivez-nous.",
        "الفيلم الذي يحذفه صاحبه من يوتيوب أو يمنع عرضه في مواقع أخرى لا يعود قابلاً للتشغيل هنا، ويغادر صفحة حرفته في المرة التالية التي يسأل فيها أثر يوتيوب عنه. إن كان الفيلم لك ولا تريده هنا فاكتب إلينا.",
      ),
      report: m(
        "To report content that should not be here, write to the address on the contact page.",
        "Pour signaler un contenu qui ne devrait pas être ici, écrivez à l'adresse de la page de contact.",
        "للإبلاغ عن محتوى لا ينبغي أن يكون هنا، اكتب إلى العنوان الوارد في صفحة الاتصال.",
      ),
    },
  },
  accessibility: {
    title: m("Accessibility", "Accessibilité", "إمكانية الوصول"),
    lead: m(
      "What was built so that everyone can use ATHAR, how it was checked, and what is not right yet.",
      "Ce qui a été construit pour que chacun puisse utiliser ATHAR, comment cela a été vérifié, et ce qui n'est pas encore au point.",
      "ما بُني ليستطيع الجميع استعمال أثر، وكيف جرى التحقق منه، وما لم يستقم بعد.",
    ),
    built: {
      title: m("What is in place", "Ce qui est en place", "ما هو قائم"),
      keyboard: m(
        "Every page can be used with the keyboard alone. The first press of Tab offers a link straight to the content, and the focus always shows.",
        "Chaque page s'utilise au clavier seul. Le premier appui sur Tab propose un lien direct vers le contenu, et le focus se voit toujours.",
        "كل صفحة تُستعمل بلوحة المفاتيح وحدها. أول ضغطة على Tab تعرض رابطاً مباشراً إلى المحتوى، والتركيز ظاهر دائماً.",
      ),
      benches: m(
        "At the benches, whatever is laid or moved with a pointer can also be laid or moved with buttons or keys, and the 3D view of the joinery can be changed for a flat drawing.",
        "Aux établis, tout ce qui se pose ou se déplace au pointeur peut aussi l'être avec des boutons ou des touches, et la vue 3D de la menuiserie peut être remplacée par un dessin à plat.",
        "على الطاولات، كل ما يوضع أو يُحرَّك بالمؤشّر يمكن وضعه أو تحريكه أيضاً بأزرار أو مفاتيح، ويمكن استبدال مشهد النجارة الثلاثي الأبعاد برسم مسطّح.",
      ),
      hand: m(
        "At the zellige bench, a hand before a camera is one more way to take the pieces and lay them. It replaces nothing: the pointer and the keys do all that it does.",
        "À l'établi du zellige, une main devant une caméra est une façon de plus de prendre les pièces et de les poser. Elle ne remplace rien : le pointeur et les touches font tout ce qu'elle fait.",
        "على طاولة الزليج، اليد أمام الكاميرا طريقة إضافية لأخذ القطع ووضعها. وهي لا تعوّض شيئاً: المؤشّر والمفاتيح يفعلان كل ما تفعله.",
      ),
      words: m(
        "Three languages, with Arabic set from right to left. The text can be enlarged to twice its size: the page folds instead of scrolling sideways.",
        "Trois langues, l'arabe étant composé de droite à gauche. Le texte peut être agrandi au double : la page se replie au lieu de défiler sur le côté.",
        "ثلاث لغات، والعربية تُكتب من اليمين إلى اليسار. يمكن تكبير النص إلى ضعفه: تنطوي الصفحة بدل أن تنزلق جانبياً.",
      ),
      colour: m(
        "Colour never carries a meaning alone: the level of a craft is also a shape, an error is also a sentence. The contrast of the light and dark themes was measured.",
        "La couleur ne porte jamais seule un sens : le niveau d'un métier est aussi une forme, une erreur est aussi une phrase. Le contraste des thèmes clair et sombre a été mesuré.",
        "اللون لا يحمل المعنى وحده أبداً: مستوى الحرفة شكل أيضاً، والخطأ جملة أيضاً. وقد قيس تباين النمطين الفاتح والداكن.",
      ),
      motion: m(
        "Movement is short, and stops when your system asks for less of it.",
        "Les mouvements sont brefs, et s'arrêtent quand votre système en demande moins.",
        "الحركة قصيرة، وتتوقف حين يطلب نظامك تقليلها.",
      ),
      forms: m(
        "Every field has a name. A form that cannot be sent says why in words, and takes you to the first thing to change.",
        "Chaque champ a un nom. Un formulaire qui ne peut pas être envoyé dit pourquoi en mots, et vous mène à la première chose à changer.",
        "لكل حقل اسم. والاستمارة التي يتعذّر إرسالها تقول السبب بالكلمات وتنقلك إلى أول ما ينبغي تغييره.",
      ),
      transcript: m(
        "A recording made for ATHAR comes with its transcript, and each sentence leads to its moment.",
        "Un enregistrement fait pour ATHAR est accompagné de sa transcription, et chaque phrase mène à son moment.",
        "كل تسجيل أُنجز لأثر يرافقه نصّه، وكل جملة تنقل إلى لحظتها.",
      ),
    },
    key: {
      title: m("The keys", "Les touches", "المفاتيح"),
      next: m("Next link, button or field", "Lien, bouton ou champ suivant", "الرابط أو الزر أو الحقل التالي"),
      previous: m("The one before", "Le précédent", "السابق"),
      open: m("Open the link, press the button", "Ouvrir le lien, appuyer sur le bouton", "فتح الرابط أو ضغط الزر"),
      inside: m(
        "Move inside a menu, a row of tabs, a row of colours, or your wall",
        "Se déplacer dans un menu, des onglets, une rangée de couleurs, ou votre mur",
        "التنقّل داخل قائمة أو تبويبات أو صف ألوان أو جدارك",
      ),
      close: m("Close the menu or the question", "Fermer le menu ou la question", "إغلاق القائمة أو السؤال"),
      everywhere: m("On every page", "Sur chaque page", "في كل صفحة"),
      studio: m("In every studio", "Dans chaque atelier", "في كل ورشة"),
      zellige: m("At the zellige bench", "À l'établi du zellige", "على طاولة الزليج"),
      loom: m("At the loom", "Au métier à tisser", "على المنسج"),
      player: m("While a recording plays", "Pendant un enregistrement", "أثناء تشغيل تسجيل"),
    },
    checked: {
      title: m("How it was checked", "Comment cela a été vérifié", "كيف جرى التحقق"),
      sweep: m(
        "Every page was loaded in the three languages and both themes, at the size of a phone, a desktop and a very wide screen. A script looked for missing names and labels, weak contrast, small targets and headings out of order.",
        "Chaque page a été chargée dans les trois langues et les deux thèmes, à la taille d'un téléphone, d'un ordinateur et d'un très grand écran. Un script a cherché les noms et étiquettes manquants, les contrastes faibles, les cibles trop petites et les titres en désordre.",
        "حُمّلت كل صفحة باللغات الثلاث وبالنمطين، بمقاس هاتف وحاسوب وشاشة عريضة جداً. وبحث سكربت عن الأسماء والتسميات الناقصة والتباين الضعيف والأهداف الصغيرة والعناوين غير المرتبة.",
      ),
      hands: m(
        "Whenever the code changes, a test finishes an exercise at each kind of bench with the keyboard alone.",
        "À chaque changement du code, un test termine un exercice à chaque sorte d'établi au clavier seul.",
        "كلما تغيّرت الشيفرة، يُنهي اختبار تمريناً على كل نوع من الطاولات بلوحة المفاتيح وحدها.",
      ),
      target: m(
        "The target is WCAG 2.2, level AA.",
        "La cible est WCAG 2.2, niveau AA.",
        "الهدف هو WCAG 2.2 بالمستوى AA.",
      ),
    },
    gaps: {
      title: m("What is not right yet", "Ce qui n'est pas encore au point", "ما لم يستقم بعد"),
      audit: m(
        "No independent audit has been done, so this page is not a statement of conformance.",
        "Aucun audit indépendant n'a été mené : cette page n'est donc pas une déclaration de conformité.",
        "لم يُجرَ تدقيق مستقل، فهذه الصفحة ليست إعلان مطابقة.",
      ),
      reader: m(
        "It has not been tested by people who use a screen reader every day.",
        "Le site n'a pas été testé par des personnes qui utilisent un lecteur d'écran au quotidien.",
        "لم يختبره أشخاص يستعملون قارئ الشاشة يومياً.",
      ),
      bench: m(
        "Whoever cannot see the zellige bench hears where each piece lies and what the engine measures, but not the pattern the pieces make together.",
        "Qui ne voit pas l'établi du zellige entend où se trouve chaque pièce et ce que mesure le moteur, mais pas le motif que les pièces forment ensemble.",
        "من لا يرى طاولة الزليج يسمع موضع كل قطعة وما يقيسه المحرّك، لا النقش الذي تصنعه القطع معاً.",
      ),
      gesture: m(
        "The exercises done with the hand alone ask for a movement: before a camera, or of a mouse, a finger or a pen. No key can stand in for the gesture itself.",
        "Les exercices faits avec la main seule demandent un mouvement : devant une caméra, ou à la souris, au doigt ou au stylet. Aucune touche ne peut remplacer le geste lui-même.",
        "التمارين التي تُؤدّى باليد وحدها تتطلب حركة: أمام كاميرا، أو بفأرة أو إصبع أو قلم. ولا يقوم أي مفتاح مقام الحركة نفسها.",
      ),
      films: m(
        "The films come from YouTube. Some have no subtitles, and none describes what is seen.",
        "Les films viennent de YouTube. Certains n'ont pas de sous-titres, et aucun ne décrit ce que l'on voit.",
        "الأفلام من يوتيوب. بعضها بلا ترجمة نصية، ولا يصف أيٌّ منها ما يُرى.",
      ),
      captions: m(
        "A recording gets its subtitles only once the person who sent it has checked the transcript.",
        "Un enregistrement n'a de sous-titres qu'une fois sa transcription vérifiée par la personne qui l'a envoyé.",
        "لا تظهر الترجمة النصية للتسجيل إلا بعد أن يتحقق مرسله من نصّه.",
      ),
      phone: m(
        "Phone sizes were checked in a desktop browser, not on a range of real phones.",
        "Les tailles téléphone ont été vérifiées dans un navigateur de bureau, pas sur une série de vrais téléphones.",
        "مقاسات الهاتف فُحصت في متصفح حاسوب لا على مجموعة من الهواتف الحقيقية.",
      ),
    },
    tell: {
      title: m("If something stops you", "Si quelque chose vous arrête", "إن أوقفك شيء"),
      body: m(
        "Say which page and what you were trying to do. It is treated as a defect, not as a request.",
        "Dites quelle page et ce que vous essayiez de faire. C'est traité comme un défaut, pas comme une demande.",
        "اذكر الصفحة وما كنت تحاول فعله. يُعامَل ذلك كخلل لا كطلب.",
      ),
      open: m("Write to us", "Nous écrire", "اكتب إلينا"),
    },
  },
} as const;
