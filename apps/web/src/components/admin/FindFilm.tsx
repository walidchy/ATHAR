"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/Button";
import { Field, Problem, useTrouble } from "@/components/form";
import { Poster } from "@/components/film/FilmParts";
import { YouTubeFrame, YouTubeLink } from "@/components/film/YouTube";
import { LOCALES, type Locale } from "@/i18n";
import { useT } from "@/i18n/client";
import {
  emptyFilm,
  FILM_TROUBLES,
  filmBody,
  filmWords,
  VOICES,
  type CraftName,
  type FilmDraft,
  type FoundFilm,
} from "@/lib/admin";
import { api, ApiError } from "@/lib/api";
import { playerOf } from "@/lib/films";
import { capital, clock, cx, formatDate, listOf } from "@/lib/format";
import type { Film } from "@/lib/types";

/** Most films of a craft of Morocco are named in Arabic, then in French: the search starts from there. */
const NAMED_IN = ["ar", "fr", "en"] as const satisfies readonly Locale[];
/** YouTube's best answers come first, and a list of them all would push the page away. */
const FIRST = 8;

const codeOf = (error: unknown): string =>
  error instanceof ApiError ? ((error.detail as { code?: string } | null)?.code ?? "") : "";

/** A film that was only found is played by the same player as one of the wall. */
const asFilm = (film: FoundFilm): Film => ({
  id: film.id,
  video_id: film.id,
  about: "",
  about_language: null,
  title: film.title,
  by: film.channel,
  spoken: "",
  subtitles: "",
  seconds: film.seconds,
  url: film.url,
});

/**
 * Looks for a film of a craft on YouTube and puts it on the craft's page. A person chooses it: the film is
 * watched here before it is chosen, and says in their own words what it shows.
 */
