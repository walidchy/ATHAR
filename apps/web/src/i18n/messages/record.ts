import { m } from "@/i18n";

/** Giving something to the wall: naming a craft, sending a recording, and correcting what the server drafted from it. */
export const record = {
  door: {
    title: m("Add what you know to the wall", "Ajoutez ce que vous savez au mur", "أضف ما تعرفه إلى الجدار"),
    lead: m(
      "ATHAR grows from what people who practise a craft give it. Send a recording and correct the lesson drafted from it. Or name a craft the wall does not have yet.",
      "ATHAR grandit avec ce que lui donnent celles et ceux qui pratiquent un métier. Envoyez un enregistrement et corrigez la leçon qui en est tirée. Ou nommez un métier que le mur n'a pas encore.",
      "يكبر أثر بما يعطيه إياه من يمارسون حرفة. أرسل تسجيلاً وصحّح الدرس الذي يُستخرج منه. أو سمِّ حرفة لا يحملها الجدار بعد.",
    ),
    ways: m("Two ways to contribute", "Deux façons de contribuer", "طريقتان للمساهمة"),
    record: m("Record a craft", "Enregistrer un métier", "سجّل حرفة"),
    name: m("Name a craft", "Nommer un métier", "سمِّ حرفة"),
    forCraft: m("About {name}", "À propos de : {name}", "بخصوص: {name}"),
    forCraftBody: m(
      "The recording you start from here is attached to this craft.",
      "L'enregistrement commencé d'ici sera rattaché à ce métier.",
      "التسجيل الذي تبدؤه من هنا يُربط بهذه الحرفة.",
    ),
    how: m("From your recording to a lesson", "De votre enregistrement à une leçon", "من تسجيلك إلى درس"),
    s1t: m("You send it", "Vous l'envoyez", "ترسله"),
    s1b: m(
      "A film, a voice recording or written words, with a statement of rights that you sign.",
      "Un film, un enregistrement de voix ou un texte, avec une déclaration de droits que vous signez.",
      "فيلم أو تسجيل صوتي أو كلام مكتوب، مع تصريح بالحقوق توقّعه أنت.",
    ),
    s2t: m("ATHAR drafts", "ATHAR prépare un brouillon", "أثر يُعدّ مسودة"),
    s2b: m(
      "A copy any browser can play, the words written down, the gesture cut into steps.",
      "Une copie lisible par tout navigateur, les paroles mises par écrit, le geste découpé en étapes.",
      "نسخة يشغّلها أي متصفح، والكلام مكتوباً، والحركة مقسّمة إلى خطوات.",
    ),
    s3t: m("You correct it", "Vous corrigez", "تصحّحه"),
    s3b: m(
      "You read the words and the steps and put right what the machine got wrong. Nothing is sent on before you have.",
      "Vous relisez les paroles et les étapes et rectifiez ce que la machine a mal compris. Rien ne part avant cela.",
      "تقرأ الكلام والخطوات وتصلح ما أخطأت فيه الآلة. لا يُرسل شيء قبل ذلك.",
    ),
    s4t: m("A reviewer decides", "Un relecteur décide", "مراجِع يقرّر"),
    s4b: m(
      "A second person answers four questions by hand: accuracy, safety, sources, respect. Then the lesson opens and the craft's star takes its glaze.",
      "Une deuxième personne répond elle-même à quatre questions : exactitude, sécurité, sources, respect. Puis la leçon s'ouvre et l'étoile du métier prend son émail.",
      "شخص ثانٍ يجيب بنفسه عن أربعة أسئلة: الدقة والسلامة والمصادر والاحترام. ثم يُفتح الدرس وتأخذ نجمة الحرفة طلاءها.",
    ),
    send: m("What you can send", "Ce que vous pouvez envoyer", "ما يمكنك إرساله"),
    film: m(
      "A film or a sound recording of up to {mb} MB and {minutes} minutes, as a phone or a camera saves it: MP4, MOV, MKV, WebM, AVI, MP3, M4A, WAV, OGG or FLAC.",
      "Un film ou un enregistrement sonore de {mb} Mo et {minutes} minutes au plus, tel qu'un téléphone ou une caméra l'enregistre : MP4, MOV, MKV, WebM, AVI, MP3, M4A, WAV, OGG ou FLAC.",
      "فيلم أو تسجيل صوتي لا يتجاوز {mb} ميغابايت و{minutes} دقيقة، كما يحفظه هاتف أو كاميرا: MP4 أو MOV أو MKV أو WebM أو AVI أو MP3 أو M4A أو WAV أو OGG أو FLAC.",
    ),
    words: m(
      "Or written words alone: what is done, in order, as you would say it to an apprentice.",
      "Ou un texte seul : ce qui se fait, dans l'ordre, comme vous le diriez à un apprenti.",
      "أو كلام مكتوب وحده: ما يُفعل بالترتيب، كما تقوله لمتعلّم.",
    ),
    speechOn: m(
      "Speech is written down by a model that runs on this server. The film is sent to no other service.",
      "La parole est mise par écrit par un modèle qui tourne sur ce serveur. Le film n'est envoyé à aucun autre service.",
      "يُكتب الكلام بنموذج يعمل على هذا الخادم. لا يُرسل الفيلم إلى أي خدمة أخرى.",
    ),
    speechOff: m(
      "This server has no speech model installed, so it cannot write down what is said. Send the words with the film.",
      "Ce serveur n'a pas de modèle de parole installé : il ne peut pas mettre par écrit ce qui est dit. Envoyez le texte avec le film.",
      "لا نموذج للكلام على هذا الخادم، فلا يستطيع كتابة ما يُقال. أرسل الكلام مكتوباً مع الفيلم.",
    ),
    yours: m("What stays yours", "Ce qui reste à vous", "ما يبقى لك"),
    yoursBody: m(
      "The recording stays its holder's. You allow, one by one, what may be done with it: drafting a lesson, publishing it, and improving ATHAR's models, which stays off unless you tick it. You can take it back at any time: its files, its words and its steps are erased.",
      "L'enregistrement reste à son détenteur. Vous autorisez, un par un, ce qui peut en être fait : en tirer une leçon, la publier, et améliorer les modèles d'ATHAR, ce qui reste refusé tant que vous ne le cochez pas. Vous pouvez le reprendre à tout moment : ses fichiers, ses paroles et ses étapes sont effacés.",
      "يبقى التسجيل لصاحب حقوقه. تأذن أنت، واحداً واحداً، بما يُفعل به: إعداد درس منه، ونشره، وتحسين نماذج أثر، وهذا الأخير مرفوض ما لم تؤشّر عليه. يمكنك استرداده في أي وقت: تُمحى ملفاته وكلامه وخطواته.",
    ),
    rules: m(
      "Read the rules on content and rights",
      "Lire les règles sur les contenus et les droits",
      "اقرأ قواعد المحتوى والحقوق",
    ),
    start: m("Start a recording", "Commencer un enregistrement", "ابدأ تسجيلاً"),
    mine: m("Open my recordings", "Ouvrir mes enregistrements", "افتح تسجيلاتي"),
    signIn: m("Sign in to record", "Se connecter pour enregistrer", "سجّل الدخول لتسجّل"),
    join: m("Create an account", "Créer un compte", "أنشئ حساباً"),
    account: m(
      "A recording belongs to an account, so that only you can correct it or take it back.",
      "Un enregistrement appartient à un compte : ainsi vous seul pouvez le corriger ou le reprendre.",
      "كل تسجيل يتبع حساباً، فلا يصحّحه ولا يستردّه أحد غيرك.",
    ),
  },

  name: {
    lead: m(
      "Is a craft missing from the wall? Name it. A reviewer reads every proposal, and an accepted one becomes a star of raw clay that waits for its first recording.",
      "Un métier manque au mur ? Nommez-le. Un relecteur lit chaque proposition, et celle qui est acceptée devient une étoile de terre crue, en attente de son premier enregistrement.",
      "حرفة غائبة عن الجدار؟ سمِّها. مراجِع يقرأ كل اقتراح، والمقبول منها يصير نجمة من طين خام تنتظر تسجيلها الأول.",
    ),
    noAccount: m("No account is needed.", "Aucun compte n'est nécessaire.", "لا حاجة إلى حساب."),
    craft: m("Name of the craft", "Nom du métier", "اسم الحرفة"),
    craftHelp: m(
      "As the people who practise it call it.",
      "Tel que le nomment celles et ceux qui le pratiquent.",
      "كما يسمّيها من يمارسونها.",
    ),
    place: m("Where it is practised", "Où il se pratique", "أين تُمارَس"),
    placeHelp: m(
      "Optional. A town or a region, never a home address.",
      "Facultatif. Une ville ou une région, jamais une adresse personnelle.",
      "اختياري. مدينة أو جهة، وليس عنوان منزل أبداً.",
    ),
    about: m("What you know about it", "Ce que vous en savez", "ما تعرفه عنها"),
    aboutHelp: m(
      "What is made, with what, by whom, and whether it is still practised. At least {n} characters.",
      "Ce qui est fabriqué, avec quoi, par qui, et si le métier se pratique encore. Au moins {n} caractères.",
      "ماذا يُصنع، وبماذا، ومن يصنعه، وهل ما زالت تُمارَس. {n} حرفاً على الأقل.",
    ),
    relation: m("How do you know it?", "Comment le connaissez-vous ?", "كيف تعرفها؟"),
    relations: {
      practitioner: m("I practise it", "Je le pratique", "أمارسها"),
      family: m("Someone in my family practises it", "Quelqu'un de ma famille le pratique", "يمارسها أحد أفراد عائلتي"),
      witness: m("I have seen it practised", "Je l'ai vu pratiquer", "رأيتها تُمارَس"),
      research: m("I study it", "Je l'étudie", "أدرسها"),
    },
    link: m("A page that shows it", "Une page qui le montre", "صفحة تُظهرها"),
    linkHelp: m(
      "Optional. A public address: an article, a photograph, a catalogue. ATHAR keeps the address, not a copy.",
      "Facultatif. Une adresse publique : un article, une photographie, un catalogue. ATHAR garde l'adresse, pas une copie.",
      "اختياري. عنوان عمومي: مقال أو صورة أو فهرس. أثر يحفظ العنوان لا نسخة منه.",
    ),
    send: m("Send this name", "Envoyer ce nom", "أرسل هذا الاسم"),
    sending: m("Sending…", "Envoi…", "جارٍ الإرسال…"),
    error: {
      name: m(
        "Give the craft a name of at least two letters.",
        "Donnez au métier un nom d'au moins deux lettres.",
        "أعطِ الحرفة اسماً من حرفين على الأقل.",
      ),
      description: m(
        "Say a little more: at least {n} characters.",
        "Dites-en un peu plus : au moins {n} caractères.",
        "أضف قليلاً: {n} حرفاً على الأقل.",
      ),
      evidence_url: m(
        "This is not a public web address. It should begin with https://",
        "Ce n'est pas une adresse web publique. Elle doit commencer par https://",
        "هذا ليس عنواناً عمومياً على الويب. يجب أن يبدأ بـ https://",
      ),
      refused: m(
        "The server did not accept this. Check the name, the description and the address.",
        "Le serveur n'a pas accepté cet envoi. Vérifiez le nom, la description et l'adresse.",
        "لم يقبل الخادم هذا الإرسال. تحقّق من الاسم والوصف والعنوان.",
      ),
    },
    done: m("Received: {name}", "Bien reçu : {name}", "وصل: {name}"),
    doneBody: m(
      "A reviewer will read it. Nothing appears on the wall before that.",
      "Un relecteur le lira. Rien n'apparaît au mur avant cela.",
      "سيقرؤه مراجِع. لا يظهر شيء على الجدار قبل ذلك.",
    ),
    again: m("Name another craft", "Nommer un autre métier", "سمِّ حرفة أخرى"),
    levels: m("The four states of a star", "Les quatre états d'une étoile", "أحوال النجمة الأربع"),
    atlas: m("Open the atlas", "Ouvrir l'atlas", "افتح الأطلس"),
  },

  kind: {
    video: m("Film", "Film", "فيلم"),
    audio: m("Voice", "Voix", "صوت"),
    transcript: m("Written account", "Récit écrit", "رواية مكتوبة"),
  },
  standing: {
    working: m("Being prepared", "En préparation", "قيد الإعداد"),
    failed: m("Stopped on an error", "Arrêté sur une erreur", "توقّف بسبب خطأ"),
    stopped: m("Stopped", "Arrêté", "متوقّف"),
    held: m("Kept, not prepared", "Gardé, non préparé", "محفوظ دون إعداد"),
    draft: m("Draft, your turn", "Brouillon, à vous", "مسودة، دورك"),
    sent: m("With a reviewer", "Chez un relecteur", "عند مراجِع"),
    back: m("Sent back with a note", "Renvoyé avec une note", "أُعيد مع ملاحظة"),
    published: m("Published", "Publié", "منشور"),
    closed: m("Closed", "Fermé", "مغلق"),
    withdrawn: m("Withdrawn", "Retiré", "مسحوب"),
  },
  next: {
    working: m(
      "The server is working on it. You can leave this page and come back.",
      "Le serveur y travaille. Vous pouvez quitter cette page et revenir.",
      "الخادم يعمل عليه. يمكنك مغادرة الصفحة والعودة.",
    ),
    failed: m(
      "A step could not be finished. The reason is below.",
      "Une étape n'a pas pu aboutir. La raison est ci-dessous.",
      "تعذّر إتمام إحدى المراحل. السبب في الأسفل.",
    ),
    stopped: m(
      "You stopped the preparation. Start it again when you are ready.",
      "Vous avez arrêté la préparation. Relancez-la quand vous voulez.",
      "أوقفتَ الإعداد. أعد تشغيله متى شئت.",
    ),
    held: m(
      "You did not allow ATHAR to draft a lesson from it, so it is only kept.",
      "Vous n'avez pas autorisé ATHAR à en tirer une leçon : il est seulement gardé.",
      "لم تأذن لأثر بإعداد درس منه، فهو محفوظ فقط.",
    ),
    draft: m(
      "Read the words and the steps, correct them, then send the lesson to a reviewer.",
      "Relisez les paroles et les étapes, corrigez-les, puis envoyez la leçon à un relecteur.",
      "اقرأ الكلام والخطوات وصحّحها، ثم أرسل الدرس إلى مراجِع.",
    ),
    sent: m(
      "A reviewer is reading it. It cannot be changed until they answer.",
      "Un relecteur le lit. Il ne peut pas être modifié avant sa réponse.",
      "مراجِع يقرؤه. لا يمكن تعديله قبل أن يجيب.",
    ),
    back: m(
      "A reviewer asked for changes. Their note is below.",
      "Un relecteur a demandé des changements. Sa note est ci-dessous.",
      "طلب مراجِع تعديلات. ملاحظته في الأسفل.",
    ),
    published: m("The lesson is open to everyone.", "La leçon est ouverte à tous.", "الدرس مفتوح للجميع."),
    closed: m(
      "The lesson was closed and is no longer shown.",
      "La leçon a été fermée et n'est plus montrée.",
      "أُغلق الدرس ولم يعد معروضاً.",
    ),
    withdrawn: m(
      "You took this recording back. Its files, its words and its steps were erased.",
      "Vous avez repris cet enregistrement. Ses fichiers, ses paroles et ses étapes ont été effacés.",
      "استرددتَ هذا التسجيل. مُحيت ملفاته وكلامه وخطواته.",
    ),
  },

  list: {
    lead: m(
      "Every recording you sent, and where it stands.",
      "Chaque enregistrement que vous avez envoyé, et où il en est.",
      "كل تسجيل أرسلته، وأين وصل.",
    ),
    create: m("New recording", "Nouvel enregistrement", "تسجيل جديد"),
    empty: m("Nothing recorded yet", "Rien d'enregistré pour l'instant", "لا تسجيل بعد"),
    emptyBody: m(
      "Ten minutes in a workshop are enough to start: one gesture, shown slowly, with the words that go with it.",
      "Dix minutes dans un atelier suffisent pour commencer : un geste, montré lentement, avec les mots qui l'accompagnent.",
      "عشر دقائق في ورشة تكفي للبدء: حركة واحدة تُعرض ببطء مع الكلام الذي يرافقها.",
    ),
    sample: m("Sample", "Exemple", "عيّنة"),
    sampleHelp: m(
      "Sent by a demonstration account to show how a recording becomes a lesson. No practitioner recorded it.",
      "Envoyé par un compte de démonstration pour montrer comment un enregistrement devient une leçon. Aucun praticien ne l'a enregistré.",
      "أرسله حساب تجريبي ليُظهر كيف يصير التسجيل درساً. لم يسجّله أي حِرفيّ.",
    ),
    by: m("With {name}", "Avec {name}", "مع {name}"),
    sent: m("Sent on {date}", "Envoyé le {date}", "أُرسل في {date}"),
    progress: m("{n} % prepared", "Préparé à {n} %", "أُعدّ {n} ٪"),
    region: m("Your recordings", "Vos enregistrements", "تسجيلاتك"),
  },
} as const;
