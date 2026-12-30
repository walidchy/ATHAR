"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { Camera, CameraOff, Eye, Hand as HandIcon, MousePointer2, Square, Volume2 } from "lucide-react";
import { Button } from "@/components/Button";
import { Sign } from "@/components/Sign";
import { GestureFrieze } from "@/components/studio/GestureFrieze";
import { useT } from "@/i18n/client";
import { knock, openSpeaker } from "@/lib/beat";
import { cx, number, share } from "@/lib/format";
import { report, type Asked, type Point, type Stroke } from "@/lib/gesture";
import { DRAWN, drawnHand, paceOf, pathOf, placeAt } from "@/lib/hands/demo";
import { drawHand, drawMark, drawMarkOf, drawPath, drawTrace, type Glaze } from "@/lib/hands/draw";
import { middleOf, pointOf, type Hand } from "@/lib/hands/hand";
import { looked, opened, type Sight } from "@/lib/hands/sight";
import { useHandCamera, type Seen } from "@/lib/hands/useHandCamera";

export interface StageProps {
  /** what is asked of the hand */
  asked: Asked;
  /** the two glazes the hand and its frieze are drawn in */
  glaze: Glaze;
  /** the gesture that was made last, when there is one */
  done?: Point[];
  /** a gesture has ended, and something was read in it */
  onDone: (trace: Point[]) => void;
  /** another gesture begins: what was said of the one before may no longer hold */
  onBegin?: () => void;
  busy?: boolean;
  /** what becomes of the picture and of the path of the hand, said before the camera is asked for */
  promise: string;
  /** a pointer is not offered: what is made here has to come from a hand */
  handOnly?: boolean;
}

/** What follows the learner. A pointer has no palm: it is given the one of the drawn hand. */
type Source = "camera" | "pointer";

/** `rest`: the exercise is shown, or what was done last. `ready`: the hand is followed. `beats`: counting in. */
type Act = { name: "rest" } | { name: "ready" } | { name: "beats"; n: number } | { name: "moving" };

/** How the hand stands in the picture, before anything is counted. */
type Aim = "none" | "closer" | "back" | "seen";

/** The shape of the frame before a camera has given its own. */
const RATIO = 4 / 3;
const LONGEST = 60_000;
/** A hand out of sight for this long has gone. */
const LOST = 4000;
const FLICKER = 200;
/** When nothing is read for this long, a stroke may have been missed: such a gesture is not judged. */
const BLIND = 1000;
/** Between two points of a pointer, so that a minute of them stays under what the engine takes. */
const APART = 15;
/** After the last stroke, the moment it takes to be sure it was one. */
const SETTLED = 160;

