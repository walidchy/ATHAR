import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { FilmStage } from "@/components/film/FilmStage";
import { Crumbs, EnvPanel, LevelMark, LevelStar } from "@/components/ui";
import { signInHref } from "@/lib/door";
import { cx } from "@/lib/format";
import { getI18n } from "@/lib/server";
import type { World } from "@/lib/types";

/** The one thing to do now, on the light surface of the craft's own workshop. */
function Now({ world, children }: { world: World; children: ReactNode }) {
  const { surface, ink } = world.environment;
  return (
    <div className="cut cut-lg p-6" style={{ background: surface, color: ink }}>
      {children}
    </div>
  );
}

async function NextStep({ world }: { world: World }) {
  const { t } = await getI18n();
  const next = world.next;
  const paint: CSSProperties = { background: world.environment.accent, color: "var(--color-ivory)" };

  if (world.level === "taught" && next?.href)
    return (
      <Now world={world}>
        <p className="flex flex-wrap gap-x-3 text-sm">
          <span className="font-semibold">
            {next.reason === "continue_path"
              ? t("world.next.continue_path", { position: next.position ?? 1, of: next.of ?? 1 })
              : t(`world.next.${next.reason}` as "world.next.start_path")}
          </span>
          {next.path && <span>{next.path}</span>}
        </p>
        <p className="display mt-1 text-2xl">{next.title}</p>
        <Link href={next.href} className="btn mt-5 w-full" style={paint}>
          {next.type === "project"
            ? t("world.startProject")
            : next.reason === "start_path"
              ? t("action.start")
              : t("action.resume")}
        </Link>
        {!world.signed_in && (
          <p className="mt-3 text-center text-sm">
            <Link href={signInHref(`/crafts/${world.slug}`)} className="link link-quiet">
              {t("world.signInTrack")}
            </Link>
          </p>
        )}
      </Now>
    );

  // what is missing is asked for by name: a question can be answered by whoever knows, a "contribute" button cannot
  const question = world.level === "taught" ? undefined : world.open_questions[0];
  const state = world.level === "taught" ? null : world.level;
  return (
    <Now world={world}>
      {question ? (
        <>
          <p className="text-sm font-semibold">{t("world.question")}</p>
          <p className="display mt-1 text-xl leading-snug">{question}</p>
        </>
      ) : (
        <>
          <p className="display text-xl">{state ? t(`world.closed.${state}`) : t("world.next.all_done")}</p>
          <p className="mt-2 text-sm">{state ? t(`world.closed.${state}Body`) : t("world.next.all_doneBody")}</p>
        </>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
        <Link
          href={question ? `/contact?about=${world.slug}` : `/contribute?craft=${world.slug}`}
          className="btn"
          style={paint}
        >
          {question ? t("world.answer") : t("world.closed.record")}
        </Link>
        <Link
          href={question ? `/contribute?craft=${world.slug}` : `/contact?about=${world.slug}`}
          className="link link-quiet text-sm"
        >
          {question ? t("world.closed.record") : t("world.closed.correct")}
        </Link>
      </div>
    </Now>
  );
}

/** The stage of a craft nobody has filmed: the same place on the page, left empty and saying so. */
async function NoFilm({ world }: { world: World }) {
  const { t } = await getI18n();
  return (
    <div className="grid min-h-64 place-items-center border border-dashed border-ivory/40 p-8 text-center lg:aspect-video">
      <div className="max-w-sm">
        <LevelStar level="named" size={56} onDark />
        <p className="display mt-4 text-2xl">{t("films.none")}</p>
        <p className="mt-2 text-ivory/80">{t("films.noneBody")}</p>
        <Link href={`/contact?about=${world.slug}`} className="btn btn-ghost mt-5">
          {t("films.noneAction")}
        </Link>
      </div>
    </div>
  );
}

/** A craft opens on its name and on someone at work in it. */
export async function Door({ world }: { world: World }) {
  const { t, locale } = await getI18n();
  const env = world.environment;
  const year = world.programme_year;
  const standing =
    year && world.risk !== "living"
      ? t(`world.programme.${world.risk}` as "world.programme.safeguarded", { year })
      : t(`risk.${world.risk}` as "risk.living");
  const facts: [string, string][] = [
    [t("world.place"), world.place],
    [t("world.standing"), standing],
    [t("world.workshop"), t("world.workshopIs", { label: env.label, bench: env.bench })],
  ];

  return (
    <EnvPanel env={env} strength={0.26} className="border-b border-line">
      <div className="wrap py-8 lg:py-12">
        <div className="[&_a]:text-ivory/80 [&_nav]:text-ivory/60 [&_span[aria-current]]:text-ivory">
          <Crumbs
            label={t("nav.crumbs")}
            items={[
              { href: "/crafts", label: t("nav.atlas") },
              {
                href: `/crafts?family=${world.family}`,
                label: t(`family.${world.family}` as "family.clay"),
              },
              { label: world.name },
            ]}
          />
        </div>
        <div className="mt-7 grid gap-x-14 gap-y-9 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-rows-[auto_1fr]">
          <div>
            <LevelMark level={world.level} label={t(`level.${world.level}`)} size={16} onDark />
            {locale !== "ar" && (
              <p className="display mt-4 text-3xl text-ivory/85">
                <span lang="ar" dir="rtl">
                  {world.native_name}
                </span>
              </p>
            )}
            <h1 className={cx("text-[clamp(2.3rem,4.4vw,3.7rem)]", locale === "ar" ? "mt-4" : "mt-1")}>{world.name}</h1>
            <p className="mt-4 text-lg text-ivory/90">{world.summary}</p>
            <dl className="mt-6 grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-1.5 text-sm">
              {facts.map(([label, value]) => (
                <div key={label} className="contents">
                  <dt className="text-ivory/70">{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
            {world.films.length > 0 ? <FilmStage films={world.films} first /> : <NoFilm world={world} />}
          </div>
          <div className="lg:col-start-1 lg:row-start-2">
            <NextStep world={world} />
          </div>
        </div>
      </div>
    </EnvPanel>
  );
}