export function FindFilm({
  crafts,
  filmed,
  onAdded,
  onClose,
}: {
  crafts: CraftName[];
  /** the crafts that have a film already */
  filmed: Set<string | null>;
  onAdded: (craft: string) => Promise<void>;
  onClose: () => void;
}) {
  const { t } = useT();
  const trouble = useTrouble();
  const [craft, setCraft] = useState("");
  const [words, setWords] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [found, setFound] = useState<{ words: string; films: FoundFilm[] } | null>(null);
  const [playing, setPlaying] = useState("");
  /** the film whose picture takes the keyboard when it comes on the page */
  const [back, setBack] = useState("");
  const [chosen, setChosen] = useState("");
  const [whole, setWhole] = useState(false);
  const status = useRef<HTMLParagraphElement>(null);

  const craftOf = (slug: string) => crafts.find((each) => each.slug === slug);
  const its = craftOf(craft);
  const starts = NAMED_IN.map((code) => ({ code, words: filmWords(its, code) })).filter((start) => start.words);
  const noCraft = tried && !craft;
  const noWords = tried && words.trim().length < 2;

  useEffect(() => {
    document.getElementById("film-craft")?.focus();
  }, []);

  const pick = (slug: string) => {
    // the words follow the craft, in the language they are in, until somebody writes others
    const from = starts.find((start) => start.words === words);
    if (from || !words.trim()) {
      const next = craftOf(slug);
      const order = from ? [from.code, ...NAMED_IN] : NAMED_IN;
      setWords(order.map((code) => filmWords(next, code)).find(Boolean) ?? "");
    }
    setCraft(slug);
  };

  const search = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setTried(true);
    setFailure("");
    const wanted = words.trim();
    if (!craft || wanted.length < 2) {
      document.getElementById(craft ? "film-words" : "film-craft")?.focus();
      return;
    }
    setBusy(true);
    setPlaying("");
    setChosen("");
    setWhole(false);
    try {
      const films = await api.get<FoundFilm[]>(`/admin/films/search?q=${encodeURIComponent(wanted)}`);
      setFound({ words: wanted, films });
      requestAnimationFrame(() => status.current?.focus());
    } catch (error) {
      const reason = FILM_TROUBLES.find((each) => `youtube_${each}` === codeOf(error));
      setFailure(reason ? t(`admin.sources.find.trouble.${reason}`) : trouble(error));
      // films found before stay to be chosen; "none was found" would be read as the answer to this search
      setFound((now) => (now?.films.length ? now : null));
    } finally {
      setBusy(false);
    }
  };

  const added = async (film: FoundFilm) => {
    const name = its?.name ?? "";
    setFound((now) =>
      now
        ? {
            ...now,
            films: now.films.map((each) => (each.id === film.id ? { ...each, beside: [...each.beside, name] } : each)),
          }
        : now,
    );
    setChosen("");
    await onAdded(craft);
    document.getElementById(`beside-${film.id}`)?.focus();
  };

  return (
    <section aria-labelledby="find-title" className="panel max-w-[60rem] p-5 sm:p-6">
      <h2 id="find-title" className="text-xl">
        {t("admin.sources.find.title")}
      </h2>
      <p className="mt-2 max-w-[68ch] text-muted">{t("admin.sources.find.lead")}</p>

      <form onSubmit={search} noValidate className="mt-5 grid gap-4 sm:grid-cols-2">
        <Field
          id="film-craft"
          label={t("admin.sources.add.craft")}
          error={noCraft ? t("admin.sources.add.problem.craft_slug") : undefined}
        >
          <select
            id="film-craft"
            className="field"
            value={craft}
            onChange={(event) => pick(event.target.value)}
            aria-invalid={noCraft || undefined}
            aria-describedby={noCraft ? "film-craft-error" : undefined}
          >
            <option value="">{t("admin.sources.add.chooseCraft")}</option>
            {[
              { label: t("admin.sources.find.waiting"), list: crafts.filter((each) => !filmed.has(each.slug)) },
              { label: t("admin.sources.find.filmed"), list: crafts.filter((each) => filmed.has(each.slug)) },
            ].map(
              (group) =>
                group.list.length > 0 && (
                  <optgroup key={group.label} label={group.label}>
                    {group.list.map((each) => (
                      <option key={each.slug} value={each.slug}>
                        {each.name}
                      </option>
                    ))}
                  </optgroup>
                ),
            )}
          </select>
        </Field>
        <Field
          id="film-words"
          label={t("admin.sources.find.words")}
          help={t("admin.sources.find.wordsHelp")}
          error={noWords ? t("admin.sources.find.problem.words") : undefined}
        >
          <input
            id="film-words"
            type="search"
            className="field"
            value={words}
            onChange={(event) => setWords(event.target.value)}
            maxLength={160}
            dir="auto"
            autoComplete="off"
            aria-invalid={noWords || undefined}
            aria-describedby={noWords ? "film-words-error" : "film-words-help"}
          />
          {starts.length > 1 && (
            <div role="group" aria-labelledby="film-names" className="mt-2 flex flex-wrap items-center gap-2">
              <span id="film-names" className="text-sm">
                {t("admin.sources.find.names")}
              </span>
              {starts.map((start) => (
                <button
                  key={start.code}
                  type="button"
                  className={cx("chip", words === start.words && "chip-on")}
                  aria-pressed={words === start.words}
                  onClick={() => setWords(start.words)}
                >
                  {t(`tongue.${start.code}`)}
                </button>
              ))}
            </div>
          )}
        </Field>
        <div className="flex flex-wrap gap-3 sm:col-span-2">
          <Button type="submit" className="btn btn-env" busy={busy}>
            {t(busy ? "admin.sources.find.searching" : "admin.sources.find.search")}
          </Button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            {t("admin.sources.find.close")}
          </button>
        </div>
      </form>

      <div className={cx(failure && "mt-4")}>
        <Problem id="find-problem">{failure}</Problem>
      </div>

      {found && (
        <>
          <p ref={status} tabIndex={-1} role="status" className="mt-6 font-semibold outline-none">
            {found.films.length
              ? t("admin.sources.find.found", { n: found.films.length, words: found.words })
              : t("admin.sources.find.nothing", { words: found.words })}
          </p>
          <ul className="mt-3 divide-y divide-line border-y border-line empty:hidden">
            {(whole ? found.films : found.films.slice(0, FIRST)).map((film) => (
              <Result
                key={film.id}
                film={film}
                craft={its}
                playing={playing === film.id}
                chosen={chosen === film.id}
                refocus={back === film.id}
                onPlay={() => setPlaying(film.id)}
                onStop={() => {
                  setBack(film.id);
                  setPlaying("");
                }}
                onChoose={() => setChosen(film.id)}
                onLeave={() => {
                  setChosen("");
                  requestAnimationFrame(() => document.getElementById(`choose-${film.id}`)?.focus());
                }}
                onAdded={() => added(film)}
              />
            ))}
          </ul>
          {!whole && found.films.length > FIRST && (
            <button
              type="button"
              className="btn btn-ghost btn-sm mt-5"
              onClick={() => {
                setBack(found.films[FIRST].id);
                setWhole(true);
              }}
            >
              {t("films.more", { n: found.films.length - FIRST })}
            </button>
          )}
        </>
      )}
    </section>
  );
}

