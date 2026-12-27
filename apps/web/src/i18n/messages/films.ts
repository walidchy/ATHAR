import { m } from "@/i18n";

/** Films of a craft that others published on YouTube. */
export const films = {
  title: m("Hands at work", "Des mains à l'ouvrage", "أيدٍ تعمل"),
  lead: m(
    "one:{n} film of a craft on this wall. Someone else made it, and it plays here from where they published it.|other:{n} films of the crafts on this wall. Others made them, and they play here from where they are published.",
    "one:{n} film d'un métier de ce mur. D'autres l'ont réalisé, et il se lit ici depuis l'endroit où il est publié.|other:{n} films des métiers de ce mur. D'autres les ont réalisés, et ils se lisent ici depuis l'endroit où ils sont publiés.",
    "one:فيلم واحد عن حرفة من هذا الجدار. أنجزه غيرنا، ويُعرض هنا من حيث نُشر.|two:فيلمان عن حرف هذا الجدار. أنجزهما غيرنا، ويُعرضان هنا من حيث نُشرا.|few:{n} أفلام عن حرف هذا الجدار. أنجزها غيرنا، وتُعرض هنا من حيث نُشرت.|many:{n} فيلماً عن حرف هذا الجدار. أنجزها غيرنا، وتُعرض هنا من حيث نُشرت.|other:{n} فيلم عن حرف هذا الجدار. أنجزها غيرنا، وتُعرض هنا من حيث نُشرت.",
  ),
  play: m("Play the film: {name}", "Lire le film : {name}", "شغّل الفيلم: {name}"),
  stop: m("Close the player", "Fermer le lecteur", "أغلق المشغّل"),
  others: m("Other films of this craft", "D'autres films de ce métier", "أفلام أخرى عن هذه الحرفة"),
  by: m("Published by {name}", "Publié par {name}", "نشره {name}"),
  length: m("Length", "Durée", "المدة"),
  spoken: m("Spoken in {language}", "Parlé en {language}", "بالصوت: {language}"),
  subtitles: m("Subtitles in {language}", "Sous-titres en {language}", "ترجمة مكتوبة: {language}"),
  onYouTube: m("on YouTube, in a new tab", "sur YouTube, dans un nouvel onglet", "على يوتيوب، في لسان جديد"),
  note: m(
    "ATHAR keeps no copy. Pressing play loads YouTube's player.",
    "ATHAR n'en garde aucune copie. La lecture charge le lecteur de YouTube.",
    "لا يحتفظ أثر بأي نسخة. التشغيل يحمّل مشغّل يوتيوب.",
  ),
  privacy: m("What YouTube then receives", "Ce que YouTube reçoit alors", "ما يتلقّاه يوتيوب حينها"),
  none: m(
    "We know of no film of this craft.",
    "Nous ne connaissons aucun film de ce métier.",
    "لا نعرف أي فيلم عن هذه الحرفة.",
  ),
  noneBody: m(
    "Have you seen one, or made one? Send us its address.",
    "En avez-vous vu un, ou fait un ? Envoyez-nous son adresse.",
    "هل رأيت واحداً أو أنجزته؟ أرسل إلينا عنوانه.",
  ),
  noneAction: m("Tell us about a film", "Signaler un film", "دلّنا على فيلم"),
  family: m("Family", "Famille", "العائلة"),
  all: m("All", "Tous", "الكل"),
  follow: m(
    "Only films in {language}, by voice or subtitles",
    "Seulement les films en {language}, par la voix ou les sous-titres",
    "الأفلام بـ{language} فقط، صوتاً أو ترجمة",
  ),
  shown: m(
    "one:{n} film|other:{n} films",
    "one:{n} film|other:{n} films",
    "one:فيلم واحد|two:فيلمان|few:{n} أفلام|many:{n} فيلماً|other:{n} فيلم",
  ),
  more: m(
    "one:Show {n} more film|other:Show {n} more films",
    "one:Montrer {n} autre film|other:Montrer {n} autres films",
    "one:أظهر فيلماً آخر|two:أظهر فيلمين آخرين|few:أظهر {n} أفلام أخرى|many:أظهر {n} فيلماً آخر|other:أظهر {n} فيلم آخر",
  ),
  empty: m("No film matches.", "Aucun film ne correspond.", "لا فيلم مطابق."),
  reset: m("Show every film", "Montrer tous les films", "أظهر كل الأفلام"),
  open: m("Open the craft: {name}", "Ouvrir le métier : {name}", "افتح الحرفة: {name}"),
  missing: m("Not filmed, as far as we know", "Pas filmés, à notre connaissance", "لم تُصوَّر، على حد علمنا"),
  missingBody: m(
    "one:{n} craft of the wall has no film here. If you know of one, or if a film above is beside the wrong craft, write to us.|other:{n} crafts of the wall have no film here. If you know of one, or if a film above is beside the wrong craft, write to us.",
    "one:{n} métier du mur n'a pas de film ici. Si vous en connaissez un, ou si un film ci-dessus accompagne le mauvais métier, écrivez-nous.|other:{n} métiers du mur n'ont pas de film ici. Si vous en connaissez un, ou si un film ci-dessus accompagne le mauvais métier, écrivez-nous.",
    "one:حرفة واحدة من الجدار بلا فيلم هنا. إن كنت تعرف فيلماً عنها، أو رأيت أعلاه فيلماً في غير حرفته، فاكتب إلينا.|two:حرفتان من الجدار بلا فيلم هنا. إن كنت تعرف فيلماً عنهما، أو رأيت أعلاه فيلماً في غير حرفته، فاكتب إلينا.|few:{n} حرف من الجدار بلا فيلم هنا. إن كنت تعرف فيلماً عنها، أو رأيت أعلاه فيلماً في غير حرفته، فاكتب إلينا.|many:{n} حرفة من الجدار بلا فيلم هنا. إن كنت تعرف فيلماً عنها، أو رأيت أعلاه فيلماً في غير حرفته، فاكتب إلينا.|other:{n} حرفة من الجدار بلا فيلم هنا. إن كنت تعرف فيلماً عنها، أو رأيت أعلاه فيلماً في غير حرفته، فاكتب إلينا.",
  ),
} as const;
