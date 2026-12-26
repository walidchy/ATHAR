import type { Metadata } from "next";
import { DocPage } from "@/components/DocPage";
import { STAR_POINTS } from "@/components/Logo";
import type { Key } from "@/i18n/messages";
import { PROJECT } from "@/lib/project";
import { getI18n } from "@/lib/server";

type Stage = "built" | "next" | "later";

const STAGES: [Stage, Key[]][] = [
  [
    "built",
    [
      "pages.roadmap.built.atlas",
      "pages.roadmap.built.lessons",
      "pages.roadmap.built.studios",
      "pages.roadmap.built.mentor",
      "pages.roadmap.built.pipeline",
      "pages.roadmap.built.accounts",
    ],
  ],
  [
    "next",
    [
      "pages.roadmap.next.first",
      "pages.roadmap.next.interview",
      "pages.roadmap.next.languages",
      "pages.roadmap.next.benches",
    ],
  ],
  ["later", ["pages.roadmap.later.hand", "pages.roadmap.later.people", "pages.roadmap.later.world"]],
];

/** Full when it is built, an outline when it is next, a broken outline when it is only intended. */
function StageMark({ stage }: { stage: Stage }) {
  return (
    <svg width="20" height="20" viewBox="-6 -6 60 60" aria-hidden="true" className="shrink-0">
      <polygon
        points={STAR_POINTS}
        fill={stage === "built" ? "var(--env-accent)" : "none"}
        stroke="var(--env-accent)"
        strokeWidth={stage === "built" ? 0 : 5}
        strokeDasharray={stage === "later" ? "7 7" : undefined}
        strokeLinejoin="round"
      />
    </svg>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("pages.roadmap.title"), description: t("pages.roadmap.lead") };
}

export default async function RoadmapPage() {
  const { t } = await getI18n();
  return (
    <DocPage group="project" path="/roadmap" title={t("pages.roadmap.title")} lead={t("pages.roadmap.lead")}>
      {STAGES.map(([stage, items]) => (
        <section key={stage} aria-labelledby={`stage-${stage}`} style={{ marginTop: "2.6rem" }}>
          <h2 id={`stage-${stage}`} className="flex items-center gap-2.5 text-2xl">
            <StageMark stage={stage} />
            {t(`pages.roadmap.${stage}.title`)}
          </h2>
          <ul className="mt-4">
            {items.map((key) => (
              <li key={key}>{t(key)}</li>
            ))}
          </ul>
        </section>
      ))}
      <p style={{ marginTop: "2.6rem" }} className="text-muted">
        {t("pages.roadmap.note")}{" "}
        <a href={`${PROJECT.repository}/blob/main/ROADMAP.md`} target="_blank" rel="noopener noreferrer">
          ROADMAP.md
        </a>
      </p>
    </DocPage>
  );
}
