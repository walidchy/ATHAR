"use client";

import { useRef, useState } from "react";
import { FilmScreen, nameOf, Poster, useOwnWords } from "@/components/film/FilmParts";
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

/** The films of one craft. One of them has the stage, the others wait below it, and each plays on the stage. */
export function FilmStage({ films, first = false }: { films: Film[]; first?: boolean }) {
  const { t } = useT();
  const [at, setAt] = useState(0);
  const [screen, setScreen] = useState<"waiting" | "playing" | "closed">("waiting");
  const stage = useRef<HTMLDivElement>(null);

  const play = (index: number) => {
    setAt(index);
    setScreen("playing");
    // on a phone the other films are below the stage, which may have left the window
    stage.current?.scrollIntoView({ block: "nearest" });
  };

  return (
    <div ref={stage} className="scroll-mt-20">
      <FilmScreen
        film={films[at]}
        playing={screen === "playing"}
        first={first}
        refocus={screen === "closed"}
        onPlay={() => play(at)}
        onStop={() => setScreen("closed")}
      />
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
    </div>
  );
}