/** Where a gesture is made and followed: by a hand before the camera, or by a pointer that stands for it. */
export function GestureStage({ asked, glaze, done: last, onDone, onBegin, busy, promise, handOnly }: StageProps) {
  const { t, locale, dir } = useT();
  const done = useMemo(() => last ?? [], [last]);
  const reading = useMemo(() => report(done, asked), [done, asked]);

  const [source, setSource] = useState<Source | null>(null);
  const [act, setAct] = useState<Act>({ name: "rest" });
  const [aim, setAim] = useState<Aim>("none");
  const [live, setLive] = useState<Stroke[]>([]);
  /** Why the last gesture was not judged. */
  const [unread, setUnread] = useState<"none" | "still" | "late" | null>(null);
  const [ratio, setRatio] = useState(RATIO);
  const [showPicture, setShowPicture] = useState(true);
  const [aloud, setAloud] = useState(false);

  const canvas = useRef<HTMLCanvasElement>(null);
  const begin = useRef<HTMLButtonElement>(null);
  /** What moves with every picture is kept out of React: it is drawn, not laid out. */
  const now = useRef<{
    hand: Hand | null;
    /** where the pointer is, in heights of the frame; null when it is not on it */
    spot: [number, number] | null;
    trace: Point[];
    from: number;
    sight: Sight;
    /** the last point at which the strokes were read again */
    counted: number;
    act: Act["name"];
  }>({ hand: null, spot: null, trace: [], from: 0, sight: opened(0), counted: 0, act: "rest" });
  const go = useCallback((next: Act) => {
    now.current.act = next.name;
    setAct(next);
  }, []);

  // ------------------------------------------------------------------------------ what the hand has done
  const finish = () => {
    const { trace, sight } = now.current;
    go(source ? { name: "ready" } : { name: "rest" });
    if (source === "camera" && sight.blind > BLIND) return setUnread("late");
    if (!report(trace, asked).strokes.length) return setUnread(trace.length ? "still" : "none");
    onDone(trace);
  };
  /** One more point of the gesture. The strokes are read again a few times a second. */
  const add = (point: Point) => {
    const held = now.current;
    const before = held.trace[held.trace.length - 1];
    if (before && point[0] - before[0] < 1) return;
    held.trace.push(point);
    if (point[0] - held.counted < 100) return;
    held.counted = point[0];
    const { strokes } = report(held.trace, asked);
    if (strokes.length !== live.length) setLive(strokes);
    const last = strokes[strokes.length - 1];
    if (strokes.length >= asked.count && (asked.way === "round" || point[0] - last.to >= SETTLED)) finish();
  };

  const onSeen = ({ at, hand }: Seen) => {
    const held = now.current;
    held.sight = looked(held.sight, at, Boolean(hand));
    // one picture where the reader missed the hand is no reason to take it off the screen
    if (hand || held.sight.away > FLICKER) held.hand = hand;
    if (held.act === "moving" && at >= held.from) {
      if (held.sight.blind > BLIND) finish();
      else if (hand) add(pointOf(hand, at - held.from));
      return;
    }
    if (held.act !== "ready") return;
    const room = ratio / ((asked.least ?? 2) + 2);
    const next: Aim = !hand ? "none" : hand.palm < 0.06 ? "closer" : hand.palm > room ? "back" : "seen";
    setAim(next);
  };
  const { state: camera, video, board, start: turnOn, stop: turnOff, used } = useHandCamera(onSeen);
  const { name: cameraIs } = camera;
  const following = source === "pointer" || (source === "camera" && cameraIs === "on");

  const choose = (next: Source) => {
    setSource(next);
    setUnread(null);
    setAim("none");
    if (next === "camera") void turnOn();
    else {
      turnOff();
      setRatio(RATIO);
    }
    go({ name: "ready" });
  };
  const leave = () => {
    turnOff();
    setSource(null);
    now.current.hand = null;
    go({ name: "rest" });
  };
  // the camera may go off by itself, or never come on: what was being done stops with it
  const [was, setWas] = useState(camera);
  if (was !== camera) {
    setWas(camera);
    if (cameraIs === "off" && source === "camera") {
      setSource(null);
      setAct({ name: "rest" });
    }
  }
  useEffect(() => {
    if (act.name === "rest") now.current.act = "rest";
  }, [act.name]);
  useEffect(() => {
    if (cameraIs === "on") begin.current?.focus();
  }, [cameraIs]);

  // ------------------------------------------------------------------------------------- counting in
  const pace = asked.tempo ?? 700;
  const beats = asked.tempo ? 4 : 3;
  const start = () => {
    setUnread(null);
    setLive([]);
    onBegin?.();
    used();
    if (aloud && asked.tempo) openSpeaker();
    now.current.from = performance.now();
    go({ name: "beats", n: 1 });
  };
  const beat = act.name === "beats" ? act.n : 0;
  useEffect(() => {
    if (!beat) return;
    if (aloud && asked.tempo) knock();
    // counted from the first beat: a pace that is given has to be the one that is asked
    const next = now.current.from + beat * pace - performance.now();
    const timer = window.setTimeout(() => {
      if (beat < beats) return go({ name: "beats", n: beat + 1 });
      const at = performance.now();
      Object.assign(now.current, { trace: [], from: at, sight: opened(at), counted: 0 });
      go({ name: "moving" });
    }, next);
    return () => window.clearTimeout(timer);
  }, [beat, beats, pace, aloud, asked.tempo, go]);

  // ------------------------------------------------------------------------- drawing, once a picture
  const ended = useRef(finish);
  const added = useRef(add);
  useEffect(() => {
    ended.current = finish;
    added.current = add;
  });
  const { one, two } = glaze;
  useEffect(() => {
    const sheet = canvas.current!;
    const g = sheet.getContext("2d")!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const path = pathOf(asked, ratio);
    const began = performance.now();
    let frame = 0;
    const draw = (at: number) => {
      frame = requestAnimationFrame(draw);
      const held = now.current;
      const { clientWidth, clientHeight } = sheet;
      const dense = Math.min(2, window.devicePixelRatio || 1);
      const [w, h] = [Math.round(clientWidth * dense), Math.round(clientHeight * dense)];
      if (sheet.width !== w || sheet.height !== h) Object.assign(sheet, { width: w, height: h });
      g.clearRect(0, 0, w, h);
      const time = still ? paceOf(asked) * 0.15 : at - began;

      if (held.act === "moving") {
        const ms = at - held.from;
        // a pointer that rests sends nothing, and yet it is there: its place is written down at every picture.
        // A picture is dated from its beginning, which can be before the gesture's: that one is not part of it
        if (source === "pointer" && ms >= 0) {
          held.sight = looked(held.sight, at, Boolean(held.spot));
          const last = held.trace[held.trace.length - 1];
          if (held.spot && (!last || ms - last[0] >= APART)) added.current([Math.round(ms), ...held.spot, DRAWN]);
        }
        if (held.act === "moving" && (ms > LONGEST || held.sight.away > LOST)) ended.current();
      }
      const followed = source === "camera" ? held.hand : null;
      if (held.act !== "rest" || !done.length) drawPath(g, path, h);
      if (held.act === "rest" || held.act === "ready") drawTrace(g, done, h, false);
      if (held.act === "moving") drawTrace(g, held.trace, h, true);
      if (held.act === "rest" && !done.length) {
        const hand = drawnHand(placeAt(asked, ratio, time));
        drawHand(g, hand, h, { one, two }, true);
        drawMarkOf(g, hand, h);
      } else if (held.act === "ready" || held.act === "beats") {
        const { x, y } = placeAt(asked, ratio, time);
        drawMark(g, [x, y], h, 0.016);
      }
      if (followed) {
        drawHand(g, followed, h, { one, two });
        drawMark(g, middleOf(followed), h);
      } else if (source === "pointer" && held.spot) drawMark(g, held.spot, h);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [asked, ratio, source, done, one, two]);

  // ------------------------------------------------------------------------------------- the pointer
  const place = (event: PointerEvent<HTMLElement>) => {
    if (source !== "pointer") return;
    const box = event.currentTarget.getBoundingClientRect();
    now.current.spot = [
      Math.round(((event.clientX - box.left) / box.height) * 1e4) / 1e4,
      Math.round(((event.clientY - box.top) / box.height) * 1e4) / 1e4,
    ];
  };
  const lift = () => {
    now.current.spot = null;
  };

  const laid = act.name === "moving" || act.name === "beats" ? live : reading.strokes;
  const { measure } = reading;
  const trouble = camera.name === "off" ? camera.trouble : null;
  const said =
    source === "camera" && cameraIs === "asking"
      ? t("studio.gesture.asking")
      : camera.name === "fetching"
        ? camera.part < 1
          ? t("studio.gesture.fetching", { part: share(Math.floor(camera.part * 100) / 100, locale) })
          : t("studio.gesture.starting")
        : act.name === "ready" && source === "camera"
          ? {
              none: t("studio.gesture.show"),
              closer: t("studio.gesture.closer"),
              back: t("studio.gesture.back"),
              seen: t("studio.gesture.seen"),
            }[aim]
          : act.name === "ready"
            ? t("studio.gesture.pointerHow")
            : null;

  return (
    <div
      className="flex flex-col gap-3 p-3 sm:p-4 lg:absolute lg:inset-0 lg:overflow-y-auto"
      style={{ background: "color-mix(in srgb, var(--env-accent) 7%, var(--bg))" }}
    >
      <div className="grid min-h-0 flex-1 place-items-center lg:min-h-72 lg:[container-type:size]">
        <div
          dir="ltr"
          className={cx(
            "cut relative w-full overflow-hidden text-ivory lg:w-[min(100cqw,calc(100cqh*var(--ratio)))]",
            source === "pointer" && "cursor-crosshair touch-none select-none",
          )}
          style={{ "--ratio": ratio, aspectRatio: ratio, background: "var(--env-deep)" } as React.CSSProperties}
          onPointerDown={(event) => {
            place(event);
            if (source === "pointer") event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={place}
          onPointerUp={(event) => event.pointerType !== "mouse" && lift()}
          onPointerCancel={lift}
          onPointerLeave={lift}
        >
          <video
            ref={video}
            muted
            playsInline
            aria-hidden="true"
            tabIndex={-1}
            onLoadedMetadata={(event) =>
              setRatio(event.currentTarget.videoWidth / event.currentTarget.videoHeight || RATIO)
            }
            className="absolute inset-0 h-full w-full opacity-0"
          />
          <canvas
            ref={board}
            width={0}
            aria-hidden="true"
            className={cx(
              "absolute inset-0 h-full w-full -scale-x-100 opacity-45 contrast-75 grayscale",
              !showPicture && "invisible",
            )}
          />
          <canvas
            ref={canvas}
            role="img"
            aria-label={t("studio.gesture.stage")}
            className="absolute inset-0 h-full w-full"
          />

          {cameraIs !== "off" && cameraIs !== "asking" && (
            <p
              dir={dir}
              className="absolute left-3 top-3 flex items-center gap-2 bg-black/45 px-2.5 py-1 text-xs font-semibold"
            >
              <span className="h-2 w-2 rounded-full bg-saffron" aria-hidden="true" />
              {t("studio.gesture.on")}
            </p>
          )}
          {act.name === "moving" && (
            <p dir={dir} className="display absolute right-4 top-2 text-5xl tabular-nums sm:text-6xl">
              {t("studio.gesture.of", { n: Math.min(live.length, asked.count), of: asked.count })}
            </p>
          )}
          {/* counted where the strokes will be: the eyes stay there, and nothing covers the hand */}
          {act.name === "beats" && (
            <p key={act.n} className="settle display absolute right-4 top-2 text-8xl tabular-nums sm:text-9xl">
              {asked.tempo ? act.n : beats + 1 - act.n}
            </p>
          )}
        </div>
      </div>

      <p role="status" className="sr-only">
        {act.name === "beats" ? t("studio.gesture.ready") : act.name === "moving" ? t("studio.gesture.go") : ""}
      </p>
      {(trouble || unread) && (
        <div className="notice notice-warn text-sm" role="alert">
          <span className="notice-sign">
            <Sign tone="warn" size={17} />
          </span>
          <p>{trouble ? t(`studio.gesture.trouble.${trouble}`) : t(`studio.gesture.unread.${unread!}`)}</p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {act.name === "moving" || act.name === "beats" ? (
          <button
            type="button"
            className="btn btn-env"
            onClick={() => (act.name === "moving" ? finish() : go({ name: "ready" }))}
          >
            <Square size={15} aria-hidden="true" />
            {t("studio.gesture.stop")}
          </button>
        ) : following ? (
          <Button ref={begin} className="btn btn-env" onClick={start} busy={busy}>
            <HandIcon size={16} aria-hidden="true" />
            {t(done.length ? "studio.gesture.again" : "studio.gesture.begin")}
          </Button>
        ) : (
          <Button className="btn btn-env" onClick={() => choose("camera")} busy={source === "camera"}>
            <Camera size={16} aria-hidden="true" />
            {t("studio.gesture.camera")}
          </Button>
        )}
        {source === "camera" && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={leave}>
            <CameraOff size={16} aria-hidden="true" />
            {t("studio.gesture.off")}
          </button>
        )}
        {source === null && !handOnly && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => choose("pointer")}>
            <MousePointer2 size={16} aria-hidden="true" />
            {t("studio.gesture.pointer")}
          </button>
        )}
        {source === "pointer" && act.name === "ready" && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => choose("camera")}>
            <Camera size={16} aria-hidden="true" />
            {t("studio.gesture.camera")}
          </button>
        )}
        {source === "camera" && cameraIs === "on" && (
          <button
            type="button"
            className="tool"
            aria-pressed={showPicture}
            onClick={() => setShowPicture(!showPicture)}
          >
            <Eye size={16} aria-hidden="true" />
            {t("studio.gesture.picture")}
          </button>
        )}
        {asked.tempo && (
          <button type="button" className="tool" aria-pressed={aloud} onClick={() => setAloud(!aloud)}>
            <Volume2 size={16} aria-hidden="true" />
            {t("studio.gesture.sound")}
          </button>
        )}
      </div>
      {/* two lines are kept for these words, so that the frame above does not change its size with them */}
      <div className="min-h-10 text-sm">
        {source ? <p role="status">{said}</p> : <p className="text-muted">{promise}</p>}
      </div>

      <figure>
        <figcaption className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
          <span className="font-semibold">{t("studio.gesture.frieze")}</span>
          {act.name !== "moving" && measure.beat !== undefined && (
            <span className="tabular-nums text-muted">
              {t("studio.gesture.pace", { n: number(60_000 / measure.beat, locale) })}
            </span>
          )}
          {act.name !== "moving" && measure.length !== undefined && (
            <span className="tabular-nums text-muted">
              {t(asked.way === "round" ? "studio.gesture.radius" : "studio.gesture.length", {
                n: number(measure.length, locale, 1),
              })}
            </span>
          )}
        </figcaption>
        <div className="mt-2" dir="ltr">
          <GestureFrieze strokes={laid} asked={asked} />
        </div>
        <p className="mt-2 text-xs text-muted">
          {
            {
              blow: t("studio.gesture.friezeBlow"),
              pass: t("studio.gesture.friezePass"),
              turn: t("studio.gesture.friezeTurn"),
            }[asked.counts]
          }
        </p>
      </figure>
    </div>
  );
}
