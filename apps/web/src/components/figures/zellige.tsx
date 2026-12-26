"use client";

import { useId, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useT } from "@/i18n/client";
import { number } from "@/lib/format";
import { PIECES, angleCounts, aroundPoint, twoSquares, walk, wallStars, type PieceId, type Point } from "@/lib/figures";
import { Fact, Facts, INK, Pill, Pills, Range, Shell, Verdict, at, drag, ltr, path, px, tint } from "./parts";

const RAD = Math.PI / 180;
const polar = (radius: number, degrees: number): Point => [
  px(radius * Math.cos(degrees * RAD)),
  px(radius * Math.sin(degrees * RAD)),
];

// ------------------------------------------------------------------- khatam

/** Two squares on one centre: the star appears only when the second is turned by 45°. */
export function Khatam() {
  const { t, locale } = useT();
  const [turn, setTurn] = useState(20);
  const svg = useRef<SVGSVGElement>(null);
  const star = twoSquares(turn);
  const single = turn === 0 || turn === 90;
  const mm = (value: number) => number(value, locale, 1);

  const move = (event: ReactPointerEvent<SVGElement>) => {
    const [x, y] = at(svg.current, event);
    let angle = Math.atan2(-y, x) / RAD - 45;
    if (angle <= -135) angle += 360;
    const next = Math.min(90, Math.max(0, angle));
    setTurn(Math.abs(next - 45) <= 2.5 ? 45 : Math.round(next));
  };
  const handle = polar(96, 45 + turn);
  const arc = [polar(96, 45), polar(96, 135)];

  return (
    <Shell
      stage={
        <svg
          ref={svg}
          viewBox="-115 -115 230 230"
          role="img"
          aria-label={t("figure.khatam.aria", { n: turn })}
          className="block w-full"
        >
          <circle r="96" fill="none" stroke={INK.line} strokeDasharray="2 4" />
          <path
            d={`M${arc[0][0]},${-arc[0][1]} A96,96 0 0 0 ${arc[1][0]},${-arc[1][1]}`}
            fill="none"
            stroke={INK.muted}
            strokeWidth="1.5"
          />
          <rect x="-50" y="-50" width="100" height="100" fill="none" stroke={INK.muted} strokeWidth="1.2" />
          <polygon
            points={path(star.outline)}
            fill={tint(INK.a, star.regular ? 34 : 20)}
            stroke={INK.text}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <polygon
            points={path([0, 1, 2, 3].map((k) => polar(50 * Math.SQRT2, 45 + turn + 90 * k)))}
            fill="none"
            stroke={INK.b}
            strokeWidth="1.6"
          />
          {star.outline
            .filter((_, i) => i % 2 === 0)
            .map(([x, y], i) => (
              <circle key={i} cx={px(x)} cy={px(-y)} r="2.4" fill={INK.text} />
            ))}
          {turn >= 12 && (
            <text
              x={polar(82, 45 + turn / 2)[0]}
              y={-polar(82, 45 + turn / 2)[1]}
              fontSize="9"
              textAnchor="middle"
              dominantBaseline="middle"
              fill={INK.fg}
            >
              {turn}°
            </text>
          )}
          {90 - turn >= 12 && (
            <text
              x={polar(82, 90 + turn / 2)[0]}
              y={-polar(82, 90 + turn / 2)[1]}
              fontSize="9"
              textAnchor="middle"
              dominantBaseline="middle"
              fill={INK.fg}
            >
              {90 - turn}°
            </text>
          )}
          {/* a wide, invisible ring: the whole circle answers to a finger, not only the handle */}
          <circle
            r="96"
            fill="none"
            stroke="transparent"
            strokeWidth="34"
            style={{ touchAction: "none", cursor: "grab" }}
            {...drag(move)}
          />
          <circle
            cx={handle[0]}
            cy={-handle[1]}
            r="9"
            fill={INK.a}
            stroke={INK.paper}
            strokeWidth="2.5"
            pointerEvents="none"
          />
        </svg>
      }
      controls={
        <Range label={t("figure.khatam.ring")} value={turn} min={0} max={90} onChange={setTurn} shown={`${turn}°`} />
      }
    >
      {/* with no turn at all there is no star to measure: one square, and nothing to say about tips */}
      {!single && (
        <Facts>
          <Fact label={t("figure.khatam.spacing")}>
            {t("figure.khatam.two", { a: ltr(`${turn}°`), b: ltr(`${90 - turn}°`) })}
          </Fact>
          <Fact label={t("figure.khatam.notches")}>
            {t("figure.khatam.two", { a: ltr(`${270 - turn}°`), b: ltr(`${180 + turn}°`) })}
          </Fact>
          <Fact label={t("figure.khatam.edges")}>
            {star.regular
              ? t("figure.khatam.edgesOne", { a: mm(star.edges[0]) })
              : t("figure.khatam.edgesTwo", { a: mm(star.edges[0]), b: mm(star.edges[1]) })}
          </Fact>
        </Facts>
      )}
      <Verdict tone={star.regular ? "ok" : undefined}>
        {t(single ? "figure.khatam.one" : star.regular ? "figure.khatam.regular" : "figure.khatam.irregular")}
      </Verdict>
      {!single && <p className="text-xs text-muted">{t("figure.khatam.note")}</p>}
    </Shell>
  );
}

