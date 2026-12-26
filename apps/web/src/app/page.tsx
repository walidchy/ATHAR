import Link from "next/link";
import { ArrowRight, Check, Ear, Hammer, Mic } from "lucide-react";
import { AskSources } from "@/components/AskSources";
import { STAR_POINTS } from "@/components/Logo";
import { WallHero } from "@/components/WallHero";
import { WorldCard } from "@/components/WorldCard";
import { Eyebrow, LevelStar, Notice } from "@/components/ui";
import { Words } from "@/i18n/Words";
import { formatMonth, number } from "@/lib/format";
import { getI18n, serverApi } from "@/lib/server";
import type { Atlas, Level, World } from "@/lib/types";

const LEVELS: Level[] = ["taught", "recorded", "sourced", "named"];

/** A khatam with its ring of eight almonds: the first challenge of the Zellige studio. */
function AlmondRing() {
  const k = 0.76536686;
  const point = (i: number): [number, number] => {
    const r = i % 2 === 0 ? 21 : 21 * k;
    const a = (i * Math.PI) / 8 - Math.PI / 2;
    return [24 + r * Math.cos(a), 24 + r * Math.sin(a)];
  };
  const almonds = Array.from({ length: 8 }, (_, n) => {
    const tip = point(2 * n);
    const notch = point(2 * n + 1);
    const next = point((2 * n + 2) % 16);
    const outer = [tip[0] + next[0] - notch[0], tip[1] + next[1] - notch[1]];
    return [tip, outer, next, notch].map((p) => p.map((v) => v.toFixed(2)).join(",")).join(" ");
  });
  return (
    <svg viewBox="-8 -8 64 64" className="h-auto w-full max-w-sm" aria-hidden="true">
      <polygon points={STAR_POINTS} fill="#1C4F9C" stroke="#F1E9DA" strokeWidth="0.5" />
      {almonds.map((points, i) => (
        <polygon
          key={i}
          points={points}
          fill={i < 5 ? "#D48E27" : "none"}
          stroke={i < 5 ? "#F1E9DA" : "currentColor"}
          strokeWidth="0.5"
          strokeDasharray={i < 5 ? undefined : "1.4 1.2"}
        />
      ))}
    </svg>
  );
}

