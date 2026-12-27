"use client";

import { useEffect, useRef, useState, type Ref } from "react";
import { STAR_POINTS } from "@/components/Logo";
import { useT } from "@/i18n/client";
import { clock, cx } from "@/lib/format";
import { playerOf, posterOf } from "@/lib/films";
import type { Film } from "@/lib/types";

/** What we call a film: our own sentence about it, or its title while nobody has written one. */
export const nameOf = (film: Film): string => film.about || film.title || film.by;

/** Our words may be missing in the reader's language: they are then marked with the one they are in. */
export function useOwnWords(film: Film): { lang?: string; dir?: "auto" } {
  const { locale } = useT();
  return film.about && film.about_language && film.about_language !== locale
    ? { lang: film.about_language, dir: "auto" }
    : {};
}

/**
 * The picture of a film, with a star of the wall to press. Pressing it plays the film: YouTube asks
 * that a picture of theirs does that and nothing else, and that it is shown as it is.
 */
export function Poster({
  film,
  wide = false,
  first = false,
  onPlay,
  className,
  ref,
}: {
  film: Film;
  /** the large picture, for a stage; a small one is enough in a list */
  wide?: boolean;
  /** the picture the page opens on: fetched before the others */
  first?: boolean;
  onPlay: () => void;
  className?: string;
  ref?: Ref<HTMLButtonElement>;
}) {
  const { t } = useT();
  const picture = useRef<HTMLImageElement>(null);
  const [failed, setFailed] = useState(false);
  // the page arrives already drawn: a picture that failed before anything here listened says so itself
  useEffect(() => {
    const image = picture.current;
    if (image?.complete && image.naturalWidth === 0) setFailed(true);
  }, []);
  return (
    <button
      ref={ref}
      type="button"
      onClick={onPlay}
      aria-label={t("films.play", { name: nameOf(film) })}
      className={cx("film", failed && "film-bare", className)}
    >
      {!failed && (
        // The address changes with the size of the window, not with a build step: next/image has nothing to add here.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={picture}
          src={posterOf(film, wide ? "wide" : "small")}
          srcSet={wide ? `${posterOf(film, "small")} 320w, ${posterOf(film, "wide")} 1280w` : undefined}
          sizes={wide ? "(min-width: 64rem) 44rem, 100vw" : undefined}
          alt=""
          loading={first ? "eager" : "lazy"}
          fetchPriority={first ? "high" : undefined}
          decoding="async"
          onError={() => setFailed(true)}
        />
      )}
      <svg viewBox="-3 -3 54 54" aria-hidden="true" className={cx("film-star", !wide && "film-star-sm")}>
        <polygon points={STAR_POINTS} />
        <path d="M20.4 17 32.4 24 20.4 31Z" />
      </svg>
    </button>
  );
}

/** YouTube's own player, on its address without cookies. Nothing is laid over it, and no corner is cut from it. */
export function YouTubeFrame({ address, title }: { address: string; title: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  // it opens because someone pressed play: the keyboard goes on inside it, on the same film
  useEffect(() => frame.current?.focus(), []);
  return (
    <div className="aspect-video min-h-[200px] w-full bg-black">
      <iframe
        ref={frame}
        src={address}
        title={title}
        className="h-full w-full"
        referrerPolicy="strict-origin-when-cross-origin"
        sandbox="allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox"
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
      />
    </div>
  );
}

export function FilmPlayer({ film }: { film: Film }) {
  const { locale } = useT();
  const address = playerOf(film, locale);
  return address ? <YouTubeFrame address={address} title={film.title || nameOf(film)} /> : null;
}

/** The sign YouTube asks for beside its films, in one ink. */
function YouTubeSign() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true" className="shrink-0">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
    </svg>
  );
}

/** Who published a film, how long it is, what is heard and read in it, and the way to its own page. */
export function FilmCredits({ film, className }: { film: Film; className?: string }) {
  const { t, tx } = useT();
  const tongue = (code: string) => tx(`tongue.${code}`, code.toUpperCase());
  return (
    <ul className={cx("flex flex-wrap items-center gap-x-4 gap-y-1", className)}>
      <li>
        <bdi>{t("films.by", { name: film.by })}</bdi>
      </li>
      {film.seconds > 0 && (
        <li className="tabular-nums">
          <span className="sr-only">{t("films.length")}: </span>
          {clock(film.seconds)}
        </li>
      )}
      {film.spoken && <li>{t("films.spoken", { language: tongue(film.spoken) })}</li>}
      {film.subtitles && <li>{t("films.subtitles", { language: tongue(film.subtitles) })}</li>}
      <li>
        <a href={film.url} target="_blank" rel="noopener noreferrer" className="link link-quiet gap-1.5">
          <YouTubeSign />
          {t("films.youtube")}
          <span className="sr-only"> ({t("state.newTab")})</span>
        </a>
      </li>
    </ul>
  );
}
