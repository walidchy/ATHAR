/**
 * The measures behind the figures of the lessons. Everything a figure shows as a number is
 * worked out here, so it can be checked without drawing anything.
 */

export type Point = [number, number];

const RAD = Math.PI / 180;
const polar = (radius: number, degrees: number): Point => [
  radius * Math.cos(degrees * RAD),
  radius * Math.sin(degrees * RAD),
];
/** To so many digits, and never to "minus nothing". */
export const round = (value: number, digits = 1) => Math.round(value * 10 ** digits) / 10 ** digits + 0;
const mod = (n: number, m: number) => ((n % m) + m) % m;

/** A closed shape, as the `d` of a path. */
export const closed = (points: readonly (readonly [number, number])[]): string =>
  `M${points.map(([x, y]) => `${round(x, 2)} ${round(y, 2)}`).join("L")}z`;

/** A point on a dial: the angle is counted clockwise from the top, and y goes down as it does on a screen. */
export const onDial = (radius: number, degrees: number): Point => [
  round(radius * Math.sin(degrees * RAD), 2),
  round(-radius * Math.cos(degrees * RAD), 2),
];

/** A slice of that dial between two angles, as the `d` of a path. */
export function slice(radius: number, from: number, to: number): string {
  const [x0, y0] = onDial(radius, from),
    [x1, y1] = onDial(radius, to);
  return `M0,0 L${x0},${y0} A${radius},${radius} 0 ${to - from > 180 ? 1 : 0} 1 ${x1},${y1} Z`;
}

// ------------------------------------------------------------------ zellige

/**
 * Two equal squares on one centre, the second turned by `turn` degrees (0 < turn < 90).
 * `side` is the side of each square. The outline has sixteen corners: eight tips, eight notches.
 */
export function twoSquares(turn: number, side = 100) {
  const a = side / 2;
  const outline: Point[] = [];
  for (let k = 0; k < 4; k++) {
    const base = 45 + 90 * k;
    outline.push(polar(a * Math.SQRT2, base));
    outline.push(polar(a / Math.cos((45 - turn / 2) * RAD), base + turn / 2));
    outline.push(polar(a * Math.SQRT2, base + turn));
    outline.push(polar(a / Math.cos((turn / 2) * RAD), base + 45 + turn / 2));
  }
  // at the two ends of the turn one edge shrinks to nothing: never to "minus nothing"
  const edges: [number, number] = [
    Math.max(0, a * (1 - 1 / Math.tan((45 + turn / 2) * RAD))),
    Math.max(0, a * (1 - Math.tan((turn / 2) * RAD))),
  ];
  return {
    outline,
    /** The two edge lengths of the outline: eight of each. */
    edges,
    /** The angle between one tip and the next, going round: it alternates. */
    spacing: [turn, 90 - turn] as [number, number],
    /** The outline folds back in by these two angles, alternately. */
    notches: [270 - turn, 180 + turn] as [number, number],
    regular: Math.abs(turn - 45) < 1e-9,
  };
}

/** Walks round a shape whose edges all have one length, turning by what each inside angle leaves. */
export function walk(angles: readonly number[], edge = 1): Point[] {
  const points: Point[] = [];
  let x = 0,
    y = 0,
    heading = 0;
  for (const angle of angles) {
    points.push([x, y]);
    x += edge * Math.cos(heading * RAD);
    y += edge * Math.sin(heading * RAD);
    heading += 180 - angle;
  }
  return points;
}

/** The pieces of an eight-fold wall, by their inside angles. They share one edge. */
export const PIECES = {
  khatam: Array.from({ length: 16 }, (_, i) => (i % 2 ? 225 : 90)),
  louza: [45, 135, 45, 135],
  saft: [90, 135, 135, 90, 135, 135],
  square: [90, 90, 90, 90],
  octagon: [135, 135, 135, 135, 135, 135, 135, 135],
} as const;
export type PieceId = keyof typeof PIECES;

/** A piece drawn with one edge length, centred on its own middle. */
export function piece(id: PieceId, edge: number): Point[] {
  const points = walk(PIECES[id], edge);
  const middle = (axis: 0 | 1) => {
    const values = points.map((point) => point[axis]);
    return (Math.min(...values) + Math.max(...values)) / 2;
  };
  const [x0, y0] = [middle(0), middle(1)];
  return points.map(([x, y]) => [x - x0, y - y0]);
}

/** One blade of the wheel that has no mirror image: eight of them turn round the star. */
export const BLADE: readonly Point[] = [
  [40, 0],
  [66, 5],
  [90, 26],
  [60, 17],
];

