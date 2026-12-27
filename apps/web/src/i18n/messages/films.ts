import { m } from "@/i18n";

/** Films of a craft that others published on YouTube. */
export const films = {
  title: m("Hands at work", "Des mains à l'ouvrage", "أيدٍ تعمل"),
  lead: m(
    "one:{n} film of a craft on this wall, made by someone else and shown here where it is published.|other:{n} films of the crafts on this wall, made by others and shown here from where they are published. Each was watched and chosen one by one.",
    "one:{n} film d'un métier de ce mur, réalisé par d'autres et montré là où il est publié.|other:{n} films des métiers de ce mur, réalisés par d'autres et montrés là où ils sont publiés. Chacun a été regardé et choisi.",
    "one:فيلم واحد عن حرفة من هذا الجدار، أنجزه غيرنا ويُعرض من حيث نُشر.|two:فيلمان عن حرف هذا الجدار، أنجزهما غيرنا ويُعرضان من حيث نُشرا.|few:{n} أفلام عن حرف هذا الجدار، أنجزها غيرنا وتُعرض من حيث نُشرت. شوهد كل منها واختير على حدة.|many:{n} فيلماً عن حرف هذا الجدار، أنجزها غيرنا وتُعرض من حيث نُشرت. شوهد كل منها واختير على حدة.|other:{n} فيلم عن حرف هذا الجدار، أنجزها غيرنا وتُعرض من حيث نُشرت. شوهد كل منها واختير على حدة.",
  ),
  play: m("Play the film: {name}", "Lire le film : {name}", "شغّل الفيلم: {name}"),
  stop: m("Close the player", "Fermer le lecteur", "أغلق المشغّل"),
  others: m("Other films of this craft", "D'autres films de ce métier", "أفلام أخرى عن هذه الحرفة"),
  by: m("Published by {name}", "Publié par {name}", "نشره {name}"),
  length: m("Length", "Durée", "المدة"),
  spoken: m("Spoken in {language}", "Parlé en {language}", "بالصوت: {language}"),
  subtitles: m("Subtitles in {language}", "Sous-titres en {language}", "ترجمة مكتوبة: {language}"),
  youtube: m("Watch on YouTube", "Voir sur YouTube", "شاهده على يوتيوب"),
  note: m(
    "ATHAR keeps no copy. Pressing play loads YouTube's player.",
    "ATHAR n'en garde aucune copie. La lecture charge le lecteur de YouTube.",
    "لا يحتفظ أثر بأي نسخة. التشغيل يحمّل مشغّل يوتيوب.",
  ),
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
  empty: m("No film matches.", "Aucun film ne correspond.", "لا فيلم مطابق."),
  reset: m("Show every film", "Montrer tous les films", "أظهر كل الأفلام"),
  open: m("Open the craft: {name}", "Ouvrir le métier : {name}", "افتح الحرفة: {name}"),
  missing: m("Not filmed, as far as we know", "Pas filmés, à notre connaissance", "لم تُصوَّر، على حد علمنا"),
  missingBody: m(
    "one:{n} craft of the wall has no film here. If you know of one, send us its address.|other:{n} crafts of the wall have no film here. If you know of one, send us its address.",
    "one:{n} métier du mur n'a pas de film ici. Si vous en connaissez un, envoyez-nous son adresse.|other:{n} métiers du mur n'ont pas de film ici. Si vous en connaissez un, envoyez-nous son adresse.",
    "one:حرفة واحدة من الجدار بلا فيلم هنا. إن كنت تعرف فيلماً فأرسل إلينا عنوانه.|two:حرفتان من الجدار بلا فيلم هنا. إن كنت تعرف فيلماً فأرسل إلينا عنوانه.|few:{n} حرف من الجدار بلا فيلم هنا. إن كنت تعرف فيلماً فأرسل إلينا عنوانه.|many:{n} حرفة من الجدار بلا فيلم هنا. إن كنت تعرف فيلماً فأرسل إلينا عنوانه.|other:{n} حرفة من الجدار بلا فيلم هنا. إن كنت تعرف فيلماً فأرسل إلينا عنوانه.",
  ),
} as const;
