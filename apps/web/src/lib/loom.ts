/** What a loom does with a treadle: nothing here judges a cloth. */

export interface Pick {
  t: number;
  y: string;
}

/** One row per pick, one cell per warp thread: 1 where the warp is lifted over the weft. */
export const drawdown = (threading: readonly number[], tieup: readonly number[], picks: readonly Pick[]): number[][] =>
  picks.map((p) => threading.map((shaft) => ((tieup[p.t] ?? 0) >> shaft) & 1));

/** The shafts a treadle lifts, counted from 1 as weavers do. */
export const lifted = (mask: number, shafts: number): number[] =>
  Array.from({ length: shafts }, (_, s) => s)
    .filter((s) => (mask >> s) & 1)
    .map((s) => s + 1);

/** What the loom itself is made of: the warp thread, and the bed the cloth is woven on. */
export const WARP = "#75685a";
export const BED = "#c9bca4";

/** How much of a crossing the thread on top fills. The bed shows through the rest. */
export const THREAD = 0.76;

/** One colour of a cloth: every stretch where a thread of that colour lies on top, as one path to stroke. */
export interface ThreadPath {
  d: string;
  stroke: string;
}

/** ".5" for 0.5: a cloth is written with many halves. */
const short = (value: number) => String(value).replace(/^(-?)0\./, "$1.");

/**
 * A cloth as lines, one unit a crossing, the first row at the bottom. A cloth of a thousand crossings is a handful of
 * paths this way, on a bench drawn again at every pick as on a page of forty cloths.
 * A row holds 1 where the warp is on top, as numbers or as one word: [0, 1, 1] or "011".
 */
export function clothLines(
  rows: readonly ArrayLike<number | string>[],
  weft: readonly string[],
  warp: (thread: number) => string,
): ThreadPath[] {
  const drawn = new Map<string, { d: string; x: number; y: number }>();
  /** A stretch of thread: `run` steps from (x, y), lying or standing. */
  const stretch = (stroke: string, x: number, y: number, run: number, lying: boolean) => {
    const at = drawn.get(stroke) ?? { d: "", x: 0, y: 0 };
    at.d += `m${short(x - at.x)} ${short(y - at.y)}${lying ? "h" : "v"}${run}`;
    at.x = lying ? x + run : x;
    at.y = lying ? y : y + run;
    drawn.set(stroke, at);
  };
  const height = rows.length;
  const threads = rows[0]?.length ?? 0;
  const up = (r: number, c: number) => Number(rows[r][c]) === 1;
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < threads;) {
      const from = c;
      while (c < threads && !up(r, c)) c++;
      if (c > from) stretch(weft[r], from, height - r - 0.5, c - from, true);
      else c++;
    }
  }
  for (let c = 0; c < threads; c++) {
    for (let r = 0; r < height;) {
      const from = r;
      while (r < height && up(r, c)) r++;
      if (r > from) stretch(warp(c), c + 0.5, height - r, r - from, false);
      else r++;
    }
  }
  return [...drawn].map(([stroke, { d }]) => ({ d, stroke }));
}

/** The warp alone, `height` long: the threads that wait for their weft, and the fringe a cloth leaves the loom with. */
export function warpLines(threads: number, height: number, warp: (thread: number) => string): ThreadPath[] {
  const drawn = new Map<string, string>();
  for (let c = 0; c < threads; c++)
    drawn.set(warp(c), `${drawn.get(warp(c)) ?? ""}M${short(c + 0.5)} 0v${short(height)}`);
  return [...drawn].map(([stroke, d]) => ({ d, stroke }));
}

/**
 * The rows woven so far, woven again from the first one until the cloth holds `length` of them. `back` goes the other
 * way instead, once: from the row before the last down to the first, which is how a slope closes into a lozenge.
 */
export function again<T>(woven: readonly T[], length: number, back = false): T[] {
  const round = back ? woven.slice(0, -1).reverse() : woven;
  const more = Math.max(0, length - woven.length);
  const rows = back
    ? round.slice(0, more)
    : Array.from({ length: round.length && more }, (_, i) => round[i % round.length]);
  return [...woven, ...rows];
}

/** The cloth as a picture to keep, `cell` pixels a crossing. */
export function drawCloth(
  ctx: CanvasRenderingContext2D,
  rows: readonly (readonly number[])[],
  weft: readonly string[],
  warp: (thread: number) => string,
  cell = 18,
) {
  ctx.scale(cell, cell);
  ctx.fillStyle = BED;
  ctx.fillRect(0, 0, rows[0]?.length ?? 0, rows.length);
  ctx.lineWidth = THREAD;
  for (const { d, stroke } of clothLines(rows, weft, warp)) {
    ctx.strokeStyle = stroke;
    ctx.stroke(new Path2D(d));
  }
}
