import { STAR_POINTS } from "@/components/Logo";
import { cx } from "@/lib/format";
import { closed, pointThreading, treadled } from "@/lib/figures";
import type { Environment, WorkshopCard } from "@/lib/types";
import { buildField, PITCH, type Role } from "@/lib/wall/pattern";

type Kind = WorkshopCard["kind"];
type Spot = readonly [number, number];
/** The four paints of a drawing on a craft's dark panel. */
export interface Paint {
  ink: string;
  one: string;
  two: string;
  deep: string;
}
export const paintOf = (env: Environment): Paint => ({
  ink: env.surface,
  one: env.accent,
  two: env.accent2,
  deep: env.deep,
});

const n = (value: number) => Math.round(value * 10) / 10;

/** A wall being laid: the first khatams are glazed, the next are only drawn on the plaster. */
function Tiles({ ink, one, two }: Paint) {
  const unit = 26;
  const at = ([x, y]: Spot): Spot => [170 - x * unit, 58 + y * unit];
  const faces: Record<Role, string> = { heart: two, almond: one, point: ink, saft: ink, free: ink };
  const field = buildField({
    cols: [-2, 1],
    rows: [0, 1],
    style: () => ({ heart: [0, 0, 0], point: [0, 0, 0], almond: [0, 0, 0], saft: [[0, 0, 0], [0, 0, 0]] }), // prettier-ignore
    laid: (x, y) => x < 2.1 * PITCH - y * 0.75 - PITCH * 1.3,
  });
  const byRole = new Map<Role, string>();
  for (const tile of field) byRole.set(tile.role, (byRole.get(tile.role) ?? "") + closed(tile.verts.map(at)));
  const drawn: Spot[] = [at([PITCH, 0]), at([PITCH, PITCH]), at([0, PITCH]), at([0, 0])];
  const r = unit * (1 + Math.SQRT2);
  const side = r * Math.SQRT2;
  return (
    <>
      <g fill="none" stroke={ink} strokeWidth="1" strokeOpacity="0.55">
        {drawn.map(([x, y]) => (
          <g key={`${x} ${y}`}>
            <circle cx={n(x)} cy={n(y)} r={n(r)} strokeDasharray="3 4" />
            <rect x={n(x - side / 2)} y={n(y - side / 2)} width={n(side)} height={n(side)} />
            <rect
              x={n(x - side / 2)}
              y={n(y - side / 2)}
              width={n(side)}
              height={n(side)}
              transform={`rotate(45 ${n(x)} ${n(y)})`}
            />
          </g>
        ))}
      </g>
      {[...byRole].map(([role, d]) => (
        <path key={role} d={d} fill={faces[role]} fillOpacity={role === "saft" ? 0.78 : 1} strokeWidth="1.6" />
      ))}
    </>
  );
}

const THREAD = 12;

/** A cloth on the loom: lozenges below, bare warp above, and the next pick on its way across. */
function Cloth({ ink, one, two }: Paint) {
  const columns = 25,
    rows = 13,
    top = 96;
  const cloth = treadled(columns, pointThreading(rows), pointThreading(columns));
  const y = (row: number) => top + (rows - 1 - row) * THREAD;
  const over = cloth
    .flatMap((row, r) => row.map((up, c) => (up ? `M${c * THREAD + 1.5} ${y(r) - 0.5}h9v${THREAD + 1}h-9z` : "")))
    .join("");
  const warp = Array.from({ length: columns }, (_, c) => `M${c * THREAD + 6} -10V${top + rows * THREAD + 14}`).join("");
  const weft = Array.from({ length: rows }, (_, r) => `M-6 ${y(r) + 6}h${columns * THREAD + 12}`).join("");
  return (
    <g transform="translate(10 0)">
      <path d={warp} stroke={ink} strokeWidth="5" strokeOpacity="0.62" fill="none" />
      <path d={weft} stroke={two} strokeWidth="9.6" fill="none" />
      <path d={over} fill={ink} />
      <path d={`M-20 ${top - 26}H${11 * THREAD}`} stroke={two} strokeWidth="5" fill="none" />
      <path
        d={`M${11 * THREAD - 6} ${top - 26}q34 -17 74 0q-40 17 -74 0z`}
        fill={one}
        stroke={ink}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d={`M${11 * THREAD + 18} ${top - 26}h26`} stroke={ink} strokeWidth="3" strokeLinecap="round" />
    </g>
  );
}

/** A solid seen from a corner of the bench: x runs to the right, y to the left, z up. */
const seen = (x: number, y: number, z: number): Spot => [156 + (x - y) * 0.866, 206 + (x + y) * 0.5 - z];