export default async function Home() {
  const { t, locale } = await getI18n();
  const atlas = await serverApi<Atlas>("/atlas");
  const flagships = atlas?.crafts.filter((c) => c.is_flagship) ?? [];
  const worlds = (await Promise.all(flagships.map((c) => serverApi<World>(`/crafts/${c.slug}/world`)))).filter(
    (w): w is World => w !== null,
  );
  const counts = atlas?.counts;
  const programme = atlas?.programme;
  const steps = [
    { icon: Mic, title: t("landing.how.s1t"), body: t("landing.how.s1b") },
    { icon: Ear, title: t("landing.how.s2t"), body: t("landing.how.s2b") },
    { icon: Check, title: t("landing.how.s3t"), body: t("landing.how.s3b") },
    { icon: Hammer, title: t("landing.how.s4t"), body: t("landing.how.s4b") },
  ];

  return (
    <Words of={["landing"]}>
      {/* ------------------------------------------------------------ the wall */}
      <section className="hero relative overflow-hidden border-b border-line">
        <div className="pointer-events-none relative z-10 lg:absolute lg:inset-0">
          <div className="wrap flex h-full flex-col justify-center py-12 lg:py-0">
            <div className="hero-words max-w-[30rem]">
              <p className="rise display text-lg text-[var(--env-text)]">{t("brand.meaning")}</p>
              <h1 className="rise mt-4 text-[clamp(2.3rem,4.5vw,3.9rem)]" style={{ animationDelay: "80ms" }}>
                {t("landing.hero.title")}
              </h1>
              <p className="rise mt-6 max-w-[27rem] text-lg" style={{ animationDelay: "160ms" }}>
                {t("landing.hero.body")}
              </p>
              <div className="rise pointer-events-auto mt-8 flex flex-wrap gap-3" style={{ animationDelay: "240ms" }}>
                <Link href="/crafts" className="btn btn-env">
                  {t("landing.hero.explore")}
                  <ArrowRight size={17} aria-hidden="true" className="rtl:rotate-180" />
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
              <p className="ms-auto hidden text-[0.8rem] opacity-70 lg:block">{t("landing.hero.hint")}</p>
            </div>
          </div>
        )}
      </section>

      {!atlas && (
        <div className="wrap mt-8">
          <Notice tone="warn" title={t("state.offline")} />
        </div>
      )}

      {/* ---------------------------------------------------------------- why */}
      <section className="wrap grid gap-12 py-20 lg:grid-cols-[1.1fr_1fr] lg:gap-20 lg:py-28">
        <div>
          <Eyebrow>{t("landing.problem.eyebrow")}</Eyebrow>
          <h2 className="mt-4 text-[clamp(1.9rem,3.6vw,3rem)]">{t("landing.problem.title")}</h2>
          <p className="mt-6 max-w-[58ch] text-lg text-muted">{t("landing.problem.body")}</p>
          {counts && (
            <p className="mt-6 max-w-[58ch] border-s-4 border-[var(--env-accent2)] ps-4 font-medium">
              {t("landing.hero.count", {
                total: counts.total,
                taught: counts.by_level.taught,
                raw: counts.by_level.named,
              })}
            </p>
          )}
        </div>
        {programme && (
          <div className="self-end">
            <dl className="grid grid-cols-2 gap-px border border-line bg-[var(--line)]">
              {[
                [programme.crafts_covered, t("landing.problem.covered")],
                [programme.crafts_preserved, t("landing.problem.preserved")],
                [programme.masters, t("landing.problem.masters")],
                [programme.apprentices, t("landing.problem.apprentices")],
              ].map(([value, label]) => (
                <div key={label as string} className="bg-bg p-5">
                  <dd className="text-[2.6rem] font-semibold leading-none tabular-nums">
                    {number(value as number, locale)}
                  </dd>
                  <dt className="mt-2 text-sm text-muted">{label}</dt>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-sm text-muted">
              {t("landing.problem.source", {
                name: programme.name,
                operator: programme.operator,
                date: formatMonth(programme.as_of, locale),
              })}
            </p>
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {programme.sources.map((s) => (
                <li key={s.url}>
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-4 hover:text-[var(--env-text)]"
                  >
                    {s.publisher}, {formatMonth(s.date, locale)}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* ------------------------------------------------------------- worlds */}
      {worlds.length > 0 && (
        <section className="border-y border-line bg-card py-20 lg:py-28">
          <div className="wrap">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div className="max-w-2xl">
                <Eyebrow>{t("landing.worlds.eyebrow")}</Eyebrow>
                <h2 className="mt-4 text-[clamp(1.9rem,3.6vw,3rem)]">{t("landing.worlds.title")}</h2>
                <p className="mt-5 text-lg text-muted">{t("landing.worlds.body")}</p>
              </div>
              <Link href="/crafts" className="btn btn-ghost">
                {t("landing.worlds.all", { n: counts?.total ?? worlds.length })}
              </Link>
            </div>
            <div className="mt-12 grid gap-6 lg:grid-cols-3">
              {worlds.map((w) => (
                <WorldCard
                  key={w.slug}
                  craft={w}
                  level={t(`level.${w.level}`)}
                  enter={t("landing.worlds.enter")}
                  facts={[
                    t("unit.lessons", { n: w.courses.reduce((s, c) => s + c.lesson_count, 0) }),
                    t("unit.challenges", { n: w.workshops.reduce((s, x) => s + x.challenges.length, 0) }),
                    t("landing.worlds.open", { n: w.open_steps }),
                  ]}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ---------------------------------------------------------------- how */}
      <section className="wrap py-20 lg:py-28">
        <Eyebrow>{t("landing.how.eyebrow")}</Eyebrow>
        <h2 className="mt-4 max-w-3xl text-[clamp(1.9rem,3.6vw,3rem)]">{t("landing.how.title")}</h2>
        <ol className="mt-12 grid gap-px border border-line bg-[var(--line)] md:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <li key={s.title} className="bg-bg p-6">
              <div className="flex items-center justify-between">
                <span className="display text-4xl font-semibold tabular-nums text-[var(--level-named)]">{i + 1}</span>
                <s.icon size={24} aria-hidden="true" className="text-[var(--env-text)]" />
              </div>
              <h3 className="mt-5 text-xl">{s.title}</h3>
              <p className="mt-2 text-muted">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ---------------------------------------------------------- try + ask */}
      <section className="border-y border-line bg-card">
        <div className="wrap grid gap-px bg-[var(--line)] lg:grid-cols-2">
          <div className="grid gap-8 bg-card py-16 sm:grid-cols-[1fr_auto] sm:items-center lg:pe-12">
            <div>
              <Eyebrow>{t("landing.bench.eyebrow")}</Eyebrow>
              <h2 className="mt-4 text-3xl">{t("landing.bench.title")}</h2>
              <p className="mt-4 text-muted">{t("landing.bench.body")}</p>
              <Link href="/workshops/zellige?challenge=almond-ring" className="btn mt-6">
                {t("landing.bench.cta")}
                <ArrowRight size={17} aria-hidden="true" className="rtl:rotate-180" />
              </Link>
            </div>
            <div className="w-44 justify-self-center text-muted sm:w-52">
              <AlmondRing />
            </div>
          </div>
          <div className="bg-card py-16 lg:ps-12">
            <Eyebrow>{t("landing.ask.eyebrow")}</Eyebrow>
            <h2 className="mt-4 text-3xl">{t("landing.ask.title")}</h2>
            <p className="mb-6 mt-4 text-muted">{t("landing.ask.body")}</p>
            <AskSources />
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------- human */}
      <section className="wrap py-20 lg:py-28">
        <Eyebrow>{t("landing.human.eyebrow")}</Eyebrow>
        <h2 className="mt-4 max-w-3xl text-[clamp(1.9rem,3.6vw,3rem)]">{t("landing.human.title")}</h2>
        <div className="mt-12 grid gap-10 md:grid-cols-3">
          {(
            [
              ["b1t", "b1"],
              ["b2t", "b2"],
              ["b3t", "b3"],
            ] as const
          ).map(([title, body]) => (
            <div key={title} className="border-t-2 border-fg pt-5">
              <h3 className="text-xl">{t(`landing.human.${title}`)}</h3>
              <p className="mt-3 text-muted">{t(`landing.human.${body}`)}</p>
            </div>
          ))}
        </div>
      </section>

      {/* --------------------------------------------------------------- give */}
      <section className="wrap">
        <div className="cut cut-lg flex flex-col items-start gap-6 bg-[#201B15] p-8 text-[#F5EFE4] md:flex-row md:items-center md:justify-between md:p-12">
          <div className="max-w-xl">
            <h2 className="text-3xl">{t("landing.give.title")}</h2>
            <p className="mt-3 text-[#F5EFE4]/75">{t("landing.give.body")}</p>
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