// ------------------------------------------------------------------- family

const FAMILY: PieceId[] = ["khatam", "louza", "saft", "square", "octagon"];

/** A piece drawn with one edge length, centred on its own middle. */
function piece(id: PieceId, edge: number): Point[] {
  const points = walk(PIECES[id], edge);
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1]);
  const cx0 = (Math.min(...xs) + Math.max(...xs)) / 2,
    cy0 = (Math.min(...ys) + Math.max(...ys)) / 2;
  return points.map(([x, y]) => [x - cx0, y - cy0]);
}

/** The inside angle at each corner of a shape drawn anticlockwise, and which way is out. */
function corners(points: Point[]): { at: Point; angle: number; out: Point }[] {
  const n = points.length;
  return points.map((p, i) => {
    const a = points[(i + n - 1) % n],
      b = points[(i + 1) % n];
    const u: Point = [a[0] - p[0], a[1] - p[1]],
      v: Point = [b[0] - p[0], b[1] - p[1]];
    const lu = Math.hypot(...u),
      lv = Math.hypot(...v);
    const between = Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (lu * lv)))) / RAD;
    const reflex = (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]) < 0;
    const sum: Point = [u[0] / lu + v[0] / lv, u[1] / lu + v[1] / lv];
    const length = Math.hypot(...sum) || 1;
    const sign = reflex ? 1 : -1;
    return {
      at: p,
      angle: Math.round(reflex ? 360 - between : between),
      out: [(sign * sum[0]) / length, (sign * sum[1]) / length],
    };
  });
}

/** Where each piece lies on the board: the star and its heart above, the three fillers below. */
const PLACE: Record<PieceId, Point> = {
  khatam: [-60, 40],
  octagon: [90, 40],
  louza: [-102, -86],
  saft: [2, -86],
  square: [100, -86],
};
const EDGE = 28;

