"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export type Locale = "en" | "fr" | "ar";

type Dict = Record<string, string>;

const TRANSLATIONS: Record<Locale, Dict> = {
  en: {
    brand_sub: "أثر",
    nav_crafts: "Crafts",
    nav_courses: "Courses",
    nav_workshops: "Workshops",
    nav_knowledge: "Knowledge Map",
    nav_dashboard: "Dashboard",
    nav_tutor: "AI Tutor",
    nav_admin: "Admin",
    nav_profile: "Profile",
    nav_mission: "Mission",
    nav_signin: "Sign in",
    nav_register: "Get started",
    nav_signout: "Sign out",
    auth_login_title: "Sign in to ATHAR",
    auth_login_description:
      "Access your learning progress, saved workshops, and grounded AI Tutor.",
    auth_email: "Email",
    auth_email_placeholder: "you@example.org",
    auth_password: "Password",
    auth_signing_in: "Signing in...",
    auth_sign_in: "Sign in",
    auth_login_error: "Sign in failed.",
    auth_demo_accounts: "Development demo accounts:",
    auth_demo_learner: "Learner:",
    auth_demo_reviewer: "Reviewer:",
    auth_demo_admin: "Admin:",
    auth_new_to_athar: "New to ATHAR?",
    auth_create_account: "Create an account",
    auth_register_title: "Create your learner profile",
    auth_register_description:
      "Track skills, save Zellige & Woodworking projects, and study with source-grounded AI.",
    auth_full_name: "Full Name",
    auth_password_min: "Password (min 8 chars)",
    auth_preferred_language: "Preferred Language",
    auth_creating_account: "Creating account...",
    auth_already_account: "Already have an account?",
    auth_registration_error: "Registration failed.",
    hero_eyebrow: "Born in Morocco. Built for humanity.",
    hero_title: "The future is built on human knowledge.",
    hero_desc:
      "ATHAR transforms real human expertise into structured learning experiences, grounded AI tutoring, and interactive workshops — preserving craft legacy for future generations.",
    hero_cta_primary: "Explore the crafts",
    hero_cta_secondary: "Enter the workshop",
    problem_title: "Valuable expertise disappears when it stays undocumented",
    problem_desc:
      "Master artisans, technicians, and craftspeople hold decades of tacit knowledge. Video platforms capture fragments passively; ATHAR structures authorized knowledge into active, verifiable learning.",
    lifecycle_title: "From Human Expertise to Lasting Legacy",
    featured_crafts: "Flagship Crafts",
    workshop_preview_title: "Interactive Virtual Workshops",
    workshop_preview_desc:
      "Practice geometric reasoning, spatial planning, and measurement math with deterministic validation — not fake decorative animations.",
    footer_tagline: "Human knowledge should never be lost. Preserve. Learn. Practice. Empower.",
    proof_rights: "Rights-aware by design",
    proof_languages: "English, French & Arabic",
    proof_practice: "Learn, then practice",
    menu_open: "Open navigation menu",
    menu_close: "Close navigation menu",
    theme_toggle: "Toggle color theme",
    language_label: "Switch language to",
    offline_notice: "You're offline. Reconnect for courses and account features; private content is never stored for offline use.",
    geometry_label: "Moroccan geometry",
    symmetry_label: "8-fold symmetry",
    rotation_label: "Square rotation",
    rotate_star: "Rotate the second square to construct the Khatam star",
    star_formed: "Exact 45° — the classic eight-point Khatam is formed.",
    star_instruction: "Slide to 45° to form the traditional eight-point Khatam star.",
    mission_label: "The mission",
    mission_detail:
      "ATHAR does not replace artisans, scrape copyrighted video libraries, or claim that a quiz certifies practical skill. Every lesson preserves provenance, passes human review, and pairs learning with honest digital practice.",
    crafts_label: "Explore the living heritage",
    crafts_view_all: "View all crafts",
    craft_explore: "Explore craft",
    craft_workshop: "Open workshop",
    lifecycle_label: "A learning journey with purpose",
    step_capture: "Capture",
    step_capture_desc: "Authorized videos, transcripts, and expert documents.",
    step_understand: "Understand",
    step_understand_desc: "Preserve terminology, materials, tools, and safety notes.",
    step_structure: "Structure",
    step_structure_desc: "Turn reviewed knowledge into lessons and learning paths.",
    step_learn: "Learn",
    step_learn_desc: "Follow clear, searchable lessons in three languages.",
    step_practice: "Practice",
    step_practice_desc: "Build confidence through interactive digital workshops.",
    step_validate: "Validate",
    step_validate_desc: "Use grounded sources, human review, and meaningful assessments.",
    step_connect: "Connect",
    step_connect_desc: "Bring artisans, learners, and communities closer.",
    step_empower: "Empower",
    step_empower_desc: "Pass practical understanding on to future generations.",
    workshop_label: "The digital atelier",
    zellige_title: "Zellige Studio",
    zellige_desc:
      "Explore precise geometry, four- and eight-fold symmetry, overlap checks, undo and redo, and exportable patterns.",
    woodworking_title: "Woodworking Studio",
    woodworking_desc:
      "Practice a guided 3D stool assembly with snap points, measurements, and a 2D fallback.",
    workshop_zellige_cta: "Launch Zellige Studio",
    workshop_woodworking_cta: "Launch Woodworking Studio",
    closing_label: "Keep knowledge in motion",
    closing_title: "Begin with a craft. Carry its knowledge forward.",
    closing_desc:
      "Explore Moroccan craftsmanship through sourced learning and hands-on digital practice.",
    closing_cta: "Discover ATHAR",
    footer_origin: "Born in Morocco. Built for humanity. Maintained by",
    footer_platform: "Platform",
    footer_catalog: "Crafts Catalog",
    footer_courses: "Structured Courses",
    footer_workshops: "Virtual Workshops",
    footer_knowledge: "Knowledge Map",
    footer_roadmap: "Roadmap",
    footer_governance: "Governance",
    footer_mission: "Mission & Heritage",
    footer_rights: "Content & Rights Policy",
    footer_privacy: "Privacy (Law 09-08)",
    footer_terms: "Terms & Safety Notice",
    footer_about: "About",
    footer_license: "Open educational platform under MIT License.",
    footer_safety: "Digital simulations support conceptual learning and do not certify physical craftsmanship.",
  },
  fr: {
    brand_sub: "أثر",
    nav_crafts: "Métiers",
    nav_courses: "Cours",
    nav_workshops: "Ateliers",
    nav_knowledge: "Carte des Savoirs",
    nav_dashboard: "Tableau de bord",
    nav_tutor: "Tuteur IA",
    nav_admin: "Admin",
    nav_profile: "Profil",
    nav_mission: "Mission",
    nav_signin: "Connexion",
    nav_register: "Commencer",
    nav_signout: "Déconnexion",
    auth_login_title: "Se connecter à ATHAR",
    auth_login_description:
      "Accédez à votre progression, à vos ateliers enregistrés et au tuteur IA sourcé.",
    auth_email: "E-mail",
    auth_email_placeholder: "vous@exemple.org",
    auth_password: "Mot de passe",
    auth_signing_in: "Connexion...",
    auth_sign_in: "Se connecter",
    auth_login_error: "Échec de la connexion.",
    auth_demo_accounts: "Comptes de démonstration (développement) :",
    auth_demo_learner: "Apprenant :",
    auth_demo_reviewer: "Évaluateur :",
    auth_demo_admin: "Administrateur :",
    auth_new_to_athar: "Nouveau sur ATHAR ?",
    auth_create_account: "Créer un compte",
    auth_register_title: "Créer votre profil d'apprenant",
    auth_register_description:
      "Suivez vos compétences, enregistrez vos projets de zellige et de menuiserie et apprenez avec une IA sourcée.",
    auth_full_name: "Nom complet",
    auth_password_min: "Mot de passe (8 caractères min.)",
    auth_preferred_language: "Langue préférée",
    auth_creating_account: "Création du compte...",
    auth_already_account: "Vous avez déjà un compte ?",
    auth_registration_error: "Échec de l'inscription.",
    hero_eyebrow: "Né au Maroc. Conçu pour l'humanité.",
    hero_title: "L'avenir se bâtit sur le savoir humain.",
    hero_desc:
      "ATHAR transforme l'expertise humaine réelle en parcours structurés, tutorat IA sourcé et ateliers interactifs pour préserver les métiers d'art et techniques.",
    hero_cta_primary: "Explorer les métiers",
    hero_cta_secondary: "Entrer dans l'atelier",
    problem_title: "Un savoir précieux s'efface lorsqu'il reste non documenté",
    problem_desc:
      "Les maîtres artisans et techniciens détiennent des décennies d'expérience. ATHAR structure les savoirs autorisés en apprentissage actif et vérifiable.",
    lifecycle_title: "De l'expertise humaine à l'héritage durable",
    featured_crafts: "Métiers Phares",
    workshop_preview_title: "Ateliers Virtuels Interactifs",
    workshop_preview_desc:
      "Pratiquez la géométrie, la planification spatiale et la mesure avec des règles de validation déterministes.",
    footer_tagline: "Le savoir humain ne doit jamais se perdre. Préserver. Apprendre. Pratiquer.",
    proof_rights: "Respect des droits dès la conception",
    proof_languages: "Français, arabe et anglais",
    proof_practice: "Apprendre, puis pratiquer",
    menu_open: "Ouvrir le menu de navigation",
    menu_close: "Fermer le menu de navigation",
    theme_toggle: "Changer le thème de couleur",
    language_label: "Changer de langue en",
    offline_notice: "Vous êtes hors ligne. Reconnectez-vous pour accéder aux cours et à votre compte ; aucun contenu privé n'est conservé hors ligne.",
    geometry_label: "Géométrie marocaine",
    symmetry_label: "Symétrie d'ordre 8",
    rotation_label: "Rotation du carré",
    rotate_star: "Faites pivoter le second carré pour former l'étoile Khatam",
    star_formed: "45° exacts — l'étoile marocaine classique à huit pointes est formée.",
    star_instruction: "Réglez sur 45° pour former l'étoile traditionnelle à huit pointes.",
    mission_label: "Notre mission",
    mission_detail:
      "ATHAR ne remplace pas les artisans, ne récupère pas les vidéos protégées et ne prétend pas qu'un quiz certifie un savoir-faire pratique. Chaque leçon conserve sa provenance, est relue par une personne et s'accompagne d'une pratique numérique honnête.",
    crafts_label: "Explorer un patrimoine vivant",
    crafts_view_all: "Voir tous les métiers",
    craft_explore: "Explorer le métier",
    craft_workshop: "Ouvrir l'atelier",
    lifecycle_label: "Un parcours d'apprentissage utile",
    step_capture: "Collecter",
    step_capture_desc: "Vidéos autorisées, transcriptions et documents d'experts.",
    step_understand: "Comprendre",
    step_understand_desc: "Préserver les termes, matériaux, outils et consignes de sécurité.",
    step_structure: "Structurer",
    step_structure_desc: "Transformer le savoir vérifié en leçons et parcours.",
    step_learn: "Apprendre",
    step_learn_desc: "Suivre des leçons claires et consultables en trois langues.",
    step_practice: "Pratiquer",
    step_practice_desc: "Gagner en confiance grâce aux ateliers numériques interactifs.",
    step_validate: "Vérifier",
    step_validate_desc: "S'appuyer sur des sources, une relecture humaine et des évaluations.",
    step_connect: "Connecter",
    step_connect_desc: "Rapprocher artisans, apprenants et communautés.",
    step_empower: "Transmettre",
    step_empower_desc: "Faire vivre le savoir-faire auprès des générations futures.",
    workshop_label: "L'atelier numérique",
    zellige_title: "Atelier Zellige",
    zellige_desc:
      "Explorez la géométrie précise, les symétries d'ordre 4 et 8, les chevauchements, l'annulation et l'export.",
    woodworking_title: "Atelier de menuiserie",
    woodworking_desc:
      "Assemblez un tabouret en 3D avec des points d'ancrage, des mesures et une solution 2D de secours.",
    workshop_zellige_cta: "Lancer l'atelier Zellige",
    workshop_woodworking_cta: "Lancer l'atelier menuiserie",
    closing_label: "Faire vivre les savoirs",
    closing_title: "Choisissez un métier. Faites vivre son savoir.",
    closing_desc:
      "Découvrez l'artisanat marocain grâce à des ressources sourcées et à une pratique numérique concrète.",
    closing_cta: "Découvrir ATHAR",
    footer_origin: "Né au Maroc. Conçu pour l'humanité. Réalisé par",
    footer_platform: "Plateforme",
    footer_catalog: "Catalogue des métiers",
    footer_courses: "Cours structurés",
    footer_workshops: "Ateliers virtuels",
    footer_knowledge: "Carte des savoirs",
    footer_roadmap: "Feuille de route",
    footer_governance: "Gouvernance",
    footer_mission: "Mission et patrimoine",
    footer_rights: "Politique de contenu et de droits",
    footer_privacy: "Confidentialité (loi 09-08)",
    footer_terms: "Conditions et sécurité",
    footer_about: "À propos",
    footer_license: "Plateforme éducative ouverte sous licence MIT.",
    footer_safety: "Les simulations numériques favorisent l'apprentissage conceptuel sans certifier un savoir-faire artisanal réel.",
  },
  ar: {
    brand_sub: "ATHAR",
    nav_crafts: "الحرف",
    nav_courses: "الدورات",
    nav_workshops: "الورشات",
    nav_knowledge: "خريطة المعرفة",
    nav_dashboard: "لوحة التعلم",
    nav_tutor: "المساعد الذكي",
    nav_admin: "الإدارة",
    nav_profile: "الملف الشخصي",
    nav_mission: "الرسالة",
    nav_signin: "تسجيل الدخول",
    nav_register: "ابدأ الآن",
    nav_signout: "خروج",
    auth_login_title: "تسجيل الدخول إلى أثر",
    auth_login_description:
      "تابع تقدمك التعليمي وورشاتك المحفوظة واستفد من المساعد الذكي الموثق بالمصادر.",
    auth_email: "البريد الإلكتروني",
    auth_email_placeholder: "you@example.org",
    auth_password: "كلمة المرور",
    auth_signing_in: "جارٍ تسجيل الدخول...",
    auth_sign_in: "تسجيل الدخول",
    auth_login_error: "تعذر تسجيل الدخول.",
    auth_demo_accounts: "حسابات تجريبية للتطوير:",
    auth_demo_learner: "متعلم:",
    auth_demo_reviewer: "مراجع:",
    auth_demo_admin: "مدير:",
    auth_new_to_athar: "جديد على أثر؟",
    auth_create_account: "إنشاء حساب",
    auth_register_title: "أنشئ ملفك التعليمي",
    auth_register_description:
      "تابع مهاراتك واحفظ مشاريع الزليج والنجارة وتعلم بمساعدة ذكاء اصطناعي موثق بالمصادر.",
    auth_full_name: "الاسم الكامل",
    auth_password_min: "كلمة المرور (8 أحرف على الأقل)",
    auth_preferred_language: "اللغة المفضلة",
    auth_creating_account: "جارٍ إنشاء الحساب...",
    auth_already_account: "لديك حساب بالفعل؟",
    auth_registration_error: "تعذر إنشاء الحساب.",
    hero_eyebrow: "وُلد في المغرب. بُني للإنسانية.",
    hero_title: "المستقبل يُبنى على المعرفة الإنسانية.",
    hero_desc:
      "تحوّل منصة أثر الخبرات الحقيقية إلى مسارات تعليمية منظمة، ومساعد ذكي موثق بالمصادر، وورشات تفاعلية لصون الحرف ونقلها للأجيال القادمة.",
    hero_cta_primary: "استكشف الحرف",
    hero_cta_secondary: "ادخل الورشة",
    problem_title: "تضيع الخبرات القيمة حين تبقى دون توثيق",
    problem_desc:
      "يمتلك المعلمون والحرفيون عقوداً من التجربة العملية. تعمل أثر على تحويل المعرفة المصرّح بها إلى تعلم عملي تفاعلي موثق.",
    lifecycle_title: "من الخبرة الإنسانية إلى أثر دائم",
    featured_crafts: "الحرف الرائدة",
    workshop_preview_title: "الورشات الافتراضية التفاعلية",
    workshop_preview_desc:
      "تدرّب على الهندسة والتماثل والقياس والتجميع الرقمي عبر قواعد تحقق رياضية دقيقة.",
    footer_tagline: "لا ينبغي للمعرفة الإنسانية أن تضيع أبداً. احفظ. تعلّم. تدرّب. مكّن.",
    proof_rights: "احترام الحقوق من البداية",
    proof_languages: "العربية والفرنسية والإنجليزية",
    proof_practice: "تعلّم ثم طبّق",
    menu_open: "افتح قائمة التنقل",
    menu_close: "أغلق قائمة التنقل",
    theme_toggle: "تغيير مظهر الألوان",
    language_label: "تغيير اللغة إلى",
    offline_notice: "أنت غير متصل. أعد الاتصال لاستخدام الدورات والميزات الشخصية؛ لا تُحفظ البيانات الخاصة دون اتصال.",
    geometry_label: "هندسة مغربية",
    symmetry_label: "تماثل ثماني",
    rotation_label: "دوران المربع",
    rotate_star: "أدر المربع الثاني لتشكيل نجمة الخاتم",
    star_formed: "45 درجة بالضبط — تشكّلت نجمة الخاتم المغربية ذات الرؤوس الثمانية.",
    star_instruction: "حرّك المؤشر إلى 45 درجة لتشكيل نجمة الخاتم التقليدية.",
    mission_label: "رسالتنا",
    mission_detail:
      "لا تستبدل أثر الحرفيين، ولا تجمع الفيديوهات المحمية، ولا تدّعي أن اختباراً يمنح مهارة عملية. نحفظ مصدر كل درس، ونخضعه للمراجعة البشرية، ونقرنه بتدريب رقمي صريح.",
    crafts_label: "اكتشف تراثاً حياً",
    crafts_view_all: "اكتشف كل الحرف",
    craft_explore: "اكتشف الحرفة",
    craft_workshop: "افتح الورشة",
    lifecycle_label: "رحلة تعلّم هادفة",
    step_capture: "التوثيق",
    step_capture_desc: "فيديوهات ونصوص ووثائق خبراء مرخّص بها.",
    step_understand: "الفهم",
    step_understand_desc: "حفظ المصطلحات والمواد والأدوات وإرشادات السلامة.",
    step_structure: "التنظيم",
    step_structure_desc: "تحويل المعرفة المراجعة إلى دروس ومسارات تعليمية.",
    step_learn: "التعلّم",
    step_learn_desc: "دروس واضحة قابلة للبحث بثلاث لغات.",
    step_practice: "التدريب",
    step_practice_desc: "تنمية الثقة عبر ورشات رقمية تفاعلية.",
    step_validate: "التحقق",
    step_validate_desc: "مصادر موثقة ومراجعة بشرية وتقييمات مفيدة.",
    step_connect: "التواصل",
    step_connect_desc: "تقريب الحرفيين والمتعلمين والمجتمعات.",
    step_empower: "التمكين",
    step_empower_desc: "نقل الفهم العملي إلى الأجيال القادمة.",
    workshop_label: "الورشة الرقمية",
    zellige_title: "استوديو الزليج",
    zellige_desc:
      "اكتشف الهندسة الدقيقة والتماثل الرباعي والثماني وفحص التداخل والتراجع والتصدير.",
    woodworking_title: "استوديو النجارة",
    woodworking_desc:
      "تدرّب على تركيب مقعد ثلاثي الأبعاد مع نقاط تثبيت وقياسات وبديل ثنائي الأبعاد.",
    workshop_zellige_cta: "ابدأ استوديو الزليج",
    workshop_woodworking_cta: "ابدأ استوديو النجارة",
    closing_label: "لنواصل نقل المعرفة",
    closing_title: "ابدأ بحرفة، وانقل معرفتها إلى المستقبل.",
    closing_desc:
      "اكتشف الحرف المغربية عبر تعلم موثق وممارسة رقمية تفاعلية.",
    closing_cta: "اكتشف أثر",
    footer_origin: "وُلدت في المغرب وبُنيت للإنسانية. تطوير",
    footer_platform: "المنصة",
    footer_catalog: "دليل الحرف",
    footer_courses: "الدورات المنظمة",
    footer_workshops: "الورشات الافتراضية",
    footer_knowledge: "خريطة المعرفة",
    footer_roadmap: "خارطة الطريق",
    footer_governance: "الحوكمة",
    footer_mission: "الرسالة والتراث",
    footer_rights: "سياسة المحتوى والحقوق",
    footer_privacy: "الخصوصية (القانون 09-08)",
    footer_terms: "الشروط وإرشادات السلامة",
    footer_about: "حول أثر",
    footer_license: "منصة تعليمية مفتوحة بترخيص MIT.",
    footer_safety: "تدعم المحاكاة الرقمية التعلم النظري ولا تمنح شهادة في إتقان الحرف الواقعية.",
  },
};

interface I18nCtx {
  locale: Locale;
  dir: "ltr" | "rtl";
  setLocale: (l: Locale) => void;
  t: (key: string) => string;
}

const I18nContext = createContext<I18nCtx>({
  locale: "en",
  dir: "ltr",
  setLocale: () => {},
  t: (k) => k,
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("en");

  useEffect(() => {
    const saved = window.localStorage.getItem("athar_locale") as Locale | null;
    if (saved === "en" || saved === "fr" || saved === "ar") {
      setLocaleState(saved);
    }
  }, []);

  const dir: "ltr" | "rtl" = locale === "ar" ? "rtl" : "ltr";

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
  }, [locale, dir]);

  const setLocale = (l: Locale) => {
    setLocaleState(l);
    window.localStorage.setItem("athar_locale", l);
  };

  const t = (key: string) => TRANSLATIONS[locale][key] ?? TRANSLATIONS.en[key] ?? key;

  return (
    <I18nContext.Provider value={{ locale, dir, setLocale, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  return useContext(I18nContext);
}