function Result({
  film,
  craft,
  playing,
  refocus,
  chosen,
  onPlay,
  onStop,
  onChoose,
  onLeave,
  onAdded,
}: {
  film: FoundFilm;
  craft: CraftName | undefined;
  playing: boolean;
  refocus: boolean;
  chosen: boolean;
  onPlay: () => void;
  onStop: () => void;
  onChoose: () => void;
  onLeave: () => void;
  onAdded: () => Promise<void>;
}) {
  const { t, locale } = useT();
  const it = asFilm(film);
  const player = playing ? playerOf(it, locale) : null;
  return (
    <li className="grid gap-x-6 gap-y-3 py-5 sm:grid-cols-[13rem_minmax(0,1fr)]">
      {player ? (
        <div className="sm:col-span-2">
          <YouTubeFrame address={player} title={film.title} />
          <button type="button" className="link mt-2 text-sm" onClick={onStop}>
            {t("films.stop")}
          </button>
        </div>
      ) : (
        <div>
          <Poster film={it} still={`/api/v1/admin/films/still/${film.id}`} refocus={refocus} onPlay={onPlay} />
        </div>
      )}
      <div className={player ? "sm:col-span-2" : undefined}>
        <p className="text-lg font-semibold leading-snug">
          <bdi>{film.title}</bdi>
        </p>
        <ul className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
          <li>
            <bdi>{t("films.by", { name: film.channel })}</bdi>
          </li>
          {film.seconds > 0 && <li className="tabular-nums">{clock(film.seconds)}</li>}
          {film.published && <li>{formatDate(film.published, locale)}</li>}
          {film.open_licence && <li>{t("admin.sources.find.openLicence")}</li>}
          <li>
            <YouTubeLink href={film.url} />
          </li>
        </ul>
        {film.beside.length > 0 && (
          <p id={`beside-${film.id}`} tabIndex={-1} className="mt-2 text-sm font-semibold outline-none">
            {t("admin.sources.find.beside", { crafts: listOf(film.beside, locale) })}
          </p>
        )}
        {chosen && craft ? (
          <OwnWords film={film} craft={craft} onLeave={onLeave} onAdded={onAdded} />
        ) : (
          !film.beside.includes(craft?.name ?? "") && (
            <button
              type="button"
              id={`choose-${film.id}`}
              className="btn btn-ghost btn-sm mt-3"
              aria-label={t("admin.sources.find.chooseOf", { title: film.title })}
              onClick={onChoose}
            >
              {t("admin.sources.find.choose")}
            </button>
          )
        )}
      </div>
    </li>
  );
}

/** What a reader has to know before pressing play: what is seen, in which voice, with which subtitles. */
function OwnWords({
  film,
  craft,
  onLeave,
  onAdded,
}: {
  film: FoundFilm;
  craft: CraftName;
  onLeave: () => void;
  onAdded: () => Promise<void>;
}) {
  const { t } = useT();
  const id = useId();
  const trouble = useTrouble();
  const [draft, setDraft] = useState<FilmDraft>(emptyFilm);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const silent = tried && !draft.about.trim();
  const about = `${id}-about`;

  useEffect(() => {
    document.getElementById(about)?.focus();
  }, [about]);

  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setTried(true);
    setFailure("");
    if (!draft.about.trim()) {
      document.getElementById(about)?.focus();
      return;
    }
    setBusy(true);
    try {
      await api.post("/admin/sources", filmBody(craft.slug, film, draft));
      await onAdded();
    } catch (error) {
      const code = codeOf(error);
      const refused = (["not_embeddable", "not_found", "already_there"] as const).find((each) => each === code);
      setFailure(refused ? t(`admin.sources.add.refused.${refused}`) : trouble(error));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={send} noValidate className="mt-4 grid max-w-[34rem] gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <Field
          id={about}
          label={t("admin.sources.find.about")}
          help={t("admin.sources.find.aboutHelp")}
          error={silent ? t("admin.sources.find.problem.about") : undefined}
        >
          <textarea
            id={about}
            className="field"
            rows={2}
            maxLength={240}
            dir="auto"
            value={draft.about}
            onChange={(event) => setDraft({ ...draft, about: event.target.value })}
            aria-invalid={silent || undefined}
            aria-describedby={silent ? `${about}-error` : `${about}-help`}
          />
        </Field>
      </div>
      <Field id={`${id}-voice`} label={t("admin.sources.find.voice")} help={t("admin.sources.find.voiceHelp")}>
        <select
          id={`${id}-voice`}
          className="field"
          aria-describedby={`${id}-voice-help`}
          value={draft.spoken}
          onChange={(event) => setDraft({ ...draft, spoken: event.target.value as FilmDraft["spoken"] })}
        >
          <option value="">{t("admin.sources.find.unknown")}</option>
          {VOICES.map((code) => (
            <option key={code} value={code}>
              {capital(t(`tongue.${code}`))}
            </option>
          ))}
        </select>
      </Field>
      <Field id={`${id}-subtitles`} label={t("admin.sources.find.subtitles")}>
        <select
          id={`${id}-subtitles`}
          className="field"
          value={draft.subtitles}
          onChange={(event) => setDraft({ ...draft, subtitles: event.target.value as FilmDraft["subtitles"] })}
        >
          <option value="">{t("admin.sources.find.none")}</option>
          {LOCALES.map((code) => (
            <option key={code} value={code}>
              {capital(t(`tongue.${code}`))}
            </option>
          ))}
        </select>
      </Field>
      <div className={failure ? "sm:col-span-2" : "hidden"}>
        <Problem id={`${id}-problem`}>{failure}</Problem>
      </div>
      <div className="flex flex-wrap gap-3 sm:col-span-2">
        <Button type="submit" className="btn btn-env btn-sm" busy={busy}>
          {busy ? t("admin.sources.add.sending") : t("admin.sources.find.send", { craft: craft.name })}
        </Button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onLeave}>
          {t("action.cancel")}
        </button>
      </div>
    </form>
  );
}