/** Five shapes, one edge: what changes from one to the next is the angle. */
export function Family() {
  const { t } = useT();
  const [chosen, setChosen] = useState<PieceId>("louza");
  const counts = angleCounts(PIECES[chosen]);
  const shapes = FAMILY.map((id) => {
    const [dx, dy] = PLACE[id];
    return { id, points: piece(id, EDGE).map(([x, y]): Point => [x + dx, y + dy]) };
  });
  return (
    <Shell
      stage={
        <svg viewBox="-150 -125 300 250" role="img" aria-label={t("figure.family.aria")} className="block w-full">
          {shapes.map(({ id, points }) => (
            <g key={id} onClick={() => setChosen(id)} className="cursor-pointer">
              <polygon
                points={path(points)}
                fill={chosen === id ? tint(INK.a, 32) : tint(INK.b, 10)}
                stroke={chosen === id ? INK.text : INK.muted}
                strokeWidth={chosen === id ? 2 : 1.2}
                strokeLinejoin="round"
              />
              {/* the one measure: the same edge, thick, on every piece */}
              <line
                x1={px(points[0][0])}
                y1={px(-points[0][1])}
                x2={px(points[1][0])}
                y2={px(-points[1][1])}
                stroke={INK.a}
                strokeWidth="4.5"
                strokeLinecap="round"
              />
            </g>
          ))}
          {corners(shapes.find(({ id }) => id === chosen)!.points).map((corner, i) => (
            <text
              key={i}
              x={px(corner.at[0] + corner.out[0] * 12)}
              y={px(-(corner.at[1] + corner.out[1] * 12))}
              fontSize="9"
              textAnchor="middle"
              dominantBaseline="middle"
              fill={INK.fg}
              pointerEvents="none"
            >
              {corner.angle}°
            </text>
          ))}
        </svg>
      }
      controls={
        <Pills label={t("figure.family.pick")}>
          {FAMILY.map((id) => (
            <Pill key={id} pressed={chosen === id} onClick={() => setChosen(id)}>
              {t(`figure.family.${id}`)}
            </Pill>
          ))}
        </Pills>
      }
    >
      <Facts>
        <Fact label={t("figure.family.angles")}>
          {counts.map(([angle, times]) => t("figure.family.times", { n: times, a: angle })).join(" · ")}
        </Fact>
      </Facts>
      <p>{t("figure.family.edges", { n: PIECES[chosen].length })}</p>
      <p className="text-muted">{t("figure.family.sharpest", { a: counts[0][0] })}</p>
      <p className="text-xs text-muted">{t("figure.family.same")}</p>
    </Shell>
  );
}

// ------------------------------------------------------------------- vertex

const CORNERS = [45, 90, 135, 225];
/** A point on a circle, counted clockwise from the top, in screen units. */
const clock = (radius: number, degrees: number): Point => [
  px(radius * Math.sin(degrees * RAD)),
  px(-radius * Math.cos(degrees * RAD)),
];
const sector = (radius: number, from: number, to: number) => {
  const [x0, y0] = clock(radius, from),
    [x1, y1] = clock(radius, to);
  return `M0,0 L${x0},${y0} A${radius},${radius} 0 ${to - from > 180 ? 1 : 0} 1 ${x1},${y1} Z`;
};