/** How far the walk ends from where it began: zero for a shape that closes. */
export function gap(angles: readonly number[]): number {
  let x = 0,
    y = 0,
    heading = 0;
  for (const angle of angles) {
    x += Math.cos(heading * RAD);
    y += Math.sin(heading * RAD);
    heading += 180 - angle;
  }
  return Math.hypot(x, y);
}

/** The angles of a piece, counted: [[45, 2], [135, 2]]. */
export function angleCounts(angles: readonly number[]): [number, number][] {
  const counts = new Map<number, number>();
  for (const angle of angles) counts.set(angle, (counts.get(angle) ?? 0) + 1);
  return [...counts].sort((p, q) => p[0] - q[0]);
}

/** Corners meeting at one point: what they add up to, and what is left of the full turn. */
export function aroundPoint(corners: readonly number[]) {
  const sum = corners.reduce((total, corner) => total + corner, 0);
  return {
    sum,
    left: 360 - sum,
    state: sum === 360 ? ("closed" as const) : sum < 360 ? ("open" as const) : ("over" as const),
  };
}

/** A wall of `columns` × `rows` cells, each with a star at its heart and a quarter star at every corner. */
export function wallStars(columns: number, rows: number) {
  return { cells: columns * rows, hearts: columns * rows, joined: (columns - 1) * (rows - 1) };
}

// --------------------------------------------------------------------- wood

/** Percent of width gained or lost per point of moisture, for white oak (the figures of the lesson). */
export const OAK = { flat: 0.35, quarter: 0.19 } as const;

/** How much a board of `width` mm changes when its moisture moves by `points`. */
export const movement = (width: number, ratePercent: number, points: number) => (width * ratePercent * points) / 100;

/** A tenon marked on a rail: the tongue and the two walls of the mortise that receives it. */
export function tenon(thickness: number, near: number, far: number) {
  const first = Math.min(near, far),
    second = Math.max(near, far);
  const tongue = second - first;
  const walls: [number, number] = [first, thickness - second];
  const third = thickness / 3;
  const close = (value: number, target: number) => Math.abs(value - target) <= 0.25;
  const state =
    close(tongue, third) && close(walls[0], third)
      ? ("thirds" as const)
      : tongue < third * 0.75
        ? ("thin" as const)
        : Math.min(...walls) < third * 0.75
          ? ("weakWall" as const)
          : Math.abs(walls[0] - walls[1]) > 0.5
            ? ("offCentre" as const)
            : ("near" as const);
  return { tongue, walls, third, state };
}

/** A frame whose top edge was pushed sideways by `push` mm: its sides keep their length, it leans. */
export function leaning(width: number, height: number, push: number) {
  const rise = Math.sqrt(Math.max(0, height * height - push * push));
  const corners: Point[] = [
    [0, 0],
    [width, 0],
    [width + push, rise],
    [push, rise],
  ];
  const diagonals: [number, number] = [Math.hypot(width + push, rise), Math.hypot(width - push, rise)];
  return { corners, diagonals, difference: Math.abs(diagonals[0] - diagonals[1]), square: Math.abs(push) < 1e-9 };
}

/** A stool frame from above: its four legs and four rails. */
export type FramePart = "leg-fl" | "leg-fr" | "leg-br" | "leg-bl" | "rail-f" | "rail-r" | "rail-b" | "rail-l";

/** Two ways of putting it together. Each step is what goes in with one movement of the hands. */
export const FRAME_ORDERS: Record<"round" | "ladders", FramePart[][]> = {
  round: [["leg-fl"], ["rail-f"], ["leg-fr"], ["rail-r"], ["leg-br"], ["rail-b"], ["leg-bl"], ["rail-l"]],
  ladders: [["leg-fl"], ["rail-f"], ["leg-fr"], ["leg-bl"], ["rail-b"], ["leg-br"], ["rail-l", "rail-r"]],
};
const RAIL_ENDS: Partial<Record<FramePart, [FramePart, FramePart]>> = {
  "rail-f": ["leg-fl", "leg-fr"],
  "rail-r": ["leg-fr", "leg-br"],
  "rail-b": ["leg-br", "leg-bl"],
  "rail-l": ["leg-bl", "leg-fl"],
};
/** Front and back rails run one way, side rails the other. */
const runs = (part: FramePart) =>
  part === "rail-f" || part === "rail-b" ? "across" : part === "rail-l" || part === "rail-r" ? "along" : null;

