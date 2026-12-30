"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, CameraOff } from "lucide-react";
import { Button } from "@/components/Button";
import { Sign } from "@/components/Sign";
import { Sheet } from "@/components/studio/Sheet";
import { useT } from "@/i18n/client";
import { cx, share } from "@/lib/format";
import { drawnHand } from "@/lib/hands/demo";
import { drawHand, type Glaze } from "@/lib/hands/draw";
import { between, boxOf, EMPTY, followed, grasped, onBench, type Grasp } from "@/lib/hands/grasp";
import type { Hand, Spot } from "@/lib/hands/hand";
import { READER_MB } from "@/lib/hands/reader";
import { looked, opened, type Sight } from "@/lib/hands/sight";
import { starAt, tilesOf } from "@/lib/hands/tiles";
import { useHandCamera, type Seen } from "@/lib/hands/useHandCamera";
import { PAINT } from "@/lib/paint";

/** A piece between two fingers, as it looks away from the bench: its corners in a circle of radius 1, and its colour. */
export interface Carried {
  points: readonly Spot[];
  fill: string;
}

/** What a hand does with the pieces of a bench. A place is given in pixels of the window, as a pointer gives it. */
export interface Handled {
  /** Takes the piece that an element of the page shows. An element that shows none is a button, and is pressed. */
  take: (from: Element, x: number, y: number) => Carried | null;
  /** Brings it here, turned by so many eighths since it was taken. False where the bench does not show it. */
  carry: (x: number, y: number, turned: number) => boolean;
  lay: (x: number, y: number, turned: number) => void;
  /** The hand has gone: what it held goes back where it was. */
  drop: () => void;
}

/** What a hand can take or press. */
const USED = "[data-tile], button:not(:disabled, [data-off]), input:not(:disabled)";
/** Fingers are less exact than a pointer: what lies this near counts as well, the nearest first. */
const REACH = [0, 12, 26];
/** Between two looks at what lies under the hand, in milliseconds. */
const AIMING = 60;
/** A hand out of the picture for this long has gone. */
const GONE = 1500;
const FLICKER = 250;
/** The drawn hand has one size, however near the learner's own is: it is the tool of the bench, not a mirror. */
const PALM = 56;
/** Its sheet follows it, large enough for it whichever way it leans. */
const PAPER = 260;
/** A piece away from the bench is as large as in the tray: on the bench it takes its own size. */
const PIECE = 30;
/** No hand is quite still, least of all while its fingers move: a piece lies where it was for this many palms. */
const STIRS = 0.22;
/** From there on it comes between the fingers, within this many pixels. */
const COMES = 180;

const HOW = [
  { does: "point", pinch: 0, tilt: 0 },
  { does: "take", pinch: 1, tilt: 0 },
  { does: "turn", pinch: 1, tilt: 0.62 },
  { does: "lay", pinch: 0, tilt: 0 },
] as const;

const line = (points: readonly Spot[]) =>
  `M${points.map(([x, y]) => `${Math.round(x * 100)} ${Math.round(y * 100)}`).join("L")}Z`;

/** One thing the hand does, drawn in the tiles it is shown with on the bench. */
function HowPlate({ does, pinch, tilt }: (typeof HOW)[number]) {
  const place = { x: 0.58, y: 0.6, tilt };
  const [x, y] = between(drawnHand(place, 0.36, does === "turn" || does === "take" ? 1 : 0.5));
  const piece = line(starAt([0, 0], 0.23, 2, 0.5));
  const fills = { one: "var(--env-accent)", two: "var(--env-accent2)", bone: "var(--color-bone)" };
  return (
    <svg
      viewBox="0 0 100 90"
      aria-hidden="true"
      className="w-24 shrink-0"
      strokeLinejoin="round"
      stroke="var(--color-joint)"
      strokeWidth="1.2"
      style={{ background: "color-mix(in srgb, var(--env-accent) 9%, var(--bg))" }}
    >
      <g transform={`translate(${x * 100} ${y * 100}) rotate(${does === "turn" ? 45 : 0})`}>
        {/* laid down, it lies among its neighbours */}
        {does === "lay" &&
          [-23, 23].map((up) => (
            <path key={up} d={piece} fill="var(--color-bone)" transform={`translate(-11.5 ${up})`} />
          ))}
        <path d={piece} fill="var(--color-cobalt)" />
        {does === "point" && <path d={piece} fill="none" stroke="var(--env-accent2)" strokeWidth="3" />}
      </g>
      {tilesOf(drawnHand(place, 0.36, pinch)).map((tile, i) => (
        <path key={i} d={line(tile.points)} fill={fills[tile.glaze]} />
      ))}
    </svg>
  );
}