/** Corners laid round a point: they must make one full turn, no more, no less. */
export function Vertex() {
  const { t } = useT();
  const [laid, setLaid] = useState<number[]>([225]);
  const hatch = useId();
  const { sum, left, state } = aroundPoint(laid);
  let from = 0;
  const wedges = laid.map((corner, i) => {
    const wedge = { corner, from, to: from + corner, i };
    from += corner;
    return wedge;
  });
  return (
    <Shell
      stage={
        <svg
          viewBox="-110 -110 220 220"
          role="img"
          aria-label={t("figure.vertex.aria", { n: sum })}
          className="block w-full"
        >
          <defs>
            <pattern id={hatch} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="6" height="6" fill={tint(INK.warn, 30)} />
              <line x1="0" y1="0" x2="0" y2="6" stroke={INK.warn} strokeWidth="2" />
            </pattern>
          </defs>
          <circle r="84" fill="none" stroke={INK.line} />
          {wedges.map(({ corner, from: start, to, i }) => (
            <g key={i}>
              <path
                d={sector(84, start, Math.min(to, 360))}
                fill={tint(i % 2 ? INK.b : INK.a, i % 2 ? 42 : 30)}
                stroke={INK.fg}
                strokeWidth="1"
                strokeLinejoin="round"
              />
              <text
                x={clock(54, (start + Math.min(to, 360)) / 2)[0]}
                y={clock(54, (start + Math.min(to, 360)) / 2)[1]}
                fontSize="10"
                textAnchor="middle"
                dominantBaseline="middle"
                fill={INK.fg}
              >
                {corner}°
              </text>
            </g>
          ))}
          {/* what goes past the full turn lies on top of the first corner: two pieces in one place */}
          {state === "over" && (
            <path d={sector(84, 0, sum - 360)} fill={`url(#${hatch})`} stroke={INK.warn} strokeWidth="1.5" />
          )}
          {state === "open" && sum > 0 && (
            <>
              <path
                d={`M${clock(96, sum)[0]},${clock(96, sum)[1]} A96,96 0 ${left > 180 ? 1 : 0} 1 ${clock(96, 359.9)[0]},${clock(96, 359.9)[1]}`}
                fill="none"
                stroke={INK.muted}
                strokeWidth="1.5"
                strokeDasharray="3 4"
              />
              <text
                x={clock(left >= 30 ? 70 : 100, sum + left / 2)[0]}
                y={clock(left >= 30 ? 70 : 100, sum + left / 2)[1]}
                fontSize="10"
                textAnchor="middle"
                dominantBaseline="middle"
                fill={INK.muted}
              >
                {left}°
              </text>
            </>
          )}
          <circle r="3.5" fill={INK.fg} />
        </svg>
      }
      controls={
        <>
          <Pills label={t("figure.vertex.add")}>
            {CORNERS.map((corner) => (
              <Pill key={corner} onClick={() => setLaid([...laid, corner])} disabled={state === "over"}>
                {corner === 225 ? t("figure.vertex.notch") : `${corner}°`}
              </Pill>
            ))}
          </Pills>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setLaid(laid.slice(0, -1))}
              disabled={!laid.length}
            >
              {t("figure.vertex.undo")}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setLaid([])} disabled={!laid.length}>
              {t("figure.reset")}
            </button>
          </div>
        </>
      }
    >
      <Facts>
        <Fact label={t("figure.vertex.sum")}>{laid.length > 1 ? `${laid.join(" + ")} = ${sum}°` : `${sum}°`}</Fact>
      </Facts>
      <Verdict tone={state === "closed" ? "ok" : state === "over" ? "warn" : undefined}>
        {state === "closed"
          ? t("figure.vertex.closed")
          : state === "over"
            ? t("figure.vertex.over", { n: -left })
            : sum
              ? t("figure.vertex.left", { n: left })
              : t("figure.vertex.empty")}
      </Verdict>
    </Shell>
  );
}

// ----------------------------------------------------------------- symmetry

const HEART = twoSquares(45, 36 * Math.SQRT2).outline;
const PETAL: Point[] = [
  [40, 0],
  [62, 9],
  [86, 0],
  [62, -9],
];
const BLADE: Point[] = [
  [40, 0],
  [66, 5],
  [90, 26],
  [60, 17],
];

function Motif({ swirl, ghost }: { swirl: boolean; ghost?: boolean }) {
  const stroke = ghost ? INK.muted : INK.text;
  const dash = ghost ? "3 3" : undefined;
  return (
    <>
      <polygon
        points={path(HEART)}
        fill={ghost ? "none" : tint(INK.b, 45)}
        stroke={stroke}
        strokeWidth="1.6"
        strokeDasharray={dash}
        strokeLinejoin="round"
      />
      {Array.from({ length: 8 }, (_, k) => (
        <polygon
          key={k}
          points={path(swirl ? BLADE : PETAL)}
          transform={`rotate(${-45 * k})`}
          fill={ghost ? "none" : tint(INK.a, 40)}
          stroke={stroke}
          strokeWidth="1.6"
          strokeDasharray={dash}
          strokeLinejoin="round"
        />
      ))}
      {/* a mark on the rim, so the eye can tell the panel really moved */}
      <polygon
        points="-6,-106 6,-106 0,-96"
        fill={ghost ? "none" : INK.fg}
        stroke={ghost ? INK.muted : "none"}
        strokeDasharray={dash}
      />
    </>
  );
}

