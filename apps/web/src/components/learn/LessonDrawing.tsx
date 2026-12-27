import type { ReactNode } from "react";
import { paintOf, type Paint } from "@/components/BenchDrawing";
import { STAR_POINTS } from "@/components/Logo";
import { cx } from "@/lib/format";
import {
  BLADE,
  closed,
  leaning,
  piece,
  plain,
  pointThreading,
  slice,
  stepped,
  stumbled,
  treadled,
  twoSquares,
  type Cloth,
  type PieceId,
  type Point,
} from "@/lib/figures";
import type { Environment } from "@/lib/types";

/** Every drawing is a square of this side. */
const SIDE = 96;
const MIDDLE = `translate(${SIDE / 2} ${SIDE / 2})`;

// ------------------------------------------------------------------ zellige

/** One square, and the same square turned by 45°. */
const Khatam = ({ ink, one, two }: Paint) => (
  <g transform={MIDDLE} fill="none">
    <circle r="41" stroke={ink} strokeOpacity="0.6" strokeDasharray="2 3.6" />
    <path d={closed(twoSquares(45, 52).outline)} fill={one} />
    <rect x="-26" y="-26" width="52" height="52" stroke={ink} strokeWidth="1.8" />
    <rect x="-26" y="-26" width="52" height="52" stroke={two} strokeWidth="1.8" transform="rotate(45)" />
  </g>
);

const FAMILY: [PieceId, Point][] = [
  ["khatam", [33, 33]],
  ["octagon", [76, 33]],
  ["saft", [19, 78]],
  ["square", [48, 78]],
  ["louza", [77, 78]],
];

/** Five pieces cut to one edge: the same length is marked on each. */
const Family = ({ ink, one, two }: Paint) =>
  FAMILY.map(([id, [x, y]]) => {
    const points = piece(id, 10).map(([dx, dy]): Point => [x + dx, y - dy]);
    const [[x0, y0], [x1, y1]] = points;
    return (
      <g key={id}>
        <path d={closed(points)} fill={id === "khatam" ? one : "none"} stroke={ink} strokeWidth="1.5" />
        <path d={`M${x0} ${y0}L${x1} ${y1}`} stroke={two} strokeWidth="3.6" strokeLinecap="round" />
      </g>
    );
  });

/** A notch of the star, a square and an almond make one full turn. */
const Vertex = ({ ink, one, two, deep }: Paint) => (
  <g transform={MIDDLE} stroke={ink} strokeWidth="1.8">
    <path d={slice(38, 0, 225)} fill={one} />
    <path d={slice(38, 225, 315)} fill={deep} />
    <path d={slice(38, 315, 360)} fill={two} />
    <circle r="3.4" fill={ink} stroke="none" />
  </g>
);

/** A wheel of blades lands on itself when it is turned, never when it is mirrored. */
const Symmetry = ({ ink, one, two }: Paint) => (
  <g transform={`${MIDDLE} scale(0.45)`} stroke={ink} strokeWidth="2.6">
    <path d="M0 -106V106" strokeDasharray="8 7" />
    {Array.from({ length: 8 }, (_, k) => (
      <path key={k} d={closed(BLADE.map(([x, y]): Point => [x, -y]))} fill={one} transform={`rotate(${45 * k + 12})`} />
    ))}
    <path d={closed(twoSquares(45, 51).outline)} fill={two} />
  </g>
);

/** A panel laid glaze down under its plaster, on its way up from the floor. */
const Layers = ({ ink, one, two }: Paint) => (
  <>
    <path d="M6 82H90" stroke={ink} strokeWidth="1.8" />
    <path
      d={Array.from({ length: 9 }, (_, i) => `M${13 + i * 9.4} 82l-5 6`).join("")}
      stroke={ink}
      strokeOpacity="0.55"
    />
    <rect x="20" y="63" width="64" height="19" fill="none" stroke={ink} strokeOpacity="0.7" strokeDasharray="3 3" />
    <g transform="rotate(-36 20 82)">
      <rect x="20" y="62" width="64" height="9" fill={ink} />
      {[one, two, one, two, one].map((glaze, i) => (
        <g key={i}>
          <rect x={20.4 + i * 12.8} y="71.6" width="12" height="6" fill={ink} fillOpacity="0.6" />
          <rect x={20.4 + i * 12.8} y="77.6" width="12" height="4.4" fill={glaze} stroke={ink} strokeWidth="0.6" />
        </g>
      ))}
    </g>
  </>
);

