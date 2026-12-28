/** Every word the film writes on the screen, in the languages it is made in: Moroccan Arabic and English. What is
 * said is in `sound/`. The demonstration recording is in the standard Arabic that the application reads and writes. */
const en = {
  atlas: "46 crafts, and how much of each is safe",
  zellige: {
    turn: "Turn it until it fits",
    measured: "The engine measures the work",
    seen: "Set face down, then seen",
  },
  stool: {
    parts: "Eleven parts, sixteen joints",
    closed: "One closing move",
    apart: "Drawn apart, from every side",
    list: "Real measurements",
  },
  engine: {
    speech: "Speech becomes text",
    synthetic: "Demonstration recording, spoken by a computer",
    draft: "Then a draft lesson, with questions",
    published: "A reviewer publishes it",
    graph: "Each lesson leads to a gesture",
    ask: "Ask the mentor",
    answer: "Every answer shows its passage",
    wall: "Every star is something you learned",
  },
  next: {
    title: "Coming next",
    note: "Planned, not built yet",
    parts: ["Computer vision", "Real-time practical coaching", "Artisan ecosystem", "Global knowledge preservation"],
  },
  mission: ["Preserve knowledge.", "Empower generations."],
  author: "Created by Walid Chyboub",
  voice: "The voice is synthetic",
  demonstration: {
    notice: "Demonstration recording, drawn and spoken by a computer for the ATHAR film. Not a practitioner.",
    parts: ["The first square", "The second square", "The sixteen sides"],
  },
};

const ar: typeof en = {
  atlas: "46 حرفة، وشحال محفوظ من كل وحدة",
  zellige: {
    turn: "دوّرو القطعة حتى تجي فبلاصتها",
    measured: "البرنامج كيقيس دقة الخدمة",
    seen: "كيتركّب مقلوب، ومن بعد كيبان",
  },
  stool: {
    parts: "11 قطعة و16 وصلة",
    closed: "حركة وحدة كتجمع كلشي",
    apart: "مفكّك، وكيبان من كل جيهة",
    list: "قياسات حقيقية",
  },
  engine: {
    speech: "الهضرة كتولّي كتابة",
    synthetic: "تسجيل توضيحي بصوت ديال الحاسوب",
    draft: "ومن بعد مسودّة درس، مع أسئلة",
    published: "ما كيتنشر والو بلا ما يراجعو إنسان",
    graph: "كل درس كيوصّل لحركة ديال اليد",
    ask: "سوّلو المرشد",
    answer: "كل جواب كيبيّن منين جا",
    wall: "كل نجمة حاجة تعلّمتوها",
  },
  next: {
    title: "شنو جاي",
    note: "مخطّط ليه، ومازال ما تبنى",
    parts: ["الرؤية الحاسوبية", "توجيه عملي لحظة بلحظة", "منظومة للحرفيين", "حفظ المعرفة فالعالم كامل"],
  },
  mission: ["نحافظو على المعرفة،", "ونبنيو بيها الأجيال."],
  author: "تصميم وتطوير Walid Chyboub",
  voice: "الصوت مصنوع بالحاسوب",
  demonstration: {
    notice: "تسجيل توضيحي رسمه حاسوب ونطق به، أُعدّ لفيلم أثر. ليس فيه أيّ حرفيّ.",
    parts: ["المربّع الأوّل", "المربّع الثاني", "الأضلاع الستة عشر"],
  },
};

export const WORDS = { ar, en };
