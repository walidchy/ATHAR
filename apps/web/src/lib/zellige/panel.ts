/**
 * What a bench needs around the engine: the supply of pieces, a free place for a
 * new one, the cutting list of a panel, and a drawing of it that can be kept.
 * Pure functions: nothing here decides whether a panel is right.
 */
import { PAINT } from "@/lib/paint";
import {
  GLAZES,
  SHAPES,
  TOL,
  analyse,
  area,
  intersectionArea,
  tileParts,
  tilePolygon,
  type GlazeId,
  type ShapeId,
  type Tile,
  type Vec,
} from "./engine";

/** minX, minY, maxX, maxY */
export type Box = readonly [number, number, number, number];

export const SHAPE_ORDER = Object.keys(SHAPES) as ShapeId[];
export const GLAZE_ORDER = Object.keys(GLAZES) as GlazeId[];

export function boxOf(points: readonly Vec[]): Box | null {
  if (!points.length) return null;
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of points) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return [minX, minY, maxX, maxY];
}

/** The rectangle that holds the frame and every piece, with some room around it. */
export function panelBox(tiles: readonly Tile[], frame: readonly Vec[] | null, margin = 0, empty = 5): Box {
  const box = boxOf([...(frame ?? []), ...tiles.flatMap((t) => tilePolygon(t))]) ?? [-empty, -empty, empty, empty];
  return [box[0] - margin, box[1] - margin, box[2] + margin, box[3] + margin];
}

/**
 * How many pieces of each shape are still in the tray. The pieces a challenge
 * starts with belong to the supply too: taking one off the bench puts it back.
 * `null` means the tray never runs out (free composition).
 */
export function trayLeft(
  tray: Partial<Record<ShapeId, number>>,
  start: readonly Pick<Tile, "shape">[],
  placed: readonly Pick<Tile, "shape">[],
): Partial<Record<ShapeId, number>> | null {
  if (!Object.keys(tray).length && !start.length) return null;
  const left: Partial<Record<ShapeId, number>> = {};
  for (const shape of SHAPE_ORDER) {
    const supply = (tray[shape] ?? 0) + start.filter((t) => t.shape === shape).length;
    if (supply > 0) left[shape] = Math.max(0, supply - placed.filter((t) => t.shape === shape).length);
  }
  return left;
}

const clear = (pose: Tile, others: readonly Tile[]) => {
  const mine = tileParts(pose);
  const reach = SHAPES[pose.shape].radius;
  return others.every(
    (o) =>
      Math.hypot(o.x - pose.x, o.y - pose.y) >= reach + SHAPES[o.shape].radius ||
      intersectionArea(mine, tileParts(o)) <= TOL.overlapArea,
  );
};

/** The nearest place to `near` where a new piece lies on nothing: rings of growing radius. */
export function freeSpot(tile: Tile, others: readonly Tile[], near: Vec, step = 0.75, rings = 16): Vec {
  for (let ring = 0; ring <= rings; ring++) {
    const turns = ring === 0 ? 1 : ring * 8;
    for (let k = 0; k < turns; k++) {
      const a = (k / turns) * Math.PI * 2 - Math.PI / 2;
      const spot: Vec = [near[0] + Math.cos(a) * ring * step, near[1] + Math.sin(a) * ring * step];
      if (clear({ ...tile, x: spot[0], y: spot[1] }, others)) return spot;
    }
  }
  return near;
}

/** A name for a new piece that none of those on the bench carries. */
export function freeName(tiles: readonly Tile[]): string {
  const numbers = tiles.map((tile) => Number(/^p(\d+)$/.exec(tile.id)?.[1] ?? 0));
  return `p${Math.max(0, ...numbers) + 1}`;
}

/**
 * A place beside the frame for a piece that has just left the tray: rows under
 * the frame, filled from the left. The learner carries it in from there.
 */
export function waitingSpot(tile: Tile, others: readonly Tile[], frame: readonly Vec[], step = 2.1, rows = 6): Vec {
  const [minX, minY, maxX] = boxOf(frame)!;
  const perRow = Math.max(2, Math.floor((maxX - minX) / step) + 1);
  const start = (minX + maxX) / 2 - ((perRow - 1) * step) / 2;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < perRow; col++) {
      const spot: Vec = [start + col * step, minY - 1.5 - row * 1.7];
      if (clear({ ...tile, x: spot[0], y: spot[1] }, others)) return spot;
    }
  }
  return [start, minY - 1.5 - rows * 1.7];
}

/** The same piece lying in the same place: a khatam may be turned by an eighth and still be the same khatam. */
const same = (a: Tile, b: Tile) =>
  a.shape === b.shape && Math.hypot(a.x - b.x, a.y - b.y) < 0.05 && (a.r - b.r) % SHAPES[a.shape].order === 0;

export interface Repeated {
  /** the copies to lay */
  added: Tile[];
  /** the pieces already in their place, in the glaze of the one that is repeated */
  repainted: Tile[];
}

/**
 * A piece repeated all around a centre, the way a ring is finished before the next one is begun. `turns` are the
 * numbers of copies to try: with 8, one lies an eighth of a turn from the next. The first number that fits is used;
 * null when none does, whether a place is taken, lies across the edge, or the tray holds too few pieces.
 */