/** One cell and three more: the quarter stars at their corners meet in a whole one. */
const Cell = ({ ink, one, two, deep }: Paint) => {
  const cell = 29;
  const star = closed(twoSquares(45, 13).outline);
  const lines = [0, 1, 2, 3].map((i) => `M${i * cell} 0V${3 * cell}M0 ${i * cell}H${3 * cell}`).join("");
  return (
    <g transform="translate(4.5 4.5)" fill="none">
      <path d={lines} stroke={ink} strokeOpacity="0.55" strokeDasharray="2.5 3" />
      {/* a drawing inside the drawing cuts the stars at the edge of the wall */}
      <svg y={cell} width={2 * cell} height={2 * cell}>
        <rect width={2 * cell} height={2 * cell} fill={ink} />
        {[0, 1, 2].flatMap((r) =>
          [0, 1, 2].map((c) => (
            <path key={`${r}${c}`} d={star} fill={two} transform={`translate(${c * cell} ${r * cell})`} />
          )),
        )}
        {[0.5, 1.5].flatMap((r) =>
          [0.5, 1.5].map((c) => (
            <path key={`${r}${c}`} d={star} fill={one} transform={`translate(${c * cell} ${r * cell})`} />
          )),
        )}
      </svg>
      <rect y={2 * cell} width={cell} height={cell} stroke={deep} strokeWidth="1.4" strokeDasharray="4 2.6" />
    </g>
  );
};

// --------------------------------------------------------------------- wood

/** The same width cut two ways: rings lying down swell more than rings standing up. */
const Moisture = ({ ink, one, two, deep }: Paint) => {
  const board = (y: number, swell: number, grain: ReactNode) => (
    <>
      <rect
        x={20 - swell}
        y={y - 2.5}
        width={56 + 2 * swell}
        height="25"
        fill="none"
        stroke={ink}
        strokeDasharray="3 2.6"
      />
      <svg x="20" y={y} width="56" height="20" fill="none" stroke={deep} strokeWidth="1.3">
        <rect width="56" height="20" fill={two} stroke="none" />
        {grain}
      </svg>
      <path d={`M${15 - swell} ${y + 5}v10l-6 -5zM${81 + swell} ${y + 5}v10l6 -5z`} fill={one} stroke={ink} />
    </>
  );
  return (
    <>
      {board(
        21,
        5,
        [9, 17, 25, 33].map((r) => <ellipse key={r} cx="28" cy="23" rx={r} ry={r * 0.62} />),
      )}
      {board(57, 2, <path d={Array.from({ length: 11 }, (_, i) => `M${1 + i * 5.4} 0l2.6 20`).join("")} />)}
    </>
  );
};

/** The end of a rail, with the gauge set at its thirds: the middle one becomes the tongue. */
const Tenon = ({ ink, one, two }: Paint) => (
  <>
    <rect x="18" y="27" width="60" height="58" fill={two} stroke={ink} strokeWidth="1.6" />
    <rect x="38" y="27" width="20" height="58" fill={one} />
    {[38, 58].map((x) => (
      <g key={x}>
        <path d={`M${x} 18V90`} stroke={ink} strokeWidth="1.4" strokeDasharray="3.4 3" />
        <path d={`M${x - 5} 8h10l-5 9z`} fill={ink} />
      </g>
    ))}
  </>
);

/** A frame that leans: its two diagonals are no longer the same length. */
const Diagonals = ({ ink, two, deep }: Paint) => {
  const [a, b, c, d] = leaning(60, 52, 11).corners.map(([x, y]): Point => [12.5 + x, 74 - y]);
  return (
    <g fill="none">
      <path d={closed([a, b, c, d])} stroke={two} strokeWidth="9" strokeLinejoin="miter" />
      <path d={closed([a, b, c, d])} stroke={deep} strokeWidth="1.2" />
      <path d={`M${a}L${c}`} stroke={ink} strokeWidth="2" />
      <path d={`M${b}L${d}`} stroke={ink} strokeWidth="2" strokeDasharray="5 3.6" />
    </g>
  );
};

/** A stool from above, made as two ladders: the last push closes four joints that point the same way. */
const Closing = ({ ink, one, two }: Paint) => {
  const leg = (x: number, y: number) => (
    <rect key={`${x} ${y}`} x={x - 7} y={y - 7} width="14" height="14" fill={one} stroke={ink} strokeWidth="1.5" />
  );
  return (
    <>
      <path d="M22 78H74M22 17H74" stroke={two} strokeWidth="7" />
      <path d="M22 72V38M74 72V38" stroke={two} strokeWidth="7" />
      <path d="M22 38V32M74 38V32" stroke={ink} strokeWidth="3.4" />
      <path d="M48 28V54M41 47l7 8 7-8" stroke={ink} strokeWidth="2" fill="none" />
      {[leg(22, 78), leg(74, 78), leg(22, 17), leg(74, 17)]}
    </>
  );
};

