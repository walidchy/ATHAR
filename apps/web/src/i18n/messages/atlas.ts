import { m } from "@/i18n";

export const atlas = {
  eyebrow: m("Atlas", "Atlas", "الأطلس"),
  title: m(
    "Every craft we know of, and how much of it is safe",
    "Tous les métiers que nous connaissons, et ce qui en est sauvé",
    "كل الحرف التي نعرفها، وما حُفظ منها",
  ),
  body: m(
    "A star stays raw clay until someone records the gesture. It takes its glaze when lessons and a studio are open.",
    "Une étoile reste en terre crue tant que personne n'a enregistré le geste. Elle prend son émail quand des leçons et un atelier sont ouverts.",
    "تبقى النجمة طيناً خاماً إلى أن يسجّل أحدٌ الحركة. وتأخذ طلاءها حين تُفتح الدروس والورشة.",
  ),
  search: m("Search a craft or a city", "Chercher un métier ou une ville", "ابحث عن حرفة أو مدينة"),
  level: m("Level", "Niveau", "المستوى"),
  family: m("Family", "Famille", "العائلة"),
  status: m("Status", "Statut", "الحالة"),
  allFamilies: m("All families", "Toutes les familles", "كل العائلات"),
  allStatuses: m("All statuses", "Tous les statuts", "كل الحالات"),
  clear: m("Clear filters", "Effacer les filtres", "امسح التصفية"),
  shown: m("{n} of {total} crafts", "{n} métiers sur {total}", "{n} من {total} حرفة"),
  place: m("Place: {name}", "Lieu : {name}", "المكان: {name}"),
  mapLabel: m(
    "Coast of Morocco, with each craft where public sources place it",
    "Côte du Maroc, avec chaque métier là où les sources publiques le situent",
    "ساحل المغرب، وكل حرفة حيث تضعها المصادر العلنية",
  ),
  mapHint: m("Choose a place to see its crafts.", "Choisissez un lieu pour voir ses métiers.", "اختر مكاناً لترى حرفه."),
  unplaced: m("No place recorded yet", "Pas encore de lieu connu", "لا مكان مسجَّل بعد"),
  unplacedBody: m(
    "one:{n} craft is listed without a place. Tell us where it is practised.|other:{n} crafts are listed without a place. Tell us where they are practised.",
    "one:{n} métier figure sans lieu. Dites-nous où il se pratique.|other:{n} métiers figurent sans lieu. Dites-nous où ils se pratiquent.",
    "one:حرفة واحدة مدرجة بلا مكان. أخبرنا أين تُمارَس.|two:حرفتان مدرجتان بلا مكان. أخبرنا أين تُمارَسان.|few:{n} حرف مدرجة بلا مكان. أخبرنا أين تُمارَس.|many:{n} حرفة مدرجة بلا مكان. أخبرنا أين تُمارَس.|other:{n} حرفة مدرجة بلا مكان. أخبرنا أين تُمارَس.",
  ),
  coast: m(
    "Coastline: Natural Earth, public domain. No border is drawn.",
    "Trait de côte : Natural Earth, domaine public. Aucune frontière n'est tracée.",
    "خط الساحل: Natural Earth، ملك عام. لا تُرسم أي حدود.",
  ),
  since: m(
    "In the national programme since {year}",
    "Au programme national depuis {year}",
    "ضمن البرنامج الوطني منذ {year}",
  ),
  none: m("No craft matches these filters.", "Aucun métier ne correspond à ces filtres.", "لا حرفة تطابق هذه التصفية."),
  missing: m("Is a craft missing?", "Un métier manque ?", "هل تنقص حرفة؟"),
  missingBody: m(
    "Name it in two minutes. It will take its place on the wall as raw clay.",
    "Nommez-le en deux minutes. Il prendra sa place sur le mur, en terre crue.",
    "سمِّها في دقيقتين. ستأخذ مكانها على الجدار طيناً خاماً.",
  ),
  name: m("Name a craft", "Nommer un métier", "سمِّ حرفة"),
  open: m("Open the world of {name}", "Ouvrir le monde de {name}", "افتح عالم {name}"),
  nCrafts: m(
    "one:{n} craft here|other:{n} crafts here",
    "one:{n} métier ici|other:{n} métiers ici",
    "one:حرفة واحدة هنا|two:حرفتان هنا|few:{n} حرف هنا|many:{n} حرفة هنا|other:{n} حرفة هنا",
  ),
} as const;
