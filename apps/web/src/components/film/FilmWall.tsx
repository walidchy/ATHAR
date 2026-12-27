"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FilmScreen, nameOf, Poster, useOwnWords } from "@/components/film/FilmParts";
import { YouTubeSign } from "@/components/film/YouTube";
import { Empty, EnvPanel, envVars, LevelStar } from "@/components/ui";
import { useT } from "@/i18n/client";
import { keepInAddress } from "@/lib/address";
import { follows } from "@/lib/films";
import { clock, cx } from "@/lib/format";
import { contactHref } from "@/lib/letter";
import type { CraftCard, Environment, Film, FilmedCraft } from "@/lib/types";

interface Shown {
  film: Film;
  craft: FilmedCraft;
}
interface Band {
  family: string;
  env: Environment;
  films: Shown[];
}

/** One large film and two beside it: enough to know a family by. */
const FIRST = 3;

/** The crafts by family, in the order of the atlas, each family in the colours its plain crafts are shown in. */
function bandsOf(crafts: FilmedCraft[]): Band[] {
  const bands = new Map<string, Band>();
  for (const craft of crafts) {
    const band = bands.get(craft.family) ?? { family: craft.family, env: craft.environment, films: [] };
    if (craft.environment.key === craft.family) band.env = craft.environment;
    band.films.push(...craft.films.map((film) => ({ film, craft })));
    bands.set(craft.family, band);
  }
  return [...bands.values()];
}

function Tile({
  shown: { film, craft },
  lead,
  playing,
  refocus,
  onPlay,
  onStop,
}: {
  shown: Shown;
  lead: boolean;
  playing: boolean;
  refocus: boolean;
  onPlay: () => void;
  onStop: () => void;
}) {
  const { t, tx } = useT();
  const own = useOwnWords(film);
  const tile = useRef<HTMLLIElement>(null);
  // a film that starts takes the whole width, on a row that may be out of the window
  useEffect(() => {
    if (playing) tile.current?.scrollIntoView({ block: "nearest" });
  }, [playing]);
  const toCraft = (
    <Link href={`/crafts/${craft.slug}`} className="link text-ivory" aria-label={t("films.open", { name: craft.name })}>
      {craft.name}
    </Link>
  );

  if (playing)
    return (
      <li ref={tile} className="col-span-full scroll-mt-20">
        <FilmScreen film={film} playing onPlay={onPlay} onStop={onStop} />
        <p className="mt-3">{toCraft}</p>
      </li>
    );
  return (
    <li ref={tile} className={cx(lead && "col-span-2 lg:row-span-2")}>
      <Poster film={film} wide={lead} refocus={refocus} onPlay={onPlay} />
      <p className={cx("mt-3", lead ? "text-xl leading-snug" : "text-ui leading-snug")} {...own}>
        {nameOf(film)}
      </p>
      <ul className="mt-1.5 flex flex-wrap items-center gap-x-3 text-sm text-ivory/80">
        <li>{toCraft}</li>
        <li>
          <a href={film.url} target="_blank" rel="noopener noreferrer" className="link link-quiet gap-1.5">
            <YouTubeSign />
            <bdi>{film.by}</bdi>
            <span className="sr-only"> ({t("films.onYouTube")})</span>
          </a>
        </li>
        {film.seconds > 0 && <li className="tabular-nums">{clock(film.seconds)}</li>}
        {film.spoken && <li>{tx(`tongue.${film.spoken}`, film.spoken.toUpperCase())}</li>}
        {film.subtitles && (
          <li>{t("films.subtitles", { language: tx(`tongue.${film.subtitles}`, film.subtitles.toUpperCase()) })}</li>
        )}
      </ul>
    </li>
  );
}

