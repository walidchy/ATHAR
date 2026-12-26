/**
 * What a learner kept from a bench, turned into something that can be drawn.
 *
 * The work is whatever a browser once sent: nothing in it is trusted. Only the shapes, the glazes
 * and the yarns ATHAR itself defines are ever drawn, in the numbers a picture needs and no more.
 * What does not fit is left out; a piece with nothing left to draw has no picture.
 */
import { drawdown } from "@/lib/loom";
import { GLAZES, SHAPES, tilePolygon, type GlazeId, type ShapeId } from "@/lib/zellige/engine";

export const MOST_TILES = 600;
export const MOST_PICKS = 240;
export const MOST_THREADS = 96;
const SHAFTS = 16;

const own = (object: object, key: unknown): key is string =>
  typeof key === "string" && Object.prototype.hasOwnProperty.call(object, key);
const real = (value: unknown, most: number): value is number =>
  typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= most;
const whole = (value: unknown, below: number): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value < below;
const round = (value: number) => String(Math.round(value * 1000) / 1000);
const HEX = /^#[0-9a-f]{6}$/i;

// --------------------------------------------------------------------- panels

export interface PanelPicture {
  /** x, y, width, height: the rectangle that holds every piece, with a little room around it */
  box: [number, number, number, number];
  tiles: { points: string; fill: string }[];
}

/** A zellige panel as it was kept: each piece in its place, glazed in one of the bench's own colours. */
export function panelOf(state: unknown): PanelPicture | null {
  const tiles = (state as { tiles?: unknown } | null)?.tiles;
  if (!Array.isArray(tiles)) return null;
  const drawn: PanelPicture["tiles"] = [];
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const raw of tiles.slice(0, MOST_TILES)) {
    const tile = raw as { shape?: unknown; glaze?: unknown; x?: unknown; y?: unknown; r?: unknown } | null;
    if (!tile || !own(SHAPES, tile.shape) || !own(GLAZES, tile.glaze)) continue;
    if (!real(tile.x, 400) || !real(tile.y, 400) || !real(tile.r, 64) || !Number.isInteger(tile.r)) continue;
    // the bench draws y upwards, a picture draws it downwards
    const corners = tilePolygon({ shape: tile.shape as ShapeId, x: tile.x, y: tile.y, r: tile.r }).map(
      ([x, y]) => [x, -y] as const,
    );
    for (const [x, y] of corners) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
    drawn.push({
      points: corners.map(([x, y]) => `${round(x)},${round(y)}`).join(" "),
      fill: GLAZES[tile.glaze as GlazeId].hex,
    });
  }
  if (drawn.length === 0) return null;
  const room = 0.5;
  return { box: [minX - room, minY - room, maxX - minX + 2 * room, maxY - minY + 2 * room], tiles: drawn };
}

// --------------------------------------------------------------------- cloths

/** What a loom bench says of itself: its yarns, and how each exercise is threaded and tied up. */
export interface LoomRef {
  yarns: Record<string, { hex: string }>;
  challenges: Record<string, { threading: number[]; tieup: number[] }>;
}

export interface ClothPicture {
  threads: number;
  /** the first pick thrown is the last row: a cloth grows upwards on the loom */
  rows: { colour: string; up: boolean[] }[];
}

const numbers = (value: unknown, most: number, below: number): number[] | null =>
  Array.isArray(value) && value.length > 0 && value.length <= most && value.every((item) => whole(item, below))
    ? (value as number[])
    : null;

/**
 * A cloth as it was kept. On the open loom the weaver chose the threading and the tie-up, so they come with the
 * work; on an exercise they are the bench's own.
 */
export function clothOf(state: unknown, challenge: string, loom: LoomRef | undefined): ClothPicture | null {
  if (!loom) return null;
  const work = state as { picks?: unknown; threading?: unknown; tieup?: unknown } | null;
  const set = own(loom.challenges, challenge) ? loom.challenges[challenge] : undefined;
  const threading = numbers(work?.threading, MOST_THREADS, SHAFTS) ?? numbers(set?.threading, MOST_THREADS, SHAFTS);
  const tieup = numbers(work?.tieup, 32, 2 ** SHAFTS) ?? numbers(set?.tieup, 32, 2 ** SHAFTS);
  if (!threading || !tieup || !Array.isArray(work?.picks)) return null;
  const picks: { t: number; y: string }[] = [];
  for (const raw of work.picks.slice(0, MOST_PICKS)) {
    const pick = raw as { t?: unknown; y?: unknown } | null;
    if (!pick || !whole(pick.t, tieup.length) || !own(loom.yarns, pick.y) || !HEX.test(loom.yarns[pick.y].hex))
      continue;
    picks.push({ t: pick.t, y: pick.y });
  }
  if (picks.length === 0) return null;
  const rows = drawdown(threading, tieup, picks).map((row, i) => ({
    colour: loom.yarns[picks[i].y].hex,
    up: row.map((cell) => cell === 1),
  }));
  return { threads: threading.length, rows: rows.reverse() };
}

/** What the page keeps of a loom bench as the API describes it. Anything missing leaves the bench without pictures. */
export function loomRef(definition: unknown): LoomRef | undefined {
  const def = definition as { yarns?: unknown; challenges?: unknown } | null;
  if (!def || typeof def.yarns !== "object" || def.yarns === null || !Array.isArray(def.challenges)) return undefined;
  const yarns: LoomRef["yarns"] = {};
  for (const [id, yarn] of Object.entries(def.yarns as Record<string, { hex?: unknown } | null>)) {
    if (id !== "__proto__" && yarn && typeof yarn.hex === "string") yarns[id] = { hex: yarn.hex };
  }
  const challenges: LoomRef["challenges"] = {};
  for (const raw of def.challenges as ({ id?: unknown; threading?: unknown; tieup?: unknown } | null)[]) {
    if (
      raw &&
      typeof raw.id === "string" &&
      raw.id !== "__proto__" &&
      Array.isArray(raw.threading) &&
      Array.isArray(raw.tieup)
    ) {
      challenges[raw.id] = { threading: raw.threading as number[], tieup: raw.tieup as number[] };
    }
  }
  return { yarns, challenges };
}