/** Rotation and reflection are two different tests. A swirling panel passes one and fails the other. */
export function Symmetry() {
  const { t } = useT();
  const [swirl, setSwirl] = useState(true);
  const [turns, setTurns] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [tried, setTried] = useState({ turn: false, flip: false });
  const choose = (next: boolean) => {
    setSwirl(next);
    setTurns(0);
    setFlipped(false);
    setTried({ turn: false, flip: false });
  };
  // a plain star matches its mirror image at any turn; a swirl never does
  const mirrorMatches = !swirl;
  return (
    <Shell
      stage={
        <svg viewBox="-115 -115 230 230" role="img" aria-label={t("figure.symmetry.aria")} className="block w-full">
          <Motif swirl={swirl} ghost />
          <g
            style={{
              transform: `rotate(${45 * turns}deg) scaleX(${flipped ? -1 : 1})`,
              transition: "transform 650ms cubic-bezier(.3,.7,.2,1)",
            }}
          >
            <Motif swirl={swirl} />
          </g>
        </svg>
      }
      controls={
        <>
          <Pills label={t("figure.symmetry.motif")}>
            <Pill pressed={!swirl} onClick={() => choose(false)}>
              {t("figure.symmetry.star")}
            </Pill>
            <Pill pressed={swirl} onClick={() => choose(true)}>
              {t("figure.symmetry.swirl")}
            </Pill>
          </Pills>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-env btn-sm"
              onClick={() => {
                setTurns(turns + 1);
                setTried({ ...tried, turn: true });
              }}
            >
              {t("figure.symmetry.turn")}
            </button>
            <button
              type="button"
              className="btn btn-env btn-sm"
              onClick={() => {
                setFlipped(!flipped);
                setTried({ ...tried, flip: true });
              }}
              aria-pressed={flipped}
            >
              {t("figure.symmetry.flip")}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => choose(swirl)}
              disabled={!tried.turn && !tried.flip}
            >
              {t("figure.reset")}
            </button>
          </div>
        </>
      }
    >
      <Facts>
        <Fact label={t("figure.symmetry.turnTest")}>
          {tried.turn ? t("figure.symmetry.lands") : t("figure.symmetry.notTried")}
        </Fact>
        <Fact label={t("figure.symmetry.mirrorTest")}>
          {!tried.flip
            ? t("figure.symmetry.notTried")
            : mirrorMatches
              ? t("figure.symmetry.lands")
              : t("figure.symmetry.differs")}
        </Fact>
      </Facts>
      {tried.turn && tried.flip && (
        <Verdict tone={mirrorMatches ? "ok" : "warn"}>
          {t(mirrorMatches ? "figure.symmetry.both" : "figure.symmetry.turnOnly")}
        </Verdict>
      )}
    </Shell>
  );
}

// ------------------------------------------------------------------- layers

const GLAZES = [INK.a, INK.b, INK.a, INK.text, INK.b, INK.a, INK.b];