// --------------------------------------------------------------------- loom

/** A piece of cloth, thread by thread. The first pick is the bottom row. */
function Swatch({ cloth, ink, two }: Pick<Paint, "ink" | "two"> & { cloth: Cloth }) {
  const cell = SIDE / cloth.length;
  const band = cell * 0.66,
    pad = (cell - band) / 2;
  const top = (row: number) => SIDE - (row + 1) * cell;
  const warp = cloth[0].map((_, c) => `M${c * cell + pad} 0h${band}V${SIDE}h${-band}z`).join("");
  const weft = cloth.map((_, r) => `M0 ${top(r) + pad}h${SIDE}v${band}h${-SIDE}z`).join("");
  const over = cloth
    .flatMap((row, r) => row.map((up, c) => (up ? `M${c * cell + pad} ${top(r)}h${band}v${cell}h${-band}z` : "")))
    .join("");
  return (
    <>
      <path d={warp} fill={ink} fillOpacity="0.62" />
      <path d={weft} fill={two} />
      <path d={over} fill={ink} />
    </>
  );
}

const Crossing = (paint: Paint) => <Swatch {...paint} cloth={plain(5, 5)} />;
const Walking = (paint: Paint) => <Swatch {...paint} cloth={stepped(8, 8, 1)} />;

/** One pick was woven twice: the two rows that are the same stand out from a line that climbs. */
const Stumble = (paint: Paint) => {
  const wrong = 4;
  const cloth = treadled(8, stumbled(8, wrong));
  const cell = SIDE / 8;
  const y = SIDE - (wrong + 1) * cell;
  return (
    <>
      <g opacity="0.45">
        <Swatch {...paint} cloth={cloth} />
      </g>
      <svg y={y} width={SIDE} height={2 * cell} viewBox={`0 ${y} ${SIDE} ${2 * cell}`}>
        <Swatch {...paint} cloth={cloth} />
      </svg>
    </>
  );
};

/** Threaded there and back, treadled there and back: the line closes into a lozenge. */
const Lozenge = (paint: Paint) => (
  <Swatch {...paint} cloth={treadled(7, pointThreading(7), pointThreading(10).slice(3))} />
);

// ---------------------------------------------------------------- recordings

/** A lesson that is a recording: one picture of it, with the sign that plays it. */
const Recording = ({ ink, one, two }: Paint) => (
  <>
    <rect y="13" width={SIDE} height="70" fill={one} />
    <path d="M4 20h92M4 76h92" stroke={ink} strokeWidth="6" strokeOpacity="0.85" strokeDasharray="6.4 6" />
    <polygon points={STAR_POINTS} transform="translate(22.8 22.8) scale(1.05)" fill={two} />
    <path d="M42 38.5v19l16 -9.5z" fill={ink} />
  </>
);

/** A lesson that only has words: the star, not cut yet. */
const Blank = ({ ink }: Paint) => (
  <polygon
    points={STAR_POINTS}
    transform="translate(12 12) scale(1.5)"
    fill="none"
    stroke={ink}
    strokeWidth="1.2"
    strokeDasharray="3 2.4"
  />
);

/** One drawing for every figure a lesson can name. */
export const LESSON_DRAWINGS: Record<string, (paint: Paint) => ReactNode> = {
  khatam: Khatam,
  family: Family,
  vertex: Vertex,
  symmetry: Symmetry,
  layers: Layers,
  cell: Cell,
  moisture: Moisture,
  tenon: Tenon,
  diagonals: Diagonals,
  closing: Closing,
  crossing: Crossing,
  walking: Walking,
  stumble: Stumble,
  point: Lozenge,
};

/**
 * What a lesson is about, in one small drawing on its craft's dark panel. It is cut from the same measures as the
 * figure the learner will move, and it keeps its left and its right in every language, as that figure does.
 */
export function LessonDrawing({
  lesson,
  env,
  onPanel = false,
  className,
}: {
  lesson: { figure: string | null; has_video: boolean };
  env: Environment;
  /** on the craft's own dark panel the ground fades out: a hard edge would cut the pattern of the panel */
  onPanel?: boolean;
  className?: string;
}) {
  const Drawing = LESSON_DRAWINGS[lesson.figure ?? ""] ?? (lesson.has_video ? Recording : Blank);
  return (
    <svg
      viewBox={`0 0 ${SIDE} ${SIDE}`}
      aria-hidden="true"
      className={cx("block", className)}
      style={{
        background: onPanel ? `radial-gradient(closest-side, ${env.deep} 78%, transparent)` : env.deep,
      }}
      strokeLinejoin="round"
    >
      <Drawing {...paintOf(env)} />
    </svg>
  );
}
