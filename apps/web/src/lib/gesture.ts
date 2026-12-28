/**
 * TypeScript port of what apps/api/app/services/simulations/gesture.py reads in a gesture.
 *
 * The server gives the verdict. This port counts the strokes while the hand is still moving, and draws them. Both run
 * against content/simulations/golden/gesture.json.
 */

/** A moment in milliseconds, two coordinates in heights of the picture, and how long the palm looks in it. */
export type Point = [t: number, x: number, y: number, palm: number];

export type Way = "down" | "across" | "own" | "round";

/** What an exercise asks of the hand. */
export interface Asked {
  way: Way;
  counts: "blow" | "pass" | "turn";
  count: number;
  /** the shortest stroke, in palms */
  least?: number;
  /** the time between two blows, in milliseconds */
  tempo?: number;
}

export interface Stroke {
  /** when it landed, when it passed half way, or when the circle was closed */
  at: number;
  from: number;
  to: number;
  sweep: number;
  way: 1 | -1;
  length: number;
  bend: number;
  lean: number;
  /** where it ended; for a circle, its middle */
  x: number;
  y: number;
  /** the unbroken stretch of the trace it belongs to */
  run: number;
}

export interface Measure {
  length?: number;
  lengths?: number;
  lengthEnds?: [number, number];
  place?: number;
  bend?: number;
  lean?: number;
  beat?: number;
  beats?: number;
  beatEnds?: [number, number];
  there?: number;
  back?: number;
  ways?: number;
}

export interface GestureReport {
  strokes: Stroke[];
  /** the part of the time the hand was followed */
  seen: number;
  ms: number;
  palm: number;
  measure: Measure;
}

/* The same numbers as in gesture.py, where each one is explained. */
const STEP = 20;
const REACH = 2;
const BLIND = 300;
const LEAST = 0.25;
const PART = 0.3;
const CUT_SHORT = 0.7;
const LANDS = 0.9;
const ENOUGH = 4;
const SET_OUT = 0.35;

export const median = (values: readonly number[]): number => {
  const line = [...values].sort((a, b) => a - b);
  const half = Math.floor(line.length / 2);
  return line.length % 2 ? line[half] : (line[half - 1] + line[half]) / 2;
};

const at = (line: readonly number[], part: number) =>
  [...line].sort((a, b) => a - b)[Math.floor(part * (line.length - 1))];

