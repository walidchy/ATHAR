"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { Film, Play, Search, TriangleAlert } from "lucide-react";
import { useT } from "@/i18n/client";
import { clock, cx } from "@/lib/format";
import { found, segmentAt, youtubeEmbed, type LessonVideo } from "@/lib/learn";

/** What the rest of the lesson may ask of the recording: go to a moment, say where it is. */
export interface PlayerControl {
  seek: (seconds: number) => void;
  now: () => number;
}

const SPEEDS = [0.75, 1, 1.25, 1.5] as const;

/**
 * A lesson's recording with its chapters and the words that are said in it. The file is
 * played by the browser's own player; ATHAR adds the chapters, the searchable transcript and
 * a way back to the moment where the learner stopped.
 */
export function VideoPlayer({
  video,
  chapters,
  title,
  startAt,
  resumeAt,
  control,
  onProgress,
}: {
  video: LessonVideo;
  chapters: { title: string; start_seconds: number }[];
  title: string;
  /** asked for in the address (`?t=`): wins over the saved position */
  startAt: number;
  /** where this learner stopped last time; 0 for a visitor */
  resumeAt: number;
  control: RefObject<PlayerControl | null>;
  /** told when the position is worth saving: on pause and every few seconds of play */
  onProgress?: (seconds: number) => void;
}) {
  const { t, tx, locale } = useT();
  // what is said is in the language of the voice, which a recording keeps whatever the page reads in
  const voice = video.language && video.language !== locale ? video.language : undefined;
  const media = useRef<HTMLVideoElement & HTMLAudioElement>(null);
  const lines = useRef<HTMLOListElement>(null);
  const saved = useRef(0);
  const pending = useRef<number | null>(null);
  const opened = useRef(false);
  const [time, setTime] = useState(0);
  const [query, setQuery] = useState("");
  const [follow, setFollow] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [picked, setPicked] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [outside, setOutside] = useState(false);
  const field = useId();
  const sound = video.source.kind === "audio";
  const embed = youtubeEmbed(video.youtube_id, startAt);
  const report = useRef(onProgress);
  useEffect(() => {
    report.current = onProgress;
  });

  const seek = (seconds: number, play = true) => {
    const element = media.current;
    if (!element) return;
    // before the file has said how long it is, the wish is kept for when it does
    if (element.readyState < 1) pending.current = seconds;
    else
      element.currentTime = Math.max(
        0,
        Math.min(seconds, Number.isFinite(element.duration) ? element.duration - 0.2 : seconds),
      );
    setTime(seconds);
    if (play) void element.play().catch(() => undefined);
    element.scrollIntoView({ block: "nearest" });
  };
  useEffect(() => {
    control.current = { seek: (seconds) => seek(seconds), now: () => media.current?.currentTime ?? 0 };
    return () => {
      control.current = null;
    };
  });

  // leaving the page is the last moment to say where the learner stopped
  useEffect(
    () => () => {
      const at = media.current?.currentTime ?? 0;
      if (at > 0 && Math.abs(at - saved.current) > 2) report.current?.(at);
    },
    [],
  );

  const active = segmentAt(video.transcript, time);
  useEffect(() => {
    if (!follow || query || active < 0) return;
    const list = lines.current;
    const row = list?.children[active] as HTMLElement | undefined;
    if (!list || !row) return;
    // moved by hand inside its own box, so the page itself never jumps
    list.scrollTo({
      top: row.offsetTop - list.offsetTop - list.clientHeight / 2 + row.clientHeight / 2,
      behavior: "smooth",
    });
  }, [active, follow, query]);

  const ready = () => {
    const element = media.current;
    if (!element || opened.current) return;
    opened.current = true;
    const length = Number.isFinite(element.duration) ? element.duration : 0;
    const wish =
      pending.current ?? (startAt > 0 ? startAt : resumeAt > 5 && (!length || resumeAt < length - 10) ? resumeAt : 0);
    pending.current = null;
    if (wish > 0 && (!length || wish < length)) {
      element.currentTime = wish;
      if (startAt === 0 && wish === resumeAt) setPicked(wish);
    }
  };
  // The page arrives already drawn, so the file can answer (or fail) before anything here
  // listens: what happened in the meantime is read off the element itself.
  useEffect(() => {
    const element = media.current;
    if (!element) return;
    if (element.error || element.networkState === element.NETWORK_NO_SOURCE) setFailed(true);
    else if (element.readyState >= 1) ready();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const tick = () => {
    const at = media.current?.currentTime ?? 0;
    setTime(at);
    if (Math.abs(at - saved.current) >= 15) {
      saved.current = at;
      onProgress?.(at);
    }
  };
  const paused = () => {
    const at = media.current?.currentTime ?? 0;
    saved.current = at;
    onProgress?.(at);
  };
  const keys = (event: KeyboardEvent<HTMLDivElement>) => {
    const element = media.current;
    if (!element || event.altKey || event.ctrlKey || event.metaKey) return;
    const by = (seconds: number) => {
      element.currentTime = Math.max(0, element.currentTime + seconds);
    };
    const forward = document.documentElement.dir === "rtl" ? -1 : 1;
    const acts: Record<string, () => void> = {
      " ": () => (element.paused ? void element.play().catch(() => undefined) : element.pause()),
      k: () => (element.paused ? void element.play().catch(() => undefined) : element.pause()),
      ArrowRight: () => by(5 * forward),
      ArrowLeft: () => by(-5 * forward),
      l: () => by(10),
      j: () => by(-10),
      m: () => {
        element.muted = !element.muted;
      },
      f: () => {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void element.requestFullscreen?.().catch(() => undefined);
      },
      c: () => {
        const track = element.textTracks?.[0];
        if (track) track.mode = track.mode === "showing" ? "hidden" : "showing";
      },
    };
    const act = acts[event.key.length === 1 ? event.key.toLowerCase() : event.key];
    if (!act) return;
    event.preventDefault();
    event.stopPropagation();
    act();
  };

  const hits = found(video.transcript, query);
  const shown = query.trim() ? hits : video.transcript.map((_, i) => i);
  const chapter = chapters.reduce((last, item, i) => (item.start_seconds <= time + 0.25 ? i : last), -1);
  const language = tx(`learn.language.${video.language}`, video.language.toUpperCase());
  const KEYS: [string, string][] = [
    ["Space · K", t("learn.video.keyPlay")],
    ["← →", t("learn.video.keySeek")],
    ["J · L", t("learn.video.keyJump")],
    ["M", t("learn.video.keyMute")],
    ["C", t("learn.video.keyCaptions")],
    ["F", t("learn.video.keyFull")],
  ];

  return (
    <section aria-label={t(sound ? "learn.video.sound" : "learn.video.title")}>
      {video.src && !failed ? (
        <div onKeyDownCapture={keys} className="bg-black">
          {sound ? (
            <div className="grid place-items-center px-4 py-10">
              <audio
                ref={media}
                controls
                preload="metadata"
                className="w-full max-w-xl scroll-mt-24"
                src={video.src}
                onLoadedMetadata={ready}
                onTimeUpdate={tick}
                onPause={paused}
                onError={() => setFailed(true)}
              />
            </div>
          ) : (
            <video
              ref={media}
              controls
              playsInline
              preload="metadata"
              className="aspect-video w-full scroll-mt-24"
              src={video.src}
              poster={video.poster ?? undefined}
              aria-label={title}
              onLoadedMetadata={ready}
              onTimeUpdate={tick}
              onPause={paused}
              onError={() => setFailed(true)}
            >
              {video.captions && (
                <track kind="captions" src={video.captions} srcLang={video.language} label={language} default />
              )}
            </video>
          )}
        </div>
      ) : embed && !failed ? (
        outside ? (
          <iframe
            src={`${embed}&autoplay=1`}
            title={title}
            className="aspect-video w-full bg-black"
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
            sandbox="allow-scripts allow-same-origin allow-presentation"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
        ) : (
          <div
            className="grid aspect-video w-full place-items-center px-6 text-center"
            style={{ background: "var(--env-deep)", color: "#F5EFE4" }}
          >
            <div className="max-w-[46ch]">
              <Film size={30} aria-hidden="true" className="mx-auto opacity-70" />
              <p className="display mt-3 text-xl">{video.source.title}</p>
              <button
                type="button"
                className="btn mt-5"
                style={{ background: "#F5EFE4", borderColor: "#F5EFE4", color: "var(--env-deep)" }}
                onClick={() => setOutside(true)}
              >
                <Play size={16} aria-hidden="true" />
                {t("learn.video.youtube")}
              </button>
              <p className="mt-4 text-sm opacity-80">{t("learn.video.youtubeNote")}</p>
            </div>
          </div>
        )
      ) : (
        <div
          className="panel flex items-center gap-3 p-5"
          role="alert"
          style={{ borderInlineStartWidth: 4, borderInlineStartColor: "var(--warn)" }}
        >
          <TriangleAlert size={20} aria-hidden="true" className="shrink-0" />
          {t("learn.video.unavailable")}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted">
        {video.source.creator && <span>{t("learn.video.by", { name: video.source.creator })}</span>}
        <span>{t("learn.video.language", { language })}</span>
        {video.source.license && <bdi>{video.source.license}</bdi>}
        {video.src && !failed && (
          <label className="ms-auto flex items-center gap-2">
            {t("learn.video.speed")}
            <select
              className="field field-sm"
              value={speed}
              onChange={(e) => {
                const next = Number(e.target.value);
                setSpeed(next);
                if (media.current) media.current.playbackRate = next;
              }}
            >
              {SPEEDS.map((value) => (
                <option key={value} value={value}>
                  {value}×
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {video.source.is_fixture && (
        <p className="mt-3 flex gap-2 border-s-2 border-[var(--warn)] ps-2.5 text-sm">
          <TriangleAlert size={15} aria-hidden="true" className="mt-0.5 shrink-0" />
          {t("learn.source.fixture")}
        </p>
      )}
      {picked != null && (
        <p className="mt-3 text-sm" role="status">
          {t("learn.video.resumed", { time: clock(picked) })}{" "}
          <button
            type="button"
            className="font-semibold underline underline-offset-4"
            onClick={() => {
              seek(0, false);
              setPicked(null);
            }}
          >
            {t("learn.video.fromStart")}
          </button>
        </p>
      )}

      {video.src && !failed && (
        <div
          className={cx(
            "mt-5 grid gap-5",
            chapters.length > 0 && video.transcript.length > 0 && "md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]",
          )}
        >
          {chapters.length > 0 && (
            <div>
              <h2 className="eyebrow">{t("learn.video.chapters")}</h2>
              <ol className="mt-2 border-b border-line" dir="auto" lang={voice}>
                {chapters.map((item, i) => (
                  <li key={`${item.start_seconds}-${i}`} className="border-t border-line">
                    <button
                      type="button"
                      aria-current={i === chapter ? "true" : undefined}
                      onClick={() => seek(item.start_seconds)}
                      className={cx(
                        "flex w-full items-baseline gap-3 border-s-[3px] px-2 py-2 text-start hover:bg-[var(--raise)]",
                        i === chapter
                          ? "border-s-[var(--env-accent)] bg-[var(--raise)] font-semibold"
                          : "border-s-transparent",
                      )}
                    >
                      <span className="w-12 shrink-0 text-sm tabular-nums text-muted" dir="ltr">
                        {clock(item.start_seconds)}
                      </span>
                      <span>{item.title}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          )}
          <div>
            <h2 className="eyebrow">{t("learn.video.transcript")}</h2>
            {video.transcript.length === 0 ? (
              <p className="mt-2 text-sm text-muted">{t("learn.video.noTranscript")}</p>
            ) : (
              <>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
                  <div className="relative min-w-[12rem] flex-1">
                    <label className="sr-only" htmlFor={field}>
                      {t("learn.video.search")}
                    </label>
                    <Search
                      size={15}
                      aria-hidden="true"
                      className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted"
                    />
                    <input
                      id={field}
                      type="search"
                      className="field"
                      style={{ paddingInlineStart: "2.3rem" }}
                      value={query}
                      maxLength={80}
                      placeholder={t("learn.video.search")}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </div>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="accent-[var(--env-accent)]"
                      checked={follow}
                      onChange={(e) => setFollow(e.target.checked)}
                    />
                    {t("learn.video.follow")}
                  </label>
                </div>
                <p className="mt-1.5 min-h-[1.3em] text-sm text-muted" aria-live="polite">
                  {query.trim()
                    ? hits.length
                      ? t("learn.video.results", { n: hits.length })
                      : t("learn.video.noResults")
                    : ""}
                </p>
                <ol
                  ref={lines}
                  className="relative mt-1 max-h-[19rem] overflow-y-auto border border-line"
                  dir="auto"
                  lang={voice}
                >
                  {shown.map((index) => {
                    const segment = video.transcript[index];
                    const on = index === active;
                    return (
                      <li key={index}>
                        <button
                          type="button"
                          aria-current={on ? "true" : undefined}
                          onClick={() => seek(segment.start)}
                          className={cx(
                            "flex w-full gap-3 border-s-[3px] px-3 py-2 text-start hover:bg-[var(--raise)]",
                            on ? "border-s-[var(--env-accent)] bg-[var(--raise)]" : "border-s-transparent",
                          )}
                        >
                          <span className="w-12 shrink-0 pt-0.5 text-sm tabular-nums text-muted" dir="ltr">
                            {clock(segment.start)}
                          </span>
                          <span className={cx(on && "font-semibold")}>{segment.text}</span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </>
            )}
          </div>
        </div>
      )}

      {video.src && !failed && (
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer font-semibold text-muted hover:text-fg">{t("learn.video.keys")}</summary>
          <dl className="mt-2 grid max-w-xl grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1">
            {KEYS.map(([key, what]) => (
              <div key={key} className="contents">
                <dt>
                  <kbd className="border border-line px-1.5 py-0.5 text-xs" dir="ltr">
                    {key}
                  </kbd>
                </dt>
                <dd className="text-muted">{what}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
    </section>
  );
}