/** A panel from the side: set blind on the floor, backed with plaster, then turned and raised. */
export function Layers() {
  const { t, dir } = useT();
  const [step, setStep] = useState(1);
  const total = 5;
  // lying on the floor, then lifted and turned glaze up, then stood against the wall, glaze to the room
  const slab =
    step === 4
      ? "translate(0px, -58px) rotate(180deg) scale(1)"
      : step === 5
        ? "translate(98.6px, -57.8px) rotate(90deg) scale(0.7)"
        : "translate(0px, 0px) rotate(0deg) scale(1)";
  const Back = dir === "rtl" ? ChevronRight : ChevronLeft,
    Forward = dir === "rtl" ? ChevronLeft : ChevronRight;
  return (
    <Shell
      stage={
        <svg
          viewBox="0 0 320 210"
          role="img"
          aria-label={t("figure.layers.aria", { a: step, b: total })}
          className="block w-full"
        >
          {/* the floor, and from the last step the wall */}
          <line x1="14" y1="172" x2="306" y2="172" stroke={INK.fg} strokeWidth="2" />
          {Array.from({ length: 20 }, (_, i) => (
            <line key={i} x1={20 + i * 15} y1="172" x2={12 + i * 15} y2="182" stroke={INK.muted} strokeWidth="1" />
          ))}
          <text x="20" y="198" fontSize="10" fill={INK.muted}>
            {t("figure.layers.floor")}
          </text>
          {step === 5 && (
            <>
              <line x1="262" y1="20" x2="262" y2="172" stroke={INK.fg} strokeWidth="2" />
              {Array.from({ length: 10 }, (_, i) => (
                <line key={i} x1="262" y1={26 + i * 15} x2="272" y2={18 + i * 15} stroke={INK.muted} strokeWidth="1" />
              ))}
              <text x="276" y="100" fontSize="10" fill={INK.muted}>
                {t("figure.layers.wall")}
              </text>
            </>
          )}
          {step >= 2 && (
            <g
              style={{
                transform: slab,
                transformBox: "fill-box",
                transformOrigin: "center",
                transition: "transform 700ms cubic-bezier(.3,.7,.2,1)",
              }}
            >
              {step >= 3 && (
                <rect
                  x="40"
                  y="118"
                  width="208"
                  height="26"
                  fill={tint(INK.fg, 12)}
                  stroke={INK.muted}
                  strokeWidth="1"
                />
              )}
              {GLAZES.map((glaze, i) => (
                <g key={i}>
                  <rect
                    x={41 + i * 29.6}
                    y="144"
                    width="28"
                    height="20"
                    fill={tint(INK.b, 22)}
                    stroke={INK.muted}
                    strokeWidth="0.8"
                  />
                  <rect x={41 + i * 29.6} y="164" width="28" height="8" fill={glaze} />
                </g>
              ))}
            </g>
          )}
          {/* each layer is named beside itself */}
          {(step === 2 || step === 3) && (
            <>
              <text x="254" y="170.5" fontSize="10" fill={INK.fg}>
                {t("figure.layers.glaze")}
              </text>
              <text x="254" y="155.5" fontSize="10" fill={INK.fg}>
                {t("figure.layers.clay")}
              </text>
            </>
          )}
          {step === 3 && (
            <text x="254" y="134.5" fontSize="10" fill={INK.fg}>
              {t("figure.layers.plaster")}
            </text>
          )}
          {step === 4 && (
            <>
              <text x="254" y="67.5" fontSize="10" fill={INK.fg}>
                {t("figure.layers.glaze")}
              </text>
              <text x="254" y="104.5" fontSize="10" fill={INK.fg}>
                {t("figure.layers.plaster")}
              </text>
            </>
          )}
          {step === 5 && (
            <text x="217" y="60" fontSize="10" textAnchor="end" fill={INK.fg}>
              {t("figure.layers.glaze")}
            </text>
          )}
        </svg>
      }
      controls={
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setStep(step - 1)}
            disabled={step === 1}
            aria-label={t("action.previous")}
          >
            <Back size={17} aria-hidden="true" />
          </button>
          <p className="min-w-0 flex-1 text-center text-sm font-semibold">
            {t("figure.layers.step", { a: step, b: total })}
          </p>
          <button
            type="button"
            className="btn btn-env btn-sm"
            onClick={() => setStep(step + 1)}
            disabled={step === total}
            aria-label={t("action.next")}
          >
            <Forward size={17} aria-hidden="true" />
          </button>
        </div>
      }
    >
      <Verdict tone={step === total ? "ok" : undefined}>{t(`figure.layers.s${step as 1 | 2 | 3 | 4 | 5}`)}</Verdict>
    </Shell>
  );
}

// --------------------------------------------------------------------- cell

const SIZE = 60,
  MAX_C = 6,
  MAX_R = 4;
const STAR = twoSquares(45, 26).outline;

