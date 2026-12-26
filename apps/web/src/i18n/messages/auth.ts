import { m } from "@/i18n";

/** The door: signing in, joining, and the links sent by mail. */
export const auth = {
  eyebrow: m("Your account", "Votre compte", "حسابك"),
  keeps: {
    title: m("What an account keeps", "Ce qu'un compte garde", "ما يحفظه الحساب"),
    attempts: m(
      "Every check in a studio, with its score",
      "Chaque vérification en atelier, avec son score",
      "كل تحقّق في الورشة مع نتيجته",
    ),
    lessons: m(
      "Where you stopped in each lesson",
      "L'endroit où vous vous êtes arrêté dans chaque leçon",
      "أين توقفت في كل درس",
    ),
    pieces: m(
      "The pieces you chose to keep, in a portfolio you can share",
      "Les pièces que vous choisissez de garder, dans un portfolio à partager",
      "القطع التي اخترت الاحتفاظ بها، في معرض يمكنك مشاركته",
    ),
    mentor: m(
      "Your questions to the mentor, each with its sources",
      "Vos questions au mentor, chacune avec ses sources",
      "أسئلتك للمرشد، كلٌّ مع مصادره",
    ),
    address: m(
      "Your address is used to sign you in and to send the links you ask for.",
      "Votre adresse sert à vous connecter et à envoyer les liens que vous demandez.",
      "يُستعمل عنوانك لتسجيل دخولك ولإرسال الروابط التي تطلبها.",
    ),
    open: m(
      "The atlas, the lessons and the studios stay open without an account.",
      "L'atlas, les leçons et les ateliers restent ouverts sans compte.",
      "الأطلس والدروس والورشات تبقى مفتوحة دون حساب.",
    ),
  },
  field: {
    name: m("Your name", "Votre nom", "اسمك"),
    nameHelp: m(
      "Shown on your public portfolio and on what you contribute.",
      "Affiché sur votre portfolio public et sur vos contributions.",
      "يظهر في ملف أعمالك العام وعلى ما تساهم به.",
    ),
    email: m("Email address", "Adresse e-mail", "البريد الإلكتروني"),
    password: m("Password", "Mot de passe", "كلمة المرور"),
    newPassword: m("New password", "Nouveau mot de passe", "كلمة المرور الجديدة"),
    rule: m(
      "At least 10 characters. A sentence works well.",
      "Au moins 10 caractères. Une phrase convient très bien.",
      "10 أحرف على الأقل. جملة قصيرة تصلح جيداً.",
    ),
    count: m("{n} of 10", "{n} sur 10", "{n} من 10"),
    show: m("Show the password", "Afficher le mot de passe", "أظهر كلمة المرور"),
    hide: m("Hide the password", "Masquer le mot de passe", "أخفِ كلمة المرور"),
  },
  error: {
    wrong: m("Wrong address or password.", "Adresse ou mot de passe incorrect.", "العنوان أو كلمة المرور غير صحيحة."),
    taken: m(
      "An account already uses this address.",
      "Un compte utilise déjà cette adresse.",
      "هناك حساب يستعمل هذا العنوان.",
    ),
    invalid: m(
      "Check the fields: something is missing or not in the right form.",
      "Vérifiez les champs : il manque quelque chose ou la forme n'est pas bonne.",
      "راجع الحقول: هناك شيء ناقص أو مكتوب بشكل غير صحيح.",
    ),
    name: m(
      "Give a name of at least two letters.",
      "Donnez un nom d'au moins deux lettres.",
      "اكتب اسماً من حرفين على الأقل.",
    ),
    email: m(
      "This does not look like an email address.",
      "Cela ne ressemble pas à une adresse e-mail.",
      "هذا لا يبدو عنوان بريد إلكتروني.",
    ),
    short: m(
      "The password needs at least 10 characters.",
      "Le mot de passe doit compter au moins 10 caractères.",
      "كلمة المرور تحتاج 10 أحرف على الأقل.",
    ),
    linkDead: m(
      "This link has expired or was already used.",
      "Ce lien a expiré ou a déjà servi.",
      "انتهت صلاحية هذا الرابط أو استُعمل من قبل.",
    ),
  },
  login: {
    title: m("Sign in", "Se connecter", "تسجيل الدخول"),
    lead: m(
      "Pick up your work where you left it.",
      "Reprenez votre travail là où vous l'avez laissé.",
      "تابع عملك من حيث تركته.",
    ),
    submit: m("Sign in", "Se connecter", "دخول"),
    busy: m("Signing in…", "Connexion…", "جارٍ الدخول…"),
    forgot: m("Forgot your password?", "Mot de passe oublié ?", "نسيت كلمة المرور؟"),
    fresh: m("New here?", "Nouveau ici ?", "جديد هنا؟"),
    join: m("Create an account", "Créer un compte", "أنشئ حساباً"),
    welcome: m("Welcome back, {name}.", "Bon retour, {name}.", "مرحباً بعودتك، {name}."),
  },
  register: {
    title: m("Join ATHAR", "Rejoindre ATHAR", "انضم إلى أثر"),
    lead: m(
      "An account keeps your progress and lets you record what you know.",
      "Un compte garde votre progression et vous permet d'enregistrer ce que vous savez.",
      "الحساب يحفظ تقدّمك ويتيح لك تسجيل ما تعرفه.",
    ),
    submit: m("Create my account", "Créer mon compte", "أنشئ حسابي"),
    busy: m("Creating…", "Création…", "جارٍ الإنشاء…"),
    have: m("Already have an account?", "Déjà un compte ?", "لديك حساب؟"),
    artisan: m("I practise a craft", "Je pratique un métier", "أمارس حرفة"),
    artisanHelp: m(
      "Opens the space where you record what you know. You decide the rights of each recording.",
      "Ouvre l'espace où vous enregistrez ce que vous savez. Vous décidez des droits de chaque enregistrement.",
      "يفتح لك المساحة التي تسجّل فيها ما تعرفه. أنت من يقرّر حقوق كل تسجيل.",
    ),
    rules: m(
      "By joining you accept the {terms} and the {privacy}.",
      "En vous inscrivant, vous acceptez les {terms} et les {privacy}.",
      "بانضمامك تقبل {terms} و{privacy}.",
    ),
    terms: m("terms", "conditions", "الشروط"),
    privacy: m("privacy rules", "règles de confidentialité", "قواعد الخصوصية"),
    doneMail: m(
      "Account created. A link to confirm your address is on its way.",
      "Compte créé. Un lien pour confirmer votre adresse est en route.",
      "تم إنشاء الحساب. رابط تأكيد عنوانك في الطريق إليك.",
    ),
    doneNoMail: m(
      "Account created. This install does not send mail, so your address stays unconfirmed for now.",
      "Compte créé. Cette installation n'envoie pas de courrier : votre adresse reste non confirmée pour l'instant.",
      "تم إنشاء الحساب. هذه النسخة لا ترسل بريداً، لذلك يبقى عنوانك غير مؤكَّد حالياً.",
    ),
  },
  forgot: {
    title: m(
      "A link to choose a new password",
      "Un lien pour choisir un nouveau mot de passe",
      "رابط لاختيار كلمة مرور جديدة",
    ),
    lead: m(
      "Give the address of your account. The link works for one hour.",
      "Indiquez l'adresse de votre compte. Le lien est valable une heure.",
      "اكتب عنوان حسابك. يبقى الرابط صالحاً ساعة واحدة.",
    ),
    submit: m("Send me the link", "Envoyez-moi le lien", "أرسل لي الرابط"),
    busy: m("Sending…", "Envoi…", "جارٍ الإرسال…"),
    sent: m(
      "If an account uses this address, a link is on its way to it.",
      "Si un compte utilise cette adresse, un lien lui est envoyé.",
      "إن كان هناك حساب بهذا العنوان فالرابط في الطريق إليه.",
    ),
    sentNoMail: m(
      "This install does not send mail. If the account exists, its link waits in the outbox, where an administrator can read it.",
      "Cette installation n'envoie pas de courrier. Si le compte existe, son lien attend dans la boîte d'envoi, où un administrateur peut le lire.",
      "هذه النسخة لا ترسل بريداً. إن كان الحساب موجوداً فرابطه ينتظر في صندوق الصادر حيث يستطيع المسؤول قراءته.",
    ),
    back: m("Back to sign in", "Retour à la connexion", "العودة إلى تسجيل الدخول"),
  },
  reset: {
    title: m("Choose a new password", "Choisissez un nouveau mot de passe", "اختر كلمة مرور جديدة"),
    lead: m(
      "Every device signed in to your account will be signed out.",
      "Tous les appareils connectés à votre compte seront déconnectés.",
      "سيُسجَّل خروج كل الأجهزة المتصلة بحسابك.",
    ),
    submit: m("Change my password", "Changer mon mot de passe", "غيّر كلمة المرور"),
    busy: m("Changing…", "Modification…", "جارٍ التغيير…"),
    done: m(
      "Your password is changed. Sign in with the new one.",
      "Votre mot de passe est changé. Connectez-vous avec le nouveau.",
      "تم تغيير كلمة المرور. سجّل الدخول بالجديدة.",
    ),
    noToken: m(
      "This page opens from the link in the message you received. Ask for a new link if yours is lost.",
      "Cette page s'ouvre depuis le lien du message reçu. Demandez un nouveau lien si le vôtre est perdu.",
      "تُفتح هذه الصفحة من الرابط الموجود في الرسالة التي وصلتك. اطلب رابطاً جديداً إن ضاع رابطك.",
    ),
    again: m("Ask for a new link", "Demander un nouveau lien", "اطلب رابطاً جديداً"),
  },
  verify: {
    title: m("Confirm your address", "Confirmer votre adresse", "تأكيد عنوانك"),
    working: m("Confirming…", "Confirmation…", "جارٍ التأكيد…"),
    done: m("Your address is confirmed.", "Votre adresse est confirmée.", "تم تأكيد عنوانك."),
    already: m("Your address is already confirmed.", "Votre adresse est déjà confirmée.", "عنوانك مؤكَّد من قبل."),
    noToken: m(
      "This page opens from the link sent to your address.",
      "Cette page s'ouvre depuis le lien envoyé à votre adresse.",
      "تُفتح هذه الصفحة من الرابط المُرسَل إلى عنوانك.",
    ),
    again: m("Send the link again", "Renvoyer le lien", "أعد إرسال الرابط"),
    sentAgain: m("A new link is on its way.", "Un nouveau lien est en route.", "رابط جديد في الطريق إليك."),
    sentAgainNoMail: m(
      "This install does not send mail. The new link is in the outbox, where an administrator can read it.",
      "Cette installation n'envoie pas de courrier. Le nouveau lien est dans la boîte d'envoi, où un administrateur peut le lire.",
      "هذه النسخة لا ترسل بريداً. الرابط الجديد في صندوق الصادر حيث يستطيع المسؤول قراءته.",
    ),
    needSignIn: m(
      "Sign in to ask for a new link.",
      "Connectez-vous pour demander un nouveau lien.",
      "سجّل الدخول لطلب رابط جديد.",
    ),
    onward: m("Back to the wall", "Retour au mur", "العودة إلى الجدار"),
  },
  demo: {
    title: m("Demo accounts", "Comptes de démonstration", "حسابات تجريبية"),
    body: m(
      "This is a development install. These accounts exist only here; a production install refuses to start with them.",
      "Ceci est une installation de développement. Ces comptes n'existent qu'ici ; une installation de production refuse de démarrer avec eux.",
      "هذه نسخة تطوير. هذه الحسابات موجودة هنا فقط، والنسخة الإنتاجية ترفض الإقلاع بوجودها.",
    ),
    use: m("Fill in", "Remplir", "املأ"),
    role: {
      admin: m("Administrator", "Administrateur", "مسؤول"),
      reviewer: m("Reviewer", "Relecteur", "مراجِع"),
      artisan: m("Contributor", "Contributeur", "مساهِم"),
      learner: m("Learner", "Apprenant", "متعلّم"),
    },
  },
} as const;
