import type { Metadata } from "next";
import { DocPage } from "@/components/DocPage";
import { STAR_POINTS } from "@/components/Logo";
import type { Key } from "@/i18n/messages";
import { PROJECT } from "@/lib/project";
import { getI18n } from "@/lib/server";

/** The five levels in the order they are built. What works is listed apart from what does not exist yet. */
const LEVELS: {
  id: "keep" | "learn" | "see" | "meet" | "join";
  state: "built" | "begun" | "later";
  works?: Key[];
  comes: Key[];
}[] = [
  {
    id: "keep",
    state: "built",
    works: ["pages.roadmap.keep.atlas", "pages.roadmap.keep.pipeline"],
    comes: ["pages.roadmap.keep.first", "pages.roadmap.keep.interview", "pages.roadmap.keep.languages"],
  },
  {
    id: "learn",
    state: "built",
    works: [
      "pages.roadmap.learn.lessons",
      "pages.roadmap.learn.studios",
      "pages.roadmap.learn.books",
      "pages.roadmap.learn.mentor",
      "pages.roadmap.learn.accounts",
    ],
    comes: ["pages.roadmap.learn.benches"],
  },
  {
    id: "see",
    state: "begun",
    works: ["pages.roadmap.see.gestures", "pages.roadmap.see.given", "pages.roadmap.see.hand"],
    comes: [
      "pages.roadmap.see.benches",
      "pages.roadmap.see.tool",
      "pages.roadmap.see.piece",
      "pages.roadmap.see.films",
    ],
  },
  {
    id: "meet",
    state: "begun",
    works: ["pages.roadmap.meet.places", "pages.roadmap.meet.notebook"],
    comes: [
      "pages.roadmap.meet.real",
      "pages.roadmap.meet.pay",
      "pages.roadmap.meet.law",
      "pages.roadmap.meet.young",
      "pages.roadmap.meet.far",
    ],
  },
  { id: "join", state: "later", comes: ["pages.roadmap.join.world", "pages.roadmap.join.words"] },
];

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("pages.roadmap.title"), description: t("pages.roadmap.lead") };
}

export default async function RoadmapPage() {
  const { t } = await getI18n();
  const list = (title: string, items: Key[]) => (
    <>
      <h3 className="mt-5 font-semibold">{title}</h3>
      <ul className="mt-2">
        {items.map((key) => (
          <li key={key}>{t(key)}</li>
        ))}
      </ul>
    </>
  );
  return (
    <DocPage group="project" path="/roadmap" title={t("pages.roadmap.title")} lead={t("pages.roadmap.lead")}>
      <ol className="plain levels">
        {LEVELS.map(({ id, state, works, comes }) => (
          <li key={id} className="level" data-state={state}>
            {/* glazed once the level is built, its heart laid once it has begun, only drawn until then */}
            <svg viewBox="-6 -6 60 60" aria-hidden="true" className="level-star">
              <polygon points={STAR_POINTS} strokeLinejoin="round" />
              {state === "begun" && (
                <polygon points={STAR_POINTS} transform="translate(13 13) scale(0.46)" className="level-heart" />
              )}
            </svg>
            <div>
              <h2 className="text-2xl">{t(`pages.roadmap.${id}.title`)}</h2>
              <p className="mt-1 text-sm font-semibold">{t(`pages.roadmap.state.${state}`)}</p>
              <p className="mt-3 text-muted">{t(`pages.roadmap.${id}.lead`)}</p>
              {works && list(t("pages.roadmap.works"), works)}
              {list(t("pages.roadmap.comes"), comes)}
            </div>
          </li>
        ))}
      </ol>
      <p style={{ marginTop: "2.6rem" }} className="text-muted">
        {t("pages.roadmap.note")}{" "}
        <a href={`${PROJECT.repository}/blob/main/ROADMAP.md`} target="_blank" rel="noopener noreferrer">
          ROADMAP.md
        </a>
      </p>
    </DocPage>
  );
}