/** Every film of the wall, by family of craft. Each plays where it is, one at a time. */
export function FilmWall({
  crafts,
  unfilmed,
  initial,
}: {
  crafts: FilmedCraft[];
  unfilmed: Pick<CraftCard, "slug" | "name">[];
  initial: { family: string; follow: boolean };
}) {
  const { t, tx, locale } = useT();
  const [family, setFamily] = useState(initial.family);
  const [follow, setFollow] = useState(initial.follow);
  const [open, setOpen] = useState<string[]>([]);
  const [playing, setPlaying] = useState<string | null>(null);
  // the film whose picture takes the focus as it appears: its player was closed, or it was folded away
  const [back, setBack] = useState<string | null>(null);

  useEffect(() => keepInAddress({ family, follow: follow ? "1" : "" }), [family, follow]);

  const all = bandsOf(crafts);
  const total = all.reduce((sum, band) => sum + band.films.length, 0);
  const bands = all
    .filter((band) => !family || band.family === family)
    .map((band) => ({ ...band, films: band.films.filter(({ film }) => !follow || follows(film, locale)) }))
    .filter((band) => band.films.length > 0);
  const shown = bands.reduce((sum, band) => sum + band.films.length, 0);

  const filter = (change: () => void) => {
    change();
    setPlaying(null);
    setBack(null);
  };
  const reset = () =>
    filter(() => {
      setFamily("");
      setFollow(false);
    });

  return (
    <>
      <div className="wrap pb-8 pt-10 lg:pt-14">
        <h1 className="title-page">{t("films.title")}</h1>
        <p className="mt-4 max-w-[62ch] text-lg text-muted">{t("films.lead", { n: total })}</p>
        <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-4">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("films.family")}>
            {["", ...all.map((band) => band.family)].map((key) => (
              <button
                key={key}
                type="button"
                className={cx("chip", family === key && "chip-on")}
                aria-pressed={family === key}
                onClick={() => filter(() => setFamily(key))}
              >
                {key ? tx(`family.${key}`, key) : t("films.all")}{" "}
                <span className="tabular-nums">
                  {key ? all.find((band) => band.family === key)?.films.length : total}
                </span>
              </button>
            ))}
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-ui">
            <input
              type="checkbox"
              className="h-4 w-4 shrink-0 accent-env"
              checked={follow}
              onChange={(event) => filter(() => setFollow(event.target.checked))}
            />
            {t("films.follow", { language: tx(`tongue.${locale}`, locale) })}
          </label>
        </div>
        <p className="mt-4 text-sm font-semibold" aria-live="polite">
          {t("films.shown", { n: shown })}
        </p>
      </div>

      {bands.length === 0 && (
        <div className="wrap">
          <Empty
            title={t("films.empty")}
            action={
              <button type="button" className="btn btn-sm" onClick={reset}>
                {t("films.reset")}
              </button>
            }
          />
        </div>
      )}

      {bands.map(({ family: name, env, films }) => {
        const whole = family === name || open.includes(name) || films.length <= FIRST + 1;
        return (
          <section key={name} className="env" style={envVars(env)} aria-labelledby={`films-${name}`}>
            <EnvPanel env={env} strength={0.22}>
              <div className="wrap grid gap-x-14 gap-y-6 py-12 lg:grid-cols-[11rem_minmax(0,1fr)] lg:py-16">
                <div className="lg:sticky lg:top-24 lg:self-start">
                  <h2 id={`films-${name}`} className="text-3xl">
                    {tx(`family.${name}`, name)}
                  </h2>
                  <p className="mt-1 text-ivory/80">{t("films.shown", { n: films.length })}</p>
                </div>
                <div>
                  <ul className="grid grid-flow-dense grid-cols-2 gap-x-5 gap-y-9 lg:grid-cols-3">
                    {(whole ? films : films.slice(0, FIRST)).map((each, index) => (
                      <Tile
                        key={each.film.id}
                        shown={each}
                        lead={index === 0}
                        playing={playing === each.film.id}
                        refocus={back === each.film.id}
                        onPlay={() => {
                          setPlaying(each.film.id);
                          setBack(null);
                        }}
                        onStop={() => {
                          setPlaying(null);
                          setBack(each.film.id);
                        }}
                      />
                    ))}
                  </ul>
                  {!whole && (
                    <button
                      type="button"
                      className="btn btn-ghost mt-10"
                      onClick={() => {
                        setOpen([...open, name]);
                        setBack(films[FIRST].film.id);
                      }}
                    >
                      {t("films.more", { n: films.length - FIRST })}
                    </button>
                  )}
                </div>
              </div>
            </EnvPanel>
          </section>
        );
      })}

      {unfilmed.length > 0 && (
        <section className="wrap mt-16">
          <h2 className="text-2xl">{t("films.missing")}</h2>
          <p className="mt-2 max-w-[62ch] text-muted">{t("films.missingBody", { n: unfilmed.length })}</p>
          <ul className="mt-5 flex flex-wrap gap-x-8 gap-y-3">
            {unfilmed.map((craft) => (
              <li key={craft.slug} className="flex items-center gap-2">
                <LevelStar level="named" size={20} />
                <Link href={`/crafts/${craft.slug}`} className="link">
                  {craft.name}
                </Link>
              </li>
            ))}
          </ul>
          <Link href={contactHref(undefined, "film")} className="btn mt-7">
            {t("films.noneAction")}
          </Link>
        </section>
      )}
    </>
  );
}
