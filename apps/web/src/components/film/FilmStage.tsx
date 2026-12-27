"use client";

import { useRef, useState } from "react";
import { FilmCredits, FilmPlayer, nameOf, Poster, useOwnWords } from "@/components/film/FilmParts";
import { useT } from "@/i18n/client";
import { clock } from "@/lib/format";
import type { Film } from "@/lib/types";

function Beside({ film, onPlay }: { film: Film; onPlay: () => void }) {
  const own = useOwnWords(film);
  return (
    <li>
      <Poster film={film} onPlay={onPlay} />
      <p className="mt-2 text-sm" {...own}>
        {nameOf(film)}
      </p>
      <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-current/80">
        <bdi>{film.by}</bdi>
        {film.seconds > 0 && <span className="tabular-nums">{clock(film.seconds)}</span>}
      </p>
    </li>
  );
}

/**
 * The films of one craft. One of them has the stage, the others wait beside it, and each plays where
 * the stage is. Nothing is asked of YouTube before a film is started: its picture comes from here.
 */
export function FilmStage({ films, first = false }: { films: Film[]; first?: boolean }) {
  const { t } = useT();
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const stage = useRef<HTMLElement>(null);
  const poster = useRef<HTMLButtonElement>(null);
  const back = useRef(false);
  const film = films[at];
  const own = useOwnWords(film);

  const play = (index: number) => {
    setAt(index);
    setPlaying(true);
    // on a phone the other films are below the stage, which may have left the window
    stage.current?.scrollIntoView({ block: "nearest" });
  };

  return (
    <figure ref={stage} className="scroll-mt-20">
      {playing ? (
        <FilmPlayer key={film.id} film={film} />
      ) : (
        <Poster
          key={film.id}
          ref={(button) => {
            poster.current = button;
            if (button && back.current) button.focus();
            back.current = false;
          }}
          film={film}
          wide
          first={first}
          onPlay={() => play(at)}
        />
      )}
      <figcaption className="mt-4">
        <p className="max-w-[62ch] text-lg leading-snug" {...own}>
          {nameOf(film)}
        </p>
        {film.about && film.title && (
          <p className="mt-1 text-sm text-current/80">
            <bdi>{film.title}</bdi>
          </p>
        )}
        <FilmCredits film={film} className="mt-3 text-sm" />
        <p className="mt-2 flex flex-wrap items-center gap-x-4 text-xs text-current/80">
          {t("films.note")}
          {playing && (
            <button
              type="button"
              className="link link-quiet"
              onClick={() => {
                back.current = true;
                setPlaying(false);
              }}
            >
              {t("films.stop")}
            </button>
          )}
        </p>
      </figcaption>
      {films.length > 1 && (
        <div className="mt-6">
          <h2 className="font-sans text-ui font-semibold tracking-normal">{t("films.others")}</h2>
          <ul className="mt-3 grid grid-cols-2 gap-x-5 gap-y-6 sm:grid-cols-3">
            {films.map((each, index) =>
              index === at ? null : <Beside key={each.id} film={each} onPlay={() => play(index)} />,
            )}
          </ul>
        </div>
      )}
    </figure>
  );
}