/** What moves with every picture. It is kept out of React: it is drawn, not laid out. */
interface Now {
  hand: Hand | null;
  grasp: Grasp;
  sight: Sight;
  /** where the fingers are, in the picture and in pixels of the window, and where they are shown on the way there */
  tips: Spot;
  spot: Spot | null;
  shown: Spot | null;
  /** what they point at, and what they pointed at when each of the last pictures came */
  on: Element | null;
  was: { at: number; on: Element | null }[];
  piece: Carried | null;
  /** the place that was taken hold of, in pixels, and when the hand went away with it */
  aimed: Spot;
  stirred: number | null;
  /** where the fingers were then, how far that was from the place, and how much of it is left */
  from: Spot;
  away: Spot;
  left: number;
  turned: number;
  /** where the bench was last asked to show the piece, and how: it is laid as it was seen */
  carried: [x: number, y: number, turned: number] | null;
  /** the same in half pixels, and null when the bench did not show it there */
  asked: string | null;
}
const start = (): Now => ({
  hand: null,
  grasp: EMPTY,
  sight: opened(0),
  tips: [0, 0],
  spot: null,
  shown: null,
  on: null,
  was: [],
  piece: null,
  aimed: [0, 0],
  stirred: null,
  from: [0, 0],
  away: [0, 0],
  left: 1,
  turned: 0,
  carried: null,
  asked: null,
});

/** Where the piece is for a place of the fingers: the further they have carried it, the better it lies between them. */
function pieceAt(held: Now, [x, y]: Spot): Spot {
  const { aimed, stirred, from, away } = held;
  if (stirred === null) return aimed;
  held.left = Math.min(held.left, Math.max(0, 1 - Math.hypot(x - from[0], y - from[1]) / COMES));
  return [x + away[0] * held.left, y + away[1] * held.left];
}

/**
 * The learner's own hand at a bench, from the camera. It lies over the bench as a hand of tiles: it takes a piece
 * between thumb and index, turns it, lays it down, and presses the buttons around in the same way. The bench says what
 * this means for its pieces. It stands in a strip of its own, so that nothing on the bench is covered.
 */
