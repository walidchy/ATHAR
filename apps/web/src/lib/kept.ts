/**
 * What a learner kept from a bench, turned into something that can be drawn.
 *
 * The work is whatever a browser once sent: nothing in it is trusted. Only the shapes, the glazes
 * and the yarns ATHAR itself defines are ever drawn, in the numbers a picture needs and no more.
 * What does not fit is left out; a piece with nothing left to draw has no picture.
 */
import type { Stock } from "@/lib/joinery";
import { drawdown, WARP } from "@/lib/loom";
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

/** What a drawing needs from the bench, as the API gives it: it is no part of the work that was kept. */
export interface Given {
  tiles?: unknown;
  threading?: unknown;
  tieup?: unknown;
  /** the yarn of each warp thread, where they are not all alike */
  warp?: unknown;
  /** the parts of a piece of joinery that its moves put in place, as the engine found them */
  parts?: Stock[];
}

/** A zellige panel as it was kept: each piece in its place, glazed in one of the bench's own colours. */
export function panelOf(state: unknown, given: Given = {}): PanelPicture | null {
  const mine = (state as { tiles?: unknown } | null)?.tiles;
  if (!Array.isArray(mine)) return null;
  // the piece a panel is built around lay there already; on its own it is no work to show
  const tiles = mine.length > 0 && Array.isArray(given.tiles) ? [...given.tiles, ...mine] : mine;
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

/** What the drawing of a cloth needs from its loom: the yarns. */
export interface LoomRef {
  yarns: Record<string, { hex: string }>;
}

export interface KeptCloth {
  /** from the first pick thrown: 1 where the warp is on top */
  rows: number[][];
  /** the colour of every pick, and of every warp thread */
  weft: string[];
  warp: string[];
}

const numbers = (value: unknown, most: number, below: number): number[] | null =>
  Array.isArray(value) && value.length > 0 && value.length <= most && value.every((item) => whole(item, below))
    ? (value as number[])
    : null;

/**
 * A cloth as it was kept. Where the weaver chose the threading and the tie-up, they come with the work; elsewhere
 * they are the bench's own.
 */
export function clothOf(state: unknown, given: Given = {}, loom: LoomRef | undefined): KeptCloth | null {
  if (!loom) return null;
  const dye = (yarn: unknown) =>
    own(loom.yarns, yarn) && HEX.test(loom.yarns[yarn].hex) ? loom.yarns[yarn].hex : null;
  const work = state as { picks?: unknown; threading?: unknown; tieup?: unknown } | null;
  const threading = numbers(work?.threading, MOST_THREADS, SHAFTS) ?? numbers(given.threading, MOST_THREADS, SHAFTS);
  const tieup = numbers(work?.tieup, 32, 2 ** SHAFTS) ?? numbers(given.tieup, 32, 2 ** SHAFTS);
  if (!threading || !tieup || !Array.isArray(work?.picks)) return null;
  const picks: { t: number; y: string }[] = [];
  for (const raw of work.picks.slice(0, MOST_PICKS)) {
    const pick = raw as { t?: unknown; y?: unknown } | null;
    const colour = dye(pick?.y);
    if (pick && whole(pick.t, tieup.length) && colour) picks.push({ t: pick.t, y: colour });
  }
  if (picks.length === 0) return null;
  const yarns = Array.isArray(given.warp) ? given.warp : [];
  return {
    rows: drawdown(threading, tieup, picks),
    weft: picks.map((pick) => pick.y),
    warp: threading.map((_, thread) => dye(yarns[thread]) ?? WARP),
  };
}

/** What the page keeps of a loom bench as the API describes it. Without its yarns, the bench has no pictures. */
export function loomRef(definition: unknown): LoomRef | undefined {
  const def = definition as { yarns?: unknown } | null;
  if (!def || typeof def.yarns !== "object" || def.yarns === null) return undefined;
  const yarns: LoomRef["yarns"] = {};
  for (const [id, yarn] of Object.entries(def.yarns as Record<string, { hex?: unknown } | null>)) {
    if (id !== "__proto__" && yarn && typeof yarn.hex === "string") yarns[id] = { hex: yarn.hex };
  }
  return Object.keys(yarns).length > 0 ? { yarns } : undefined;
}
