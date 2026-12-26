import type { Metadata } from "next";
import Link from "next/link";
import { DocPage } from "@/components/DocPage";
import { LevelStar } from "@/components/ui";
import { formatMonth, number } from "@/lib/format";
import { getI18n, serverApi } from "@/lib/server";
import type { Atlas, Level } from "@/lib/types";

/** The four things ATHAR does to a craft, in the order it does them: the levels of the wall. */
const WORK: [Level, "name" | "source" | "record" | "teach"][] = [
  ["named", "name"],
  ["sourced", "source"],
  ["recorded", "record"],
  ["taught", "teach"],
];

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("pages.mission.title"), description: t("brand.tagline") };
}

export default async function MissionPage() {
  const [{ t, locale }, atlas] = await Promise.all([getI18n(), serverApi<Atlas>("/atlas")]);
  const programme = atlas?.programme;

  return (
    <DocPage group="project" path="/mission" title={t("pages.mission.title")} lead={t("brand.tagline")}>
      <h2>{t("pages.mission.problem.title")}</h2>
      <p>{t("pages.mission.problem.p1")}</p>
      {programme && (
        <>
          <p>
            {t("pages.mission.problem.p2", {
              name: programme.name,
              covered: number(programme.crafts_covered, locale),
              preserved: number(programme.crafts_preserved, locale),
              asOf: formatMonth(programme.as_of, locale),
            })}
          </p>
          <p className="text-sm text-muted">{t("pages.mission.problem.sources")}</p>
          <ul className="text-sm" style={{ marginTop: "0.3rem" }}>
            {programme.sources.map((source) => (
              <li key={source.url}>
                <a href={source.url} target="_blank" rel="noopener noreferrer">
                  {source.publisher}, {formatMonth(source.date, locale)}
                </a>
              </li>
            ))}
          </ul>
        </>
      )}

      <h2>{t("pages.mission.work.title")}</h2>
      <ol className="plain">
        {WORK.map(([level, key]) => (
          <li key={key} className="grid grid-cols-[1.4rem_minmax(0,1fr)] gap-x-2">
            <LevelStar level={level} size={16} className="mt-[0.35em]" />
            <span>{t(`pages.mission.work.${key}`)}</span>
          </li>
        ))}
      </ol>

      <h2>{t("pages.mission.rules.title")}</h2>
      <ul>
        <li>{t("pages.mission.rules.beside")}</li>
        <li>{t("pages.mission.rules.invent")}</li>
        <li>{t("pages.mission.rules.rights")}</li>
        <li>{t("pages.mission.rules.screen")}</li>
      </ul>

      <p style={{ marginTop: "2.6rem" }} className="display text-xl leading-snug">
        {t("pages.mission.closing")}
      </p>

      <p className="flex flex-wrap gap-3 pt-6">
        <Link href="/contribute" className="btn btn-env">
          {t("pages.mission.next.contribute")}
        </Link>
        <Link href="/roadmap" className="btn btn-ghost">
          {t("pages.mission.next.roadmap")}
        </Link>
      </p>
    </DocPage>
  );
}