export function BenchHand({ glaze, handled, onClose }: { glaze: Glaze; handled: Handled; onClose: () => void }) {
  const { t, locale } = useT();
  const strip = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLCanvasElement>(null);
  const guide = useRef<HTMLCanvasElement>(null);
  const [ratio, setRatio] = useState(4 / 3);
  const [does, setDoes] = useState<"none" | "points" | "holds">("none");
  const now = useRef(start());
  const hands = useRef(handled);
  useEffect(() => {
    hands.current = handled;
  });

  /** The bench and the buttons under it: all that the hand can reach. */
  const reach = () => strip.current!.closest("[data-workspace]")!;
  /** Where a place of the picture lies on the part of it that is on the screen. */
  const onScreen = (spot: Spot): Spot => {
    const box = reach().getBoundingClientRect();
    const [top, low] = [Math.max(0, box.top), Math.min(window.innerHeight, box.bottom)];
    const [u, v] = onBench(spot, ratio);
    return [box.left + u * box.width, top + v * (low - top)];
  };
  const under = ([x, y]: Spot): Element | null => {
    const around = reach();
    for (const away of REACH)
      for (let k = 0; k < (away ? 8 : 1); k++) {
        const angle = (k * Math.PI) / 4;
        const there = document.elementFromPoint(x + away * Math.cos(angle), y + away * Math.sin(angle));
        const found = there?.closest(USED);
        if (found && around.contains(found)) return found;
      }
    return null;
  };
  const point = (on: Element | null) => {
    const held = now.current;
    if (held.on === on) return;
    held.on?.removeAttribute("data-aimed");
    on?.setAttribute("data-aimed", "");
    held.on = on;
  };
  /**
   * The sheet the hand is drawn on also says what was seen of its fingers: open, closed, or nothing without a hand. The
   * browser tests read it there, as a person reads it off the drawn hand.
   */
  const fingers = (seen: "" | "open" | "closed") => paper.current?.setAttribute("data-hand", seen);
  /** Nothing stays in a hand that is no longer there. */
  const gone = () => {
    if (now.current.piece) hands.current.drop();
    point(null);
    fingers("");
    now.current = { ...start(), sight: now.current.sight };
  };

  const onSeen = ({ at, hand }: Seen) => {
    const held = now.current;
    held.sight = looked(held.sight, at, Boolean(hand));
    if (!hand) {
      if (held.sight.away > FLICKER) held.hand = null;
      if (held.sight.away > GONE && held.spot) {
        gone();
        setDoes("none");
      }
      return;
    }
    const { now: grasp, deed } = grasped(held.grasp, hand, at);
    held.was = [...held.was.filter((one) => at - one.at < 1000), { at, on: held.on }];
    held.grasp = grasp;
    held.hand = hand;
    fingers(grasp.took ? "closed" : "open");
    held.tips = deed.spot;
    held.spot = onScreen(deed.spot);
    if (deed.name === "takes") {
      const aimed = onScreen(deed.aimed.spot);
      // what was ringed when the fingers began to close is what was meant
      const ringed = held.was.find((one) => one.at === deed.aimed.at)?.on;
      const on = ringed?.isConnected ? ringed : under(aimed);
      point(null);
      held.piece = on && hands.current.take(on, ...aimed);
      Object.assign(held, { aimed, stirred: null, left: 1, turned: 0, carried: null, asked: null });
      used();
      if (on && !held.piece) (on as HTMLElement).click();
    } else if (deed.name === "carries") {
      held.turned = deed.turned;
      if (held.stirred === null) {
        held.from = held.spot;
        held.away = [held.aimed[0] - held.spot[0], held.aimed[1] - held.spot[1]];
        const { spot: took, hand: then } = grasp.took!;
        const gone = Math.hypot(deed.spot[0] - took[0], deed.spot[1] - took[1]) / then.palm;
        if (gone > STIRS || deed.turned) held.stirred = at;
      }
    } else if (deed.name === "leaves" && held.piece) {
      // one that was only touched stays where it lies
      if (held.carried && held.stirred !== null && held.stirred <= deed.laid.at) hands.current.lay(...held.carried);
      else hands.current.drop();
      held.piece = null;
    }
    setDoes(held.piece ? "holds" : "points");
  };
  const { state: camera, video, board, start: turnOn, used } = useHandCamera(onSeen);
  const on = camera.name === "on";
  const running = on || camera.name === "fetching";

  const { one, two } = glaze;
  const frame = useRef((ms: number, at: number) => void [ms, at]);
  const aimedAt = useRef(0);
  useEffect(() => {
    /** One frame of the screen: the hand over the bench, with what it holds, and its place in the small picture. */
    frame.current = (ms, at) => {
      const held = now.current;
      const dense = Math.min(2, window.devicePixelRatio || 1);
      const sheet = paper.current!;
      const g = sheet.getContext("2d")!;
      if (sheet.width !== PAPER * dense) sheet.width = sheet.height = PAPER * dense;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, sheet.width, sheet.height);
      const { hand, spot, tips } = held;
      if (spot) {
        const [x, y] = (held.shown = held.shown ? followed(held.shown, spot, ms) : spot);
        if (held.piece) {
          const [px, py] = pieceAt(held, [x, y]);
          // a hand held still asks for nothing new
          const move = `${Math.round(px * 2)} ${Math.round(py * 2)} ${held.turned}`;
          if (held.asked !== move) {
            held.carried = [px, py, held.turned];
            held.asked = hands.current.carry(px, py, held.turned) ? move : null;
          }
          // off the bench it is shown in the hand itself
          if (held.asked === null) {
            const angle = (held.turned * Math.PI) / 4;
            const [cos, sin] = [Math.cos(angle) * PIECE * dense, Math.sin(angle) * PIECE * dense];
            g.setTransform(cos, sin, -sin, cos, (PAPER / 2 + px - x) * dense, (PAPER / 2 + py - y) * dense);
            g.beginPath();
            held.piece.points.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b)));
            g.closePath();
            Object.assign(g, { fillStyle: held.piece.fill, strokeStyle: PAINT.joint, lineWidth: 2 / PIECE });
            g.fill();
            g.stroke();
          }
        } else if (at - aimedAt.current > AIMING) {
          aimedAt.current = at;
          point(under([x, y]));
        }
        const box = sheet.offsetParent?.getBoundingClientRect() ?? { left: 0, top: 0 };
        sheet.style.transform = `translate(${x - box.left - PAPER / 2}px, ${y - box.top - PAPER / 2}px)`;
        if (hand) {
          const size = PALM / hand.palm;
          const [left, top] = tips.map((value) => (PAPER / 2 - value * size) * dense);
          g.setTransform(dense, 0, 0, dense, left, top);
          drawHand(g, hand, size, { one, two });
        }
      }

      // the part of the picture that stands for the bench, and the place between the fingers
      const small = guide.current!;
      const [w, h] = [small.clientWidth, small.clientHeight].map((side) => Math.round(side * dense));
      if (small.width !== w || small.height !== h) Object.assign(small, { width: w, height: h });
      const s = small.getContext("2d")!;
      s.clearRect(0, 0, w, h);
      const part = boxOf(ratio);
      Object.assign(s, { strokeStyle: PAINT.ivory, fillStyle: PAINT.saffron, lineWidth: 1.5 * dense });
      s.setLineDash([4 * dense, 3 * dense]);
      s.strokeRect(part.x * h, part.y * h, part.width * h, part.height * h);
      if (hand) {
        s.beginPath();
        s.arc(tips[0] * h, tips[1] * h, 4 * dense, 0, 7);
        s.fill();
      }
    };
  });
  const leave = useRef(gone);
  useEffect(() => {
    leave.current = gone;
  });
  useEffect(() => {
    if (!on) return;
    let before = performance.now();
    let next = requestAnimationFrame(function each(at) {
      next = requestAnimationFrame(each);
      frame.current(Math.min(100, Math.max(0, at - before)), at);
      before = at;
    });
    return () => {
      cancelAnimationFrame(next);
      leave.current();
    };
  }, [on]);

  const trouble = camera.name === "off" ? camera.trouble : null;
  const coming =
    camera.name === "asking"
      ? t("studio.gesture.asking")
      : camera.name === "fetching"
        ? camera.part < 1
          ? t("studio.gesture.fetching", { part: share(Math.floor(camera.part * 100) / 100, locale) })
          : t("studio.gesture.starting")
        : null;

  return (
    <>
      <div
        ref={strip}
        className={cx(
          "shrink-0 items-center gap-3 border-t border-line bg-card px-3 py-2",
          running ? "flex" : "hidden",
        )}
      >
        <div
          dir="ltr"
          className="relative h-20 shrink-0 overflow-hidden"
          style={{ aspectRatio: ratio, background: "var(--env-deep)" }}
        >
          <video
            ref={video}
            muted
            playsInline
            aria-hidden="true"
            tabIndex={-1}
            onLoadedMetadata={(event) =>
              setRatio(event.currentTarget.videoWidth / event.currentTarget.videoHeight || 4 / 3)
            }
            className="absolute inset-0 h-full w-full opacity-0"
          />
          <canvas
            ref={board}
            width={0}
            aria-hidden="true"
            className="absolute inset-0 h-full w-full -scale-x-100 opacity-60 contrast-75 grayscale"
          />
          <canvas ref={guide} aria-hidden="true" className="absolute inset-0 h-full w-full" />
        </div>
        <div className="min-w-0 flex-1 text-sm leading-snug">
          <p className="flex items-center gap-1.5 text-xs font-semibold">
            <span className="h-2 w-2 shrink-0 rounded-full bg-saffron" aria-hidden="true" />
            {t("studio.gesture.on")}
          </p>
          <p className="mt-0.5">
            {on &&
              {
                none: t("studio.hand.show"),
                points: t("studio.hand.free"),
                holds: t("studio.hand.holds"),
              }[does]}
          </p>
        </div>
        <button type="button" className="tool" onClick={onClose} title={t("studio.gesture.off")}>
          <CameraOff size={16} aria-hidden="true" />
          <span className="sr-only">{t("studio.gesture.off")}</span>
        </button>
      </div>
      <canvas
        ref={paper}
        data-hand=""
        aria-hidden="true"
        className={cx("pointer-events-none fixed left-0 top-0 z-30 opacity-90", !on && "hidden")}
        style={{ width: PAPER, height: PAPER }}
      />

      {!on && (
        <Sheet title={t("studio.gesture.byHand")} onClose={onClose}>
          <ol className="space-y-3">
            {HOW.map((how) => (
              <li key={how.does} className="flex items-center gap-4 text-sm">
                <HowPlate {...how} />
                <span>
                  {
                    {
                      point: t("studio.hand.point"),
                      take: t("studio.hand.take"),
                      turn: t("studio.hand.turn"),
                      lay: t("studio.hand.lay"),
                    }[how.does]
                  }
                </span>
              </li>
            ))}
          </ol>
          {trouble && (
            <div className="notice notice-warn mt-4 text-sm" role="alert">
              <span className="notice-sign">
                <Sign tone="warn" size={17} />
              </span>
              <p>{t(`studio.gesture.trouble.${trouble}`)}</p>
            </div>
          )}
          <Button className="btn btn-env mt-5" onClick={() => void turnOn()} busy={camera.name !== "off"}>
            <Camera size={16} aria-hidden="true" />
            {t("studio.gesture.camera")}
          </Button>
          <p role="status" className="mt-3 min-h-6 text-sm">
            {coming}
          </p>
          <p className="mt-1 text-sm text-muted">{t("studio.hand.promise", { n: READER_MB })}</p>
        </Sheet>
      )}
    </>
  );
}
