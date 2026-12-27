import Link from "next/link";
import type { CSSProperties } from "react";
import { AskSources } from "@/components/AskSources";
import { FilmStage } from "@/components/film/FilmStage";
import { RingToClose } from "@/components/home/RingToClose";
import { WallHero } from "@/components/WallHero";
import { WorldCard, WorldLabels, WorldName } from "@/components/WorldCard";
import { EnvPanel, EnvScope, LevelStar, Notice } from "@/components/ui";
import { Words } from "@/i18n/Words";
import { formatMonth, number } from "@/lib/format";
import { HOUSE } from "@/lib/learn";
import { getI18n, serverApi } from "@/lib/server";
import type { Atlas, Level, Programme, World } from "@/lib/types";

const LEVELS: Level[] = ["taught", "recorded", "sourced", "named"];

/** The film that says why this place exists: the last of the brocade masters of Fez, filmed by AFP. */
const LAST_MASTER = { craft: "brocade-fes", video: "CbNi5xs3GCE" };

const heading = "text-[clamp(1.9rem,3.6vw,3rem)]";

/** The figures of the national programme, in one sentence with its sources. */
async function OnRecord({ programme }: { programme: Programme }) {
  const { t, locale } = await getI18n();
  return (
    <div className="mt-6 border-s-2 border-ivory/40 ps-4 text-ui text-ivory/85">
      <p>
        {t("landing.problem.programme", {
          name: programme.name,
          operator: programme.operator,
          covered: number(programme.crafts_covered, locale),
          preserved: number(programme.crafts_preserved, locale),
          masters: number(programme.masters, locale),
          apprentices: number(programme.apprentices, locale),
          date: formatMonth(programme.as_of, locale),
        })}
      </p>
      <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {programme.sources.map((source) => (
          <li key={source.url}>
            <a href={source.url} target="_blank" rel="noopener noreferrer" className="link link-quiet">
              {source.publisher}, {formatMonth(source.date, locale)}
              <span className="sr-only"> ({t("state.newTab")})</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function Home() {
  const { t, locale } = await getI18n();
  const [atlas, brocade] = await Promise.all([
    serverApi<Atlas>("/atlas"),
    serverApi<World>(`/crafts/${LAST_MASTER.craft}/world`),
  ]);
  const flagships = atlas?.crafts.filter((craft) => craft.is_flagship) ?? [];
  const worlds = (await Promise.all(flagships.map((craft) => serverApi<World>(`/crafts/${craft.slug}/world`)))).filter(
    (world): world is World => world !== null,
  );
  const [first, ...others] = worlds;
  const counts = atlas?.counts;
  const lastMaster = brocade?.films.find((film) => film.video_id === LAST_MASTER.video);
  const dark = brocade?.environment ?? HOUSE;
  // the star changes only when a person has checked: until then what the machine wrote is a draft
  const steps: { level: Level; title: string; body: string }[] = [
    { level: "named", title: t("landing.how.s1t"), body: t("landing.how.s1b") },
    { level: "named", title: t("landing.how.s2t"), body: t("landing.how.s2b") },
    { level: "recorded", title: t("landing.how.s3t"), body: t("landing.how.s3b") },
    { level: "taught", title: t("landing.how.s4t"), body: t("landing.how.s4b") },
  ];

  return (
    <Words of={["landing", "films"]}>
      {/* ------------------------------------------------------------ the wall */}
      <section className="hero relative overflow-hidden border-b border-line">
        <div className="pointer-events-none relative z-10 lg:absolute lg:inset-0">
          <div className="wrap flex h-full flex-col justify-center py-12 lg:py-0">
            <div className="hero-words max-w-[30rem]">
              <p className="rise display text-lg text-envtext">
                {locale !== "ar" && (
                  <>
                    <span lang="ar" dir="rtl">
                      أثر
                    </span>{" "}
                  </>
                )}
                {t("brand.meaning")}
              </p>
              <h1 className="rise mt-4 text-[clamp(2.3rem,4.5vw,3.9rem)]" style={{ animationDelay: "80ms" }}>
                {t("landing.hero.title")}
              </h1>
              <p className="rise mt-6 max-w-[27rem] text-lg" style={{ animationDelay: "160ms" }}>
                {counts ? t("landing.hero.body", { n: counts.total }) : t("brand.mission")}
              </p>
              <div className="rise pointer-events-auto mt-8 flex flex-wrap gap-3" style={{ animationDelay: "240ms" }}>
                <Link href="/crafts" className="btn btn-env">
                  {t("landing.hero.explore")}
                </Link>
                <Link href="/workshops" className="btn btn-ghost">
                  {t("landing.hero.enter")}
                </Link>
              </div>
            </div>
          </div>
        </div>
        <div className="relative h-[24rem] lg:h-[min(46rem,calc(100dvh-4rem))] lg:min-h-[34rem]">
          {atlas ? (
            <WallHero
              crafts={atlas.crafts.map((c) => ({
                slug: c.slug,
                name: c.name,
                level: c.level,
                place: c.latitude == null ? "" : c.place,
              }))}
            />
          ) : null}
        </div>
        {counts && (
          <div className="hero-legend relative z-10 border-t border-line lg:absolute lg:inset-x-0 lg:bottom-0">
            <div className="wrap flex flex-wrap items-center gap-x-6 gap-y-2 py-3 text-sm">
              <p className="font-semibold">{t("landing.hero.legend")}</p>
              <ul className="flex flex-wrap gap-x-5 gap-y-1">
                {LEVELS.map((level) => (
                  <li key={level} className="flex items-center gap-1.5" title={t(`levelHelp.${level}`)}>
                    <LevelStar level={level} size={15} />
                    {t(`level.${level}`)} <span className="font-semibold tabular-nums">{counts.by_level[level]}</span>
                  </li>
                ))}
              </ul>
              <p className="ms-auto hidden lg:block">{t("landing.hero.hint")}</p>
            </div>
          </div>
        )}
      </section>

      {!atlas && (
        <div className="wrap my-8">
          <Notice tone="warn" title={t("state.offline")} />
        </div>
      )}

      {/* ---------------------------------------------------------------- why */}
      <EnvScope env={dark} as="section">
        <EnvPanel env={dark} strength={0.26}>
          <div className="wrap grid gap-x-16 gap-y-12 py-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-center lg:py-24">
            <div>
              <h2 className={`${heading} whitespace-pre-line`}>{t("landing.problem.title")}</h2>
              <p className="mt-6 max-w-[58ch] text-lg text-ivory/90">{t("landing.problem.body")}</p>
              {atlas?.programme && <OnRecord programme={atlas.programme} />}
              {counts && counts.on_film > 0 && (
                <Link href="/films" className="btn btn-ghost mt-8">
                  {t("landing.problem.watch", { n: counts.on_film })}
                </Link>
              )}
            </div>
            {lastMaster && <FilmStage films={[lastMaster]} />}
          </div>
        </EnvPanel>
      </EnvScope>

      {/* ------------------------------------------------------------- worlds */}
      {first && (
        <section className="border-b border-line bg-card py-20 lg:py-28">
          <div className="wrap">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div className="max-w-2xl">
                <h2 className={heading}>{t("landing.worlds.title")}</h2>
                <p className="mt-5 text-lg text-muted">{t("landing.worlds.body")}</p>
              </div>
              <Link href="/crafts" className="btn btn-ghost">
                {t("landing.worlds.all", { n: counts?.total ?? worlds.length })}
              </Link>
            </div>
            <div className="mt-12 grid gap-6 lg:grid-cols-2">
              <EnvScope env={first.environment} as="article" className="cut cut-lg lg:row-span-2">
                <EnvPanel env={first.environment} className="flex h-full flex-col p-7 lg:p-9" strength={0.3}>
                  <WorldLabels craft={first} level={t(`level.${first.level}`)} />
                  <Link href={`/crafts/${first.slug}`} className="group mt-6 block">
                    <WorldName craft={first} className="text-4xl" />
                  </Link>
                  <p className="mt-3 max-w-[46ch] text-ivory/85">{first.summary}</p>
                  <div className="mt-auto pt-8">
                    <RingToClose />
                  </div>
                </EnvPanel>
              </EnvScope>
              {others.map((world) => (
                <WorldCard
                  key={world.slug}
                  craft={world}
                  level={t(`level.${world.level}`)}
                  bench={world.workshops[0]?.kind}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ---------------------------------------------------------------- how */}
      <section className="wrap py-20 lg:py-28">
        <h2 className={`${heading} max-w-3xl`}>{t("landing.how.title")}</h2>
        {counts && (
          <p className="mt-5 max-w-[62ch] text-lg text-muted">
            {t("landing.how.raw", { raw: counts.by_level.named, total: counts.total })}
          </p>
        )}
        <ol className="stages mt-12">
          {steps.map((step) => (
            <li key={step.title}>
              <span className="step-star" style={{ "--star": "3.75rem" } as CSSProperties}>
                <LevelStar level={step.level} size={60} />
              </span>
              <div>
                <h3 className="text-xl">{step.title}</h3>
                <p className="mt-2 text-muted">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* ---------------------------------------------------------------- ask */}
      <section className="border-y border-line bg-card">
        <div className="wrap grid gap-x-16 gap-y-8 py-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:py-20">
          <div>
            <h2 className="text-3xl">{t("landing.ask.title")}</h2>
            <p className="mt-4 text-muted">{t("landing.ask.body")}</p>
          </div>
          <AskSources />
        </div>
      </section>

      {/* -------------------------------------------------------------- human */}
      <section className="wrap grid gap-x-16 gap-y-10 py-20 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:py-28">
        <h2 className={heading}>{t("landing.human.title")}</h2>
        <dl className="divide-y divide-line border-y border-line">
          {(
            [
              ["b1t", "b1"],
              ["b2t", "b2"],
              ["b3t", "b3"],
            ] as const
          ).map(([title, body]) => (
            <div key={title} className="py-5">
              <dt className="display text-xl">{t(`landing.human.${title}`)}</dt>
              <dd className="mt-1 text-muted">{t(`landing.human.${body}`)}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* --------------------------------------------------------------- give */}
      <section className="wrap">
        <div className="cut cut-lg flex flex-col items-start gap-6 bg-char p-8 text-ivory md:flex-row md:items-center md:justify-between md:p-12">
          <div className="max-w-xl">
            <h2 className="text-3xl">{t("landing.give.title")}</h2>
            <p className="mt-3 text-ivory/80">{t("landing.give.body")}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/contribute?tab=name" className="btn btn-gold">
              {t("landing.give.name")}
            </Link>
            <Link href="/contribute" className="btn btn-ghost">
              {t("landing.give.record")}
            </Link>
          </div>
        </div>
      </section>
    </Words>
  );
}
