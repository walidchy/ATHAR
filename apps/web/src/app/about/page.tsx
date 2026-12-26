import type { Metadata } from "next";
import Link from "next/link";
import { DocPage } from "@/components/DocPage";
import { LevelStar } from "@/components/ui";
import { number } from "@/lib/format";
import type { CourseItem } from "@/lib/learn";
import { PROJECT } from "@/lib/project";
import { getI18n, serverApi } from "@/lib/server";
import type { Atlas, Level, WorkshopCard } from "@/lib/types";

const LEVELS: Level[] = ["named", "sourced", "recorded", "taught"];

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("pages.about.title"), description: t("pages.about.lead") };
}

export default async function AboutPage() {
  const [{ t, locale }, atlas, courses, workshops] = await Promise.all([
    getI18n(),
    serverApi<Atlas>("/atlas"),
    serverApi<CourseItem[]>("/courses"),
    serverApi<WorkshopCard[]>("/workshops"),
  ]);
  // Said only while it is true: a published recording that is not a sample ends this note.
  const recorded = courses?.some((course) => course.origin === "recording" && !course.is_sample);
  const samples = courses?.some((course) => course.is_sample);

  return (
    <DocPage group="project" path="/about" title={t("pages.about.title")} lead={t("pages.about.lead")}>
      <h2>{t("pages.about.today.title")}</h2>
      <p>{t("pages.about.today.body")}</p>

      {atlas && (
        <>
          <h3>{t("pages.about.today.onTheWall")}</h3>
          {/* The same wall as the atlas, small: what the numbers below add up to, seen at once. */}
          <figure className="mt-5">
            <div className="flex flex-wrap gap-1" aria-hidden="true">
              {LEVELS.flatMap((level) =>
                atlas.crafts
                  .filter((craft) => craft.level === level)
                  .map((craft) => <LevelStar key={craft.slug} level={level} size={20} />),
              )}
            </div>
            <figcaption className="mt-3 text-sm text-muted">
              {t("pages.about.today.stars", { n: number(atlas.counts.total, locale) })}
            </figcaption>
          </figure>
          <ul className="plain">
            {LEVELS.map((level) => (
              <li key={level} className="grid grid-cols-[1.4rem_2.5rem_minmax(0,1fr)] gap-x-2">
                <LevelStar level={level} size={16} className="mt-[0.35em]" />
                <span className="text-end font-semibold tabular-nums">
                  {number(atlas.counts.by_level[level], locale)}
                </span>
                <span>
                  <strong className="font-semibold">{t(`level.${level}`)}</strong>{" "}
                  <span className="text-muted">{t(`levelHelp.${level}`)}</span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      {courses && workshops && (
        <>
          <h3>{t("pages.about.today.toLearn")}</h3>
          <ul>
            <li>
              <Link href="/courses">
                {t("pages.count.lessons", { n: courses.reduce((sum, course) => sum + course.lesson_count, 0) })}
              </Link>
            </li>
            <li>
              <Link href="/workshops">{t("pages.count.studios", { n: workshops.length })}</Link>
            </li>
          </ul>
        </>
      )}

      {courses && !recorded && (
        <>
          <h2>{t("pages.about.sample.title")}</h2>
          <p>
            {t("pages.about.sample.none")} {samples && t("pages.about.sample.body")}
          </p>
        </>
      )}

      <h2>{t("pages.about.not.title")}</h2>
      <ul>
        <li>{t("pages.about.not.school")}</li>
        <li>{t("pages.about.not.master")}</li>
        <li>{t("pages.about.not.video")}</li>
        <li>{t("pages.about.not.official")}</li>
      </ul>

      <h2>{t("pages.about.who.title")}</h2>
      <p>{t("pages.about.who.body", { name: PROJECT.maintainer, license: PROJECT.license })}</p>
      <ul>
        <li>
          <a href={PROJECT.site} target="_blank" rel="noopener noreferrer">
            {t("pages.about.who.site")}
          </a>
        </li>
        <li>
          <a href={PROJECT.repository} target="_blank" rel="noopener noreferrer">
            {t("pages.about.who.code")}
          </a>
        </li>
      </ul>

      <p className="flex flex-wrap gap-3 pt-6">
        <Link href="/crafts" className="btn btn-env">
          {t("pages.about.next.atlas")}
        </Link>
        <Link href="/mission" className="btn btn-ghost">
          {t("pages.about.next.mission")}
        </Link>
      </p>
    </DocPage>
  );
}
