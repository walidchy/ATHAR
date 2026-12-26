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
      "What is built, what comes next, and what is still only an intention. Nothing below the first list exists yet.",
      "Ce qui est construit, ce qui vient ensuite, et ce qui n'est encore qu'une intention. Rien sous la première liste n'existe déjà.",
      "ما بُني، وما يأتي بعده، وما لا يزال مجرد نيّة. لا شيء تحت القائمة الأولى موجود بعد.",
    ),
    built: {
      title: m("Built and working", "Construit et en service", "مبنيّ ويعمل"),
      atlas: m(
        "The atlas: every craft with its level, its place on the map and its public sources.",
        "L'atlas : chaque métier avec son niveau, sa place sur la carte et ses sources publiques.",
        "الأطلس: كل حرفة بمستواها ومكانها على الخريطة ومصادرها العلنية.",
      ),
      lessons: m(
        "Lessons in English, French and Arabic, with figures to move and questions marked by the server.",
        "Des leçons en anglais, français et arabe, avec des figures à manipuler et des questions corrigées par le serveur.",
        "دروس بالإنجليزية والفرنسية والعربية، بأشكال تُحرَّك وأسئلة يصحّحها الخادم.",
      ),
      studios: m(
        "Four benches: zellige, the loom, joinery, and a bench cut from a recording. Each verdict comes from rules, not from a model.",
        "Quatre établis : le zellige, le métier à tisser, la menuiserie, et un établi tiré d'un enregistrement. Chaque verdict vient de règles, pas d'un modèle.",
        "أربع طاولات: الزليج والنول والنجارة وطاولة مأخوذة من تسجيل. كل حكم يصدر عن قواعد لا عن نموذج.",
      ),
      mentor: m(
        "The mentor, which answers from approved passages and shows them.",
        "Le mentor, qui répond à partir de passages validés et les montre.",
        "المرشد الذي يجيب من مقاطع معتمدة ويُظهرها.",
      ),
      pipeline: m(
        "The path of a recording: upload, rights statement, transcript, steps, draft lesson, review, publication, withdrawal.",
        "Le chemin d'un enregistrement : envoi, déclaration de droits, transcription, étapes, brouillon de leçon, relecture, publication, retrait.",
        "مسار التسجيل: الرفع، تصريح الحقوق، النص، الخطوات، مسودة الدرس، المراجعة، النشر، السحب.",
      ),
      accounts: m(
        "Accounts with confirmation by e-mail, password reset, a list of devices, and export or deletion of everything kept.",
        "Des comptes avec confirmation par e-mail, réinitialisation du mot de passe, liste des appareils, et export ou suppression de tout ce qui est gardé.",
        "حسابات بتأكيد بالبريد واستعادة لكلمة المرور وقائمة بالأجهزة، مع تصدير أو حذف كل ما هو محفوظ.",
      ),
    },
    next: {
      title: m("Next", "Ensuite", "التالي"),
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
      benches: m(
        "One more bench for each craft that reaches the level “taught”.",
        "Un établi de plus pour chaque métier qui atteint le niveau « enseigné ».",
        "طاولة إضافية لكل حرفة تبلغ مستوى «يُدرَّس».",
      ),
    },
    later: {
      title: m("Later", "Plus tard", "لاحقاً"),
      hand: m(
        "A master's eye on a learner's real piece, from a photograph or a short film.",
        "Le regard d'un maître sur la pièce réelle d'un apprenant, à partir d'une photo ou d'un court film.",
        "نظرة معلّم إلى قطعة حقيقية صنعها متعلّم، من صورة أو فيلم قصير.",
      ),
      people: m(
        "A way for a learner to find a workshop that takes apprentices.",
        "Un moyen pour un apprenant de trouver un atelier qui prend des apprentis.",
        "وسيلة يجد بها المتعلّم ورشة تستقبل المتعلّمين.",
      ),
      world: m("Crafts beyond Morocco.", "Des métiers au-delà du Maroc.", "حرف من خارج المغرب."),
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
    about: m("About: {craft}", "Au sujet de : {craft}", "بخصوص: {craft}"),
    aboutBody: m(
      "Say what should change and where you know it from. A fact is added to the atlas with its public source.",
      "Dites ce qui doit changer et d'où vous le savez. Un fait entre dans l'atlas avec sa source publique.",
      "اذكر ما ينبغي تغييره ومن أين تعرفه. تُضاف المعلومة إلى الأطلس مع مصدرها العلني.",
    ),
    mail: {
      title: m("By e-mail", "Par e-mail", "بالبريد الإلكتروني"),
      body: m(
        "The address opens in your own mail program. There is no form here, so nothing you write passes through ATHAR.",
        "L'adresse s'ouvre dans votre propre messagerie. Il n'y a pas de formulaire ici : rien de ce que vous écrivez ne passe par ATHAR.",
        "يُفتح العنوان في برنامج بريدك. لا توجد استمارة هنا، فلا شيء ممّا تكتبه يمرّ عبر أثر.",
      ),
      write: m("Write to {name}", "Écrire à {name}", "اكتب إلى {name}"),
      subject: m("ATHAR", "ATHAR", "أثر"),
      subjectAbout: m("ATHAR, about {craft}", "ATHAR, au sujet de {craft}", "أثر، بخصوص {craft}"),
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
} as const;