function Block({ from, to, faces, line }: { from: number[]; to: number[]; faces: string[]; line: string }) {
  const [x0, y0, z0] = from;
  const [x1, y1, z1] = to;
  const sides = [
    [seen(x0, y0, z1), seen(x1, y0, z1), seen(x1, y1, z1), seen(x0, y1, z1)],
    [seen(x0, y1, z1), seen(x1, y1, z1), seen(x1, y1, z0), seen(x0, y1, z0)],
    [seen(x1, y0, z1), seen(x1, y1, z1), seen(x1, y1, z0), seen(x1, y0, z0)],
  ];
  return sides.map((side, i) => (
    <path key={i} d={closed(side)} fill={faces[i]} stroke={line} strokeWidth="1.3" strokeLinejoin="round" />
  ));
}

/** The corner of a stool: one rail is home in its mortise, the other is still on its way. */
function Joint({ ink, one, two, deep }: Paint) {
  const wood = (base: string) => [
    `color-mix(in srgb, ${base} 72%, ${ink})`,
    base,
    `color-mix(in srgb, ${base} 78%, ${deep})`,
  ];
  const post = 38,
    gap = 58,
    tongue = 26;
  // where the tongue leaves the rail, and where it has to go
  const guides: [number, number][] = [
    [13, 60],
    [25, 60],
    [13, 100],
    [25, 100],
  ];
  return (
    <>
      <Block from={[0, 0, -70]} to={[post, post, 190]} faces={wood(two)} line={deep} />
      <path
        d={closed([seen(post, 13, 100), seen(post, 25, 100), seen(post, 25, 60), seen(post, 13, 60)])}
        fill={deep}
        stroke={ink}
        strokeWidth="1"
      />
      <Block from={[7, post, 52]} to={[31, post + 170, 108]} faces={wood(one)} line={deep} />
      <path
        d={guides
          .map(([y, z]) => [seen(post, y, z), seen(post + gap, y, z)])
          .map(([a, b]) => `M${n(a[0])} ${n(a[1])}L${n(b[0])} ${n(b[1])}`)
          .join("")}
        stroke={ink}
        strokeWidth="1.1"
        strokeDasharray="4 4"
        fill="none"
      />
      <Block from={[post + gap, 13, 60]} to={[post + gap + tongue, 25, 100]} faces={wood(ink)} line={deep} />
      <Block
        from={[post + gap + tongue, 7, 52]}
        to={[post + gap + tongue + 130, 31, 108]}
        faces={wood(one)}
        line={deep}
      />
    </>
  );
}

/** The gestures of a recording, cut apart: the third is still to be put back in its place. */
function Gestures({ ink, one, two, deep }: Paint) {
  const drawings = [
    <rect key="1" x="10" y="10" width="28" height="28" />,
    <g key="2">
      <rect x="10" y="10" width="28" height="28" />
      <rect x="10" y="10" width="28" height="28" transform="rotate(45 24 24)" />
    </g>,
    <polygon key="3" points={STAR_POINTS} />,
    <polygon key="4" points={STAR_POINTS} fill={two} />,
  ];
  return (
    <g transform="translate(6 40)">
      {drawings.map((drawing, i) => {
        const away = i === 2;
        const [x, y] = [(i % 2) * 156, Math.floor(i / 2) * 116];
        return (
          <g key={i}>
            {away && (
              <rect
                x={x}
                y={y}
                width="140"
                height="100"
                fill="none"
                stroke={ink}
                strokeWidth="1.4"
                strokeDasharray="5 5"
              />
            )}
            <g transform={`translate(${x + (away ? -22 : 0)} ${y + (away ? 26 : 0)}) rotate(${away ? -7 : 0})`}>
              <rect width="140" height="100" fill={one} stroke={deep} strokeWidth="1.4" />
              <path
                d="M8 7h124M8 93h124"
                stroke={ink}
                strokeWidth="6"
                strokeOpacity="0.75"
                strokeDasharray="7 7.6"
                fill="none"
              />
              <g transform="translate(41 21) scale(1.2)" fill="none" stroke={ink} strokeWidth="1.8">
                {drawing}
              </g>
            </g>
          </g>
        );
      })}
    </g>
  );
}

const DRAWINGS: Record<Kind, (paint: Paint) => React.ReactNode> = {
  zellige: Tiles,
  loom: Cloth,
  woodworking: Joint,
  process: Gestures,
};

/** What lies on the bench of a studio, in the colours of its craft: a part is done, a part is still to do. */
export function BenchDrawing({ kind, env, className }: { kind: Kind; env: Environment; className?: string }) {
  const Drawing = DRAWINGS[kind];
  return (
    <svg
      viewBox="0 0 320 300"
      aria-hidden="true"
      className={cx("block overflow-visible", className)}
      stroke={env.deep}
      strokeLinejoin="round"
    >
      <Drawing {...paintOf(env)} />
    </svg>
  );
}