export function repeatAround(
  piece: Tile,
  all: readonly Tile[],
  centre: Vec,
  turns: readonly number[],
  frame: readonly Vec[] | null,
  left = Infinity,
): Repeated | null {
  const others = all.filter((tile) => tile.id !== piece.id);
  const [dx, dy] = [piece.x - centre[0], piece.y - centre[1]];
  for (const count of turns) {
    const found: Repeated = { added: [], repainted: [] };
    for (let k = 1; k < count; k++) {
      const a = (k * 2 * Math.PI) / count;
      const copy: Tile = {
        id: freeName([...all, ...found.added]),
        shape: piece.shape,
        x: centre[0] + dx * Math.cos(a) - dy * Math.sin(a),
        y: centre[1] + dx * Math.sin(a) + dy * Math.cos(a),
        r: (piece.r + (k * 8) / count) % 8,
        glaze: piece.glaze,
      };
      // on the centre, or with fewer different places than copies, a piece comes back onto itself
      if ([piece, ...found.added].some((tile) => same(tile, copy))) continue;
      const held = others.find((tile) => same(tile, copy));
      if (!held) found.added.push(copy);
      else if (!held.fixed && held.glaze !== piece.glaze) found.repainted.push({ ...held, glaze: piece.glaze });
    }
    if (found.added.length > left) continue;
    const mine = new Set(found.added.map((tile) => tile.id));
    const report = analyse([...all, ...found.added], frame);
    if (report.overlaps.some(({ a, b }) => mine.has(a) || mine.has(b))) continue;
    if (report.outside?.some(({ id }) => mine.has(id))) continue;
    return found;
  }
  return null;
}

export interface CutRow {
  shape: ShapeId;
  glaze: GlazeId;
  count: number;
  /** In square edges: multiply by the edge length squared. */
  area: number;
}

export interface CutList {
  rows: CutRow[];
  pieces: number;
  area: number;
  /** Outer size of the panel, in edges. */
  width: number;
  height: number;
}

/** What a cutter would have to cut for this panel: pieces by shape and glaze. */
export function cuttingList(tiles: readonly Tile[]): CutList {
  const found = new Map<string, CutRow>();
  for (const t of tiles) {
    const key = `${t.shape}:${t.glaze}`;
    const row = found.get(key) ?? { shape: t.shape, glaze: t.glaze, count: 0, area: 0 };
    row.count += 1;
    row.area += area(SHAPES[t.shape].vertices);
    found.set(key, row);
  }
  const rows = [...found.values()].sort(
    (a, b) =>
      SHAPE_ORDER.indexOf(a.shape) - SHAPE_ORDER.indexOf(b.shape) ||
      GLAZE_ORDER.indexOf(a.glaze) - GLAZE_ORDER.indexOf(b.glaze),
  );
  const box = boxOf(tiles.flatMap((t) => tilePolygon(t)));
  return {
    rows,
    pieces: tiles.length,
    area: rows.reduce((s, r) => s + r.area, 0),
    width: box ? box[2] - box[0] : 0,
    height: box ? box[3] - box[1] : 0,
  };
}

const fixed = (n: number) => String(Math.round(n * 1000) / 1000);

/** The panel as a drawing that stands on its own: no script, no outside reference. */
export function panelSvg(
  tiles: readonly Tile[],
  { margin = 0.6, px = 60, background = PAINT.ivory }: { margin?: number; px?: number; background?: string } = {},
): string {
  const [minX, minY, maxX, maxY] = panelBox(tiles, null, margin);
  const w = maxX - minX;
  const h = maxY - minY;
  const shapes = tiles
    .map((t) => {
      const points = tilePolygon(t)
        .map(([x, y]) => `${fixed(x)},${fixed(-y)}`)
        .join(" ");
      return `<polygon points="${points}" fill="${GLAZES[t.glaze].hex}"/>`;
    })
    .join("");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${fixed(minX)} ${fixed(-maxY)} ${fixed(w)} ${fixed(h)}" width="${Math.round(w * px)}" height="${Math.round(h * px)}">` +
    `<rect x="${fixed(minX)}" y="${fixed(-maxY)}" width="${fixed(w)}" height="${fixed(h)}" fill="${background}"/>` +
    `<g stroke="${PAINT.joint}" stroke-width="0.035" stroke-linejoin="round">${shapes}</g></svg>`
  );
}

/** The same drawing on a canvas, for a picture file. Returns the size it needs. */
export function panelSize(
  tiles: readonly Tile[],
  margin = 0.6,
  most = 2400,
): { box: Box; scale: number; width: number; height: number } {
  const box = panelBox(tiles, null, margin);
  const w = box[2] - box[0];
  const h = box[3] - box[1];
  const scale = Math.min(120, most / Math.max(w, h));
  return { box, scale, width: Math.round(w * scale), height: Math.round(h * scale) };
}

export function drawPanel(
  ctx: CanvasRenderingContext2D,
  tiles: readonly Tile[],
  box: Box,
  scale: number,
  background = PAINT.ivory,
) {
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, (box[2] - box[0]) * scale, (box[3] - box[1]) * scale);
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(1, 0.035 * scale);
  ctx.strokeStyle = PAINT.joint;
  for (const t of tiles) {
    ctx.beginPath();
    tilePolygon(t).forEach(([x, y], i) => {
      const px = (x - box[0]) * scale;
      const py = (box[3] - y) * scale;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fillStyle = GLAZES[t.glaze].hex;
    ctx.fill();
    ctx.stroke();
  }
}