const mean = (values: readonly number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

const scatter = (values: readonly number[]) => {
  const middle = median(values);
  return middle > 0 ? mean(values.map((v) => Math.abs(v - middle))) / middle : 0;
};

const ends = (values: readonly number[]): [number, number] => {
  const third = Math.max(2, Math.floor(values.length / 3));
  return [median(values.slice(0, third)), median(values.slice(-third))];
};

/** An unbroken stretch of the trace at even moments, smoothed, in palms. */
export interface Line {
  start: number;
  xs: number[];
  ys: number[];
}

function even(run: readonly Point[], palm: number): Line {
  const start = run[0][0];
  const count = Math.floor((run[run.length - 1][0] - start) / STEP) + 1;
  const rough: [number[], number[]] = [[], []];
  let i = 0;
  for (let k = 0; k < count; k++) {
    const t = start + k * STEP;
    while (i < run.length - 2 && run[i + 1][0] < t) i++;
    const a = run[i];
    const b = run[i + 1];
    const part = (t - a[0]) / (b[0] - a[0]);
    rough[0].push((a[1] + (b[1] - a[1]) * part) / palm);
    rough[1].push((a[2] + (b[2] - a[2]) * part) / palm);
  }
  const [xs, ys] = rough.map((line) => line.map((_, k) => mean(line.slice(Math.max(0, k - REACH), k + REACH + 1))));
  return { start, xs, ys };
}

function axis(way: Way, xs: readonly number[], ys: readonly number[]): [number, number] {
  if (way === "down") return [0, 1];
  if (way === "across") return [1, 0];
  const mx = mean(xs);
  const my = mean(ys);
  const across = mean(xs.map((x) => (x - mx) ** 2));
  const down = mean(ys.map((y) => (y - my) ** 2));
  const both = mean(xs.map((x, k) => (x - mx) * (ys[k] - my)));
  const angle = 0.5 * Math.atan2(2 * both, across - down);
  return [Math.cos(angle), Math.sin(angle)];
}

function turnsBack(line: readonly number[], least: number): number[] {
  const found: number[] = [];
  let high = 0;
  let low = 0;
  let way = 0;
  line.forEach((v, i) => {
    if (way >= 0 && v > line[high]) high = i;
    if (way <= 0 && v < line[low]) low = i;
    if (way >= 0 && line[high] - v >= least) {
      found.push(high);
      way = -1;
      low = i;
    } else if (way <= 0 && v - line[low] >= least) {
      found.push(low);
      way = 1;
      high = i;
    }
  });
  if (way) found.push(way > 0 ? high : low);
  return found;
}

function stroke({ start, xs, ys }: Line, main: readonly number[], a: number, b: number, blow: boolean): Stroke {
  const whole = main[b] - main[a];
  const past = (k: number, part: number) => (main[k] - main[a]) / whole >= part;
  const first = (part: number) => {
    let k = a + 1;
    while (k < b && !past(k, part)) k++;
    return k;
  };
  const mark = blow ? LANDS : 0.5;
  const late = first(mark);
  const when = start + STEP * (late - 1 + (main[a] + whole * mark - main[late - 1]) / (main[late] - main[late - 1]));
  const half = first(0.5);
  let leaves = half;
  let arrives = half;
  while (leaves > a && past(leaves, 0.1)) leaves--;
  while (arrives < b && !past(arrives, 0.9)) arrives++;
  const dx = xs[b] - xs[a];
  const dy = ys[b] - ys[a];
  const chord = Math.sqrt(dx * dx + dy * dy);
  let off = 0;
  for (let k = leaves; k <= arrives; k++) off = Math.max(off, Math.abs((xs[k] - xs[a]) * dy - (ys[k] - ys[a]) * dx));
  const lean = Math.abs((Math.atan2(dy, dx) * 180) / Math.PI);
  return {
    at: when,
    from: start + STEP * a,
    to: start + STEP * b,
    sweep: (arrives - leaves) * STEP,
    way: whole > 0 ? 1 : -1,
    length: chord,
    bend: off / chord / chord,
    lean: Math.min(lean, 180 - lean),
    x: xs[b],
    y: ys[b],
    run: 0,
  };
}

function rounds({ start, xs, ys }: Line): Stroke[] {
  const cx = (at(xs, 0.05) + at(xs, 0.95)) / 2;
  const cy = (at(ys, 0.05) + at(ys, 0.95)) / 2;
  const away = xs.map((x, k) => Math.sqrt((x - cx) ** 2 + (ys[k] - cy) ** 2));
  const usual = median(away);
  if (usual < LEAST) return [];
  const gone = [0];
  let angle = Math.atan2(ys[0] - cy, xs[0] - cx);
  for (let k = 1; k < xs.length; k++) {
    if (away[k] < usual / 3) {
      gone.push(gone[k - 1]);
      continue;
    }
    const now = Math.atan2(ys[k] - cy, xs[k] - cx);
    let step = now - angle;
    if (step > Math.PI) step -= 2 * Math.PI;
    else if (step <= -Math.PI) step += 2 * Math.PI;
    gone.push(gone[k - 1] + step);
    angle = now;
  }
  const way = gone[gone.length - 1] > 0 ? 1 : -1;
  const marks: number[] = [];
  gone.forEach((turned, k) => {
    if (turned * way >= SET_OUT + 2 * Math.PI * marks.length) marks.push(k);
  });
  return marks.slice(1).map((b, i) => {
    const a = marks[i];
    const px = xs.slice(a, b);
    const py = ys.slice(a, b);
    const mx = mean(px);
    const my = mean(py);
    const radii = px.map((x, k) => Math.sqrt((x - mx) ** 2 + (py[k] - my) ** 2));
    const radius = mean(radii);
    return {
      at: start + STEP * b,
      from: start + STEP * a,
      to: start + STEP * b,
      sweep: STEP * (b - a),
      way,
      length: radius,
      bend: mean(radii.map((r) => Math.abs(r - radius))) / radius,
      lean: 0,
      x: mx,
      y: my,
      run: 0,
    };
  });
}

/** The unbroken stretches of a trace: where the hand was lost for a moment, another one begins. */
function stretches(trace: readonly Point[]): Point[][] {
  const runs: Point[][] = [[trace[0]]];
  for (const point of trace.slice(1)) {
    const run = runs[runs.length - 1];
    if (point[0] - run[run.length - 1][0] > BLIND) runs.push([point]);
    else run.push(point);
  }
  return runs;
}

const lasts = (run: readonly Point[]) => run[run.length - 1][0] - run[0][0];

/** The trace as the engine looks at it: even, smoothed, measured in palms. */
export function lines(trace: readonly Point[]): Line[] {
  if (trace.length < 3) return [];
  const palm = median(trace.map((p) => p[3]));
  return stretches(trace)
    .filter((run) => lasts(run) >= 10 * STEP)
    .map((run) => even(run, palm));
}

function strokesOf(grids: readonly Line[], way: Way, blow: boolean): Stroke[] {
  if (way === "round") return grids.flatMap((grid, run) => rounds(grid).map((s) => ({ ...s, run })));
  const [ux, uy] = axis(
    way,
    grids.flatMap((g) => g.xs),
    grids.flatMap((g) => g.ys),
  );
  const mains = grids.map((g) => g.xs.map((x, k) => x * ux + g.ys[k] * uy));
  const every = mains.flat();
  const least = Math.max(LEAST, PART * (at(every, 0.9) - at(every, 0.1)));
  return grids.flatMap((grid, run) => {
    const turns = turnsBack(mains[run], least);
    const found = turns.slice(1).map((b, i) => stroke(grid, mains[run], turns[i], b, blow));
    if (found.length >= 3) {
      const usual = median(found.slice(1, -1).map((s) => s.length));
      if (found[found.length - 1].length < CUT_SHORT * usual) found.pop();
      if (found[0].length < CUT_SHORT * usual) found.shift();
    }
    return found.filter((s) => !blow || s.way > 0).map((s) => ({ ...s, run }));
  });
}

function measure(strokes: readonly Stroke[]): Measure {
  if (strokes.length < ENOUGH) return {};
  const gaps = strokes.slice(1).flatMap((s, i) => (s.run === strokes[i].run ? [s.at - strokes[i].at] : []));
  const lengths = strokes.map((s) => s.length);
  const off = [1, -1].flatMap((way) => {
    const same = strokes.filter((s) => s.way === way);
    const cx = mean(same.map((s) => s.x));
    const cy = mean(same.map((s) => s.y));
    return same.map((s) => Math.sqrt((s.x - cx) ** 2 + (s.y - cy) ** 2));
  });
  const out: Measure = {
    length: median(lengths),
    lengths: scatter(lengths),
    lengthEnds: ends(lengths),
    place: mean(off),
    bend: median(strokes.map((s) => s.bend)),
    lean: median(strokes.map((s) => s.lean)),
  };
  if (gaps.length >= ENOUGH - 1) Object.assign(out, { beat: median(gaps), beats: scatter(gaps), beatEnds: ends(gaps) });
  const there = strokes.filter((s) => s.way > 0).map((s) => s.sweep);
  const back = strokes.filter((s) => s.way < 0).map((s) => s.sweep);
  if (there.length && back.length) {
    const a = median(there);
    const b = median(back);
    Object.assign(out, { there: a, back: b, ways: a + b > 0 ? Math.abs(a - b) / ((a + b) / 2) : 0 });
  }
  return out;
}

/** Three decimals, as the API sends its numbers. */
const short = <T>(value: T): T => {
  if (typeof value === "number") return (Math.floor(value * 1000 + 0.5) / 1000) as T;
  if (Array.isArray(value)) return value.map(short) as T;
  if (value && typeof value === "object")
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, short(v)])) as T;
  return value;
};

/** What the engine sees in a gesture: its strokes, and how they compare with each other. */
export function report(trace: readonly Point[], asked: Pick<Asked, "way" | "counts">): GestureReport {
  const grids = lines(trace);
  if (!grids.length) return { strokes: [], seen: 0, ms: 0, palm: 0, measure: {} };
  const strokes = strokesOf(grids, asked.way, asked.counts === "blow");
  const ms = lasts(trace);
  return short({
    strokes,
    seen: stretches(trace).reduce((sum, run) => sum + lasts(run), 0) / ms,
    ms,
    palm: median(trace.map((p) => p[3])),
    measure: measure(strokes),
  });
}