/** Whether two legs are already held together by the rails in place. */
function tied(placed: readonly FramePart[], from: FramePart, to: FramePart): boolean {
  const reached = new Set<FramePart>([from]);
  for (let grew = true; grew;) {
    grew = false;
    for (const rail of placed) {
      const pair = RAIL_ENDS[rail];
      if (!pair || !placed.includes(pair[0]) || !placed.includes(pair[1])) continue;
      if (reached.has(pair[0]) !== reached.has(pair[1])) {
        reached.add(pair[0]);
        reached.add(pair[1]);
        grew = true;
      }
    }
  }
  return reached.has(to);
}

/**
 * Whether a step can be made. A rail enters between two legs only while those legs can still move
 * apart: once other rails tie them together, its two tenons have no way in. And one movement
 * closes only joints that point the same way.
 */
export function canEnter(placed: readonly FramePart[], step: readonly FramePart[]): boolean {
  const ways = new Set(step.map(runs).filter(Boolean));
  if (ways.size > 1) return false;
  return step.every((part) => {
    const ends = RAIL_ENDS[part];
    return !ends || !placed.includes(ends[0]) || !placed.includes(ends[1]) || !tied(placed, ends[0], ends[1]);
  });
}

/** The first step of an order that cannot be made, or null when the order works. */
export function stuckAt(order: readonly (readonly FramePart[])[]): number | null {
  const placed: FramePart[] = [];
  for (let i = 0; i < order.length; i++) {
    if (!canEnter(placed, order[i])) return i;
    placed.push(...order[i]);
  }
  return null;
}

// --------------------------------------------------------------------- loom

/** A cloth as rows of crossings, bottom row first: true where the warp passes over the weft. */
export type Cloth = boolean[][];

export const plain = (columns: number, rows: number): Cloth =>
  Array.from({ length: rows }, (_, r) => Array.from({ length: columns }, (_, c) => (r + c) % 2 === 0));

/** Twill over two, under two: each pick lifts the pair `step` threads further than the one before. */
export const stepped = (columns: number, rows: number, step: number): Cloth =>
  Array.from({ length: rows }, (_, r) => Array.from({ length: columns }, (_, c) => mod(c - step * r, 4) < 2));

/** Rows woven from a list of treadles on a straight threading, with a two-up two-down tie-up. */
export const treadled = (columns: number, treadles: readonly number[], threading?: readonly number[]): Cloth =>
  treadles.map((t) => Array.from({ length: columns }, (_, c) => mod((threading ? threading[c] : c) - t, 4) < 2));

const longestRun = (line: readonly boolean[], value: boolean) => {
  let best = 0,
    run = 0;
  for (const cell of line) {
    run = cell === value ? run + 1 : 0;
    if (run > best) best = run;
  }
  return best;
};

/** The longest stretch a thread travels without being held: the weft across a row, the warp up a column. */
export function floats(cloth: Cloth) {
  const columns = cloth[0]?.length ?? 0;
  const weft = Math.max(0, ...cloth.map((row) => longestRun(row, false)));
  const warp = Math.max(
    0,
    ...Array.from({ length: columns }, (_, c) =>
      longestRun(
        cloth.map((row) => row[c]),
        true,
      ),
    ),
  );
  return { weft, warp };
}

/** Plain weave: every crossing is the opposite of its neighbours. */
export const isPlain = (cloth: Cloth) =>
  cloth.every((row, r) =>
    row.every((cell, c) => (c === 0 || cell !== row[c - 1]) && (r === 0 || cell !== cloth[r - 1][c])),
  );

/** A straight run of treadles in which one pick was woven twice: the row where the count was lost. */
export function stumbled(rows: number, wrong: number): number[] {
  const treadles: number[] = [];
  for (let r = 0; r < rows; r++) treadles.push(mod(r < wrong ? r : r - 1, 4));
  return treadles;
}

/** Shafts threaded there and back: 0 1 2 3 2 1 0 1 2 … */
export const pointThreading = (columns: number): number[] =>
  Array.from({ length: columns }, (_, c) => 3 - Math.abs(mod(c, 6) - 3));

/**
 * Treadles that climb, turn back at `first`, and (with `second`) turn again as many picks later.
 * With `twice`, the pick at the turn is woven two times: the tip goes flat.
 */
export function pointTreadling(rows: number, first: number, second: boolean, twice = false): number[] {
  const steps: number[] = [];
  let value = 0,
    direction = 1;
  const turns = second ? [first, first * 2] : [first];
  for (let i = 0; steps.length < rows; i++) {
    steps.push(value);
    if (turns.includes(i)) {
      if (twice && steps.length < rows) steps.push(value);
      direction = -direction;
    }
    value += direction;
  }
  return steps.map((step) => mod(step, 4));
}