/** One cell, repeated: where four cells meet, their quarter stars make a whole one. */
export function Cell() {
  const { t } = useT();
  const [columns, setColumns] = useState(2);
  const [rows, setRows] = useState(1);
  const [outlined, setOutlined] = useState(true);
  const svg = useRef<SVGSVGElement>(null);
  const clip = useId();
  const stars = wallStars(columns, rows);
  const move = (event: ReactPointerEvent<SVGElement>) => {
    const [x, y] = at(svg.current, event);
    setColumns(Math.min(MAX_C, Math.max(1, Math.ceil(x / SIZE))));
    // the wall is built from the floor up
    setRows(Math.min(MAX_R, Math.max(1, Math.ceil((MAX_R * SIZE - y) / SIZE))));
  };
  const top = (MAX_R - rows) * SIZE;
  return (
    <Shell
      stage={
        <svg
          ref={svg}
          viewBox={`-1 -1 ${MAX_C * SIZE + 2} ${MAX_R * SIZE + 2}`}
          role="img"
          aria-label={t("figure.cell.aria", { a: columns, b: rows })}
          className="block w-full"
          style={{ touchAction: "none", cursor: "crosshair" }}
          {...drag(move)}
        >
          <defs>
            <clipPath id={clip}>
              <rect x="0" y={top} width={columns * SIZE} height={rows * SIZE} />
            </clipPath>
          </defs>
          {/* the wall still to cover */}
          {Array.from({ length: MAX_C * MAX_R }, (_, i) => (
            <rect
              key={i}
              x={(i % MAX_C) * SIZE}
              y={Math.floor(i / MAX_C) * SIZE}
              width={SIZE}
              height={SIZE}
              fill="none"
              stroke={INK.line}
              strokeDasharray="2 4"
            />
          ))}
          <g clipPath={`url(#${clip})`}>
            <rect x="0" y={top} width={columns * SIZE} height={rows * SIZE} fill={tint(INK.b, 16)} />
            {Array.from({ length: (columns + 1) * (rows + 1) }, (_, i) => {
              const c = i % (columns + 1),
                r = Math.floor(i / (columns + 1));
              return (
                <polygon
                  key={`j${i}`}
                  points={path(STAR)}
                  transform={`translate(${c * SIZE} ${top + r * SIZE})`}
                  fill={tint(INK.b, 70)}
                  stroke={INK.text}
                  strokeWidth="0.8"
                />
              );
            })}
            {Array.from({ length: columns * rows }, (_, i) => {
              const c = i % columns,
                r = Math.floor(i / columns);
              return (
                <polygon
                  key={`h${i}`}
                  points={path(STAR)}
                  transform={`translate(${(c + 0.5) * SIZE} ${top + (r + 0.5) * SIZE})`}
                  fill={tint(INK.a, 75)}
                  stroke={INK.text}
                  strokeWidth="0.8"
                />
              );
            })}
          </g>
          {outlined &&
            Array.from({ length: columns * rows }, (_, i) => (
              <rect
                key={`o${i}`}
                x={(i % columns) * SIZE}
                y={top + Math.floor(i / columns) * SIZE}
                width={SIZE}
                height={SIZE}
                fill="none"
                stroke={INK.fg}
                strokeWidth="1"
                strokeDasharray="5 3"
              />
            ))}
          <rect
            x="0"
            y={top}
            width={columns * SIZE}
            height={rows * SIZE}
            fill="none"
            stroke={INK.fg}
            strokeWidth="1.5"
          />
        </svg>
      }
      controls={
        <>
          <Range
            label={t("figure.cell.columns")}
            value={columns}
            min={1}
            max={MAX_C}
            onChange={setColumns}
            shown={String(columns)}
          />
          <Range
            label={t("figure.cell.rows")}
            value={rows}
            min={1}
            max={MAX_R}
            onChange={setRows}
            shown={String(rows)}
          />
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={outlined}
              onChange={(event) => setOutlined(event.target.checked)}
              style={{ accentColor: "var(--env-accent)" }}
            />
            {t("figure.cell.outline")}
          </label>
        </>
      }
    >
      <Facts>
        <Fact label={t("figure.cell.count")}>
          {columns} × {rows} = {stars.cells}
        </Fact>
        <Fact label={t("figure.cell.hearts")}>{stars.hearts}</Fact>
        <Fact label={t("figure.cell.joined")}>{stars.joined}</Fact>
      </Facts>
      <Verdict tone={stars.joined ? "ok" : undefined}>
        {t(stars.cells === 1 ? "figure.cell.one" : "figure.cell.many")}
      </Verdict>
    </Shell>
  );
}
