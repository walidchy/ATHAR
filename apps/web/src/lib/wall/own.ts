/**
 * A learner's own wall: the same khatam field as the wall of the landing page, drawn flat.
 *
 * Every star is the place of one lesson or one exercise. A place is pencil until the learner
 * proves it; then its star is laid, and with it the arms of the crosses that touch it.
 */
import { buildField, PITCH, type Rgb } from "@/lib/wall/pattern";
import { SHAPES, type Vec } from "@/lib/zellige/engine";

const NONE: Rgb = [0, 0, 0];

export interface OwnStar {
  /** Which piece sits here, counted in reading order; null for a place nobody has filled with a lesson yet. */
  seat: number | null;
  col: number;
  row: number;
  /** Centre, in edge units. */
  x: number;
  y: number;
  /** The outline of the whole star: what a pointer or a finger touches. */
  ring: string;
  /** The small khatam at the heart of the star. */
  heart: string;
  /** The eight louzas around it, as one path. */
  almonds: string;
  /** The eight half squares of the points, as one path. */
  points: string;
}

export interface OwnArm {
  d: string;
  /** The places of the two stars this arm lies between; a star outside the panel is null. */
  between: [number | null, number | null];
  /** Arms come in two clays, alternating round each cross. */
  tone: 0 | 1;
}

export interface OwnWall {
  cols: number;
  rows: number;
  /** x, y, width, height of the panel in edge units. */
  box: [number, number, number, number];
  stars: OwnStar[];
  arms: OwnArm[];
}

const n = (value: number) => String(Math.round(value * 1000) / 1000);
const path = (verts: readonly Vec[]) => `M${verts.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z`;

/** How many stars across: a wall grows downwards, and only widens when it would get too tall. */
export function columnsFor(count: number): number {
  if (count <= 40) return 8;
  return count <= 80 ? 10 : 12;
}

/**
 * The panel for `count` pieces. In a right-to-left page the first piece sits at the top right,
 * so the wall is read the way the page is.
 */
export function ownWall(
  count: number,
  { cols = columnsFor(count), rtl = false }: { cols?: number; rtl?: boolean } = {},
): OwnWall {
  const rows = Math.max(1, Math.ceil(count / cols));
  const seatOf = (i: number, j: number): number | null => {
    if (i < 0 || j < 0 || i >= cols || j >= rows) return null;
    const k = j * cols + (rtl ? cols - 1 - i : i);
    return k < count ? k : null;
  };
  // one ring more on the top and the start side: their crosses close the edge of the panel
  const tiles = buildField({
    cols: [-1, cols - 1],
    rows: [-1, rows - 1],
    style: () => ({ heart: NONE, point: NONE, almond: NONE, saft: [NONE, NONE] }),
  });

  const cells = new Map<string, { heart: string; almonds: string[]; points: string[] }>();
  const arms: OwnArm[] = [];
  let armOfCell = 0;
  let lastCell = "";
  for (const tile of tiles) {
    const [i, j] = tile.cell;
    const key = `${i},${j}`;
    const d = path(tile.verts);
    if (tile.role === "saft") {
      if (key !== lastCell) {
        lastCell = key;
        armOfCell = 0;
      }
      const cx = tile.verts.reduce((s, v) => s + v[0], 0) / tile.verts.length / PITCH;
      const cy = tile.verts.reduce((s, v) => s + v[1], 0) / tile.verts.length / PITCH;
      const near = [
        [Math.floor(cx), Math.floor(cy)],
        [Math.ceil(cx), Math.floor(cy)],
        [Math.floor(cx), Math.ceil(cy)],
        [Math.ceil(cx), Math.ceil(cy)],
      ]
        .map(([a, b]) => ({ a, b, far: Math.hypot(a - cx, b - cy) }))
        .sort((p, q) => p.far - q.far);
      arms.push({
        d,
        between: [seatOf(near[0].a, near[0].b), seatOf(near[1].a, near[1].b)],
        tone: (armOfCell++ % 2) as 0 | 1,
      });
      continue;
    }
    if (i < 0 || j < 0) continue; // these stars stand outside the panel: only their crosses reach it
    const cell = cells.get(key) ?? { heart: "", almonds: [], points: [] };
    if (tile.role === "heart") cell.heart = d;
    else if (tile.role === "almond") cell.almonds.push(d);
    else cell.points.push(d);
    cells.set(key, cell);
  }

  const stars: OwnStar[] = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const cell = cells.get(`${i},${j}`)!;
      const x = i * PITCH;
      const y = j * PITCH;
      const ring = path(SHAPES.khatam.vertices.map(([vx, vy]) => [x + vx, y + vy] as Vec));
      stars.push({
        seat: seatOf(i, j),
        col: i,
        row: j,
        x,
        y,
        ring,
        heart: cell.heart,
        almonds: cell.almonds.join(""),
        points: cell.points.join(""),
      });
    }
  }
  return { cols, rows, box: [-PITCH / 2, -PITCH / 2, cols * PITCH, rows * PITCH], stars, arms };
}

/** The place an arrow key leads to from `seat`, or the same place at an edge. `forward` is the reading direction. */
export function stepSeat(
  seat: number,
  key: "forward" | "back" | "up" | "down" | "first" | "last",
  count: number,
  cols: number,
): number {
  if (count <= 0) return 0;
  const last = count - 1;
  const next =
    key === "forward"
      ? seat + 1
      : key === "back"
        ? seat - 1
        : key === "up"
          ? seat - cols
          : key === "down"
            ? seat + cols
            : key === "first"
              ? 0
              : last;
  return next < 0 || next > last ? seat : next;
}
