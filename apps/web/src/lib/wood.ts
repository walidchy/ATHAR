/**
 * A piece of joinery on the bench: its parts, its places and its measures. Nothing here decides whether an assembly
 * holds: the engine replays the moves and says what it found.
 */
import { around, boxOf, grainOf, turned, type Box, type Mm3, type Stock, type Tone } from "@/lib/joinery";

export interface PartKind {
  names: string;
  tone: Tone;
  count: number;
  /** Length, width and thickness, with everything that goes into other parts. */
  cut: Mm3;
  /** How much of its length goes into other parts at each end, when both ends are alike. */
  tenon?: number;
  /** Whether it can be put in the wrong way round, like a leg with mortises on two of its faces. */
  turns?: boolean;
}

/** One place of the finished piece, and the part that belongs there with all its joints. */
export interface Slot extends Omit<Stock, "tone"> {
  part: string;
  names: string;
  turn?: number;
  /** How far it goes when the piece is drawn apart. */
  apart: Mm3;
}

export interface Work {
  parts: Record<string, PartKind>;
  slots: Slot[];
  joints: [string, string][];
}

export type Bench = "A" | "B";
export type Move = { op: "place"; part: string; slot: string; turn?: number; bench: Bench } | { op: "close" };

/** What the engine reports after replaying the moves. */
export interface Report {
  placed: string[];
  aside: string[];
  closedJoints: number;
  totalJoints: number;
  /** `by` names the parts that are in the way. */
  faults: { move: number; code: string; slot?: string; axes?: string[]; by?: string[] }[];
  /** The side the last part came from. Nothing when it was laid between two parts, or beside the others. */
  way: Mm3 | null;
}

/** Every part of a piece in its own place, ready to be drawn. */
export const stocks = (work: Work): Map<string, Stock> =>
  new Map(work.slots.map((slot) => [slot.id, { ...slot, tone: work.parts[slot.part].tone }]));

/**
 * The part in hand as it would sit in a place, with its own size and its own turn: a misfit can be seen before it is
 * tried.
 */
export function held(work: Work, part: string, slot: Slot, turn = 0): Stock {
  const alike = work.slots.filter((one) => one.part === part);
  const own = slot.part === part ? slot : (alike.find((one) => grainOf(one) === grainOf(slot)) ?? alike[0]);
  const { tone, turns } = work.parts[part];
  const stock = { ...own, tone, at: slot.at };
  return turns ? turned(stock, turn - (own.turn ?? 0)) : stock;
}

/**
 * The place the pointer means, of those it goes through (nearest first). Places lie one behind another: seen from the
 * front, the back rail is under the seat. The nearest one made for the part in hand wins. Without one it is the nearest
 * of all, and the engine says why the part does not go there.
 */
export const meantPlace = (under: readonly Slot[], part: string): Slot | undefined =>
  under.find((slot) => slot.part === part) ?? under[0];

// ----------------------------------------------------------------- the benches

export interface Benches {
  /** Width and depth of each of the two. */
  slab: [number, number];
  /** Where the side bench stands, seen from the main one. */
  side: Mm3;
  /** How high the finished piece reaches. */
  height: number;
  /** A piece that is put together lying down. It is looked at from higher. */
  low: boolean;
}

export function benches(work: Work): Benches {
  const box = around(work.slots.map(boxOf));
  const [width, height, depth] = [0, 1, 2].map((i) => box[i + 3] - box[i]);
  const slab: Benches["slab"] = [width + 120, depth + 120];
  // beside a long beam there is no room: its side bench stands behind
  const behind = width > 1.6 * depth && height < 0.3 * width;
  return {
    slab,
    side: behind ? [0, 0, -(slab[1] + 90)] : [slab[0] + 90, 0, 0],
    height,
    low: height < 0.3 * Math.max(width, depth),
  };
}

/**
 * How far from `aim` an eye has to stand to see all of these points. It looks at `aim` from the direction `from`, a
 * vector of length one. `half` is the tangent of half its angle of view, and `aspect` the width of the picture over its
 * height.
 */
export function standBack(points: readonly Mm3[], aim: Mm3, from: Mm3, half: number, aspect: number): number {
  const [fx, fy, fz] = from;
  const flat = Math.hypot(fx, fz);
  const right: Mm3 = [fz / flat, 0, -fx / flat];
  const up: Mm3 = [fy * right[2], fz * right[0] - fx * right[2], -fy * right[0]];
  const along = (a: Mm3, b: Mm3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  return Math.max(
    ...points.map((point) => {
      const to = point.map((v, i) => v - aim[i]) as Mm3;
      const room = Math.max(Math.abs(along(to, right)) / (half * aspect), Math.abs(along(to, up)) / half);
      return room + along(to, from);
    }),
  );
}

/** The corners of a block. */
export const corners = (box: Box): Mm3[] =>
  [0, 3].flatMap((i) => [1, 4].flatMap((j) => [2, 5].map((k): Mm3 => [box[i], box[j], box[k]])));

/** A block that has been moved. */
export const moved = (box: Box, by: Mm3): Box => box.map((v, i) => v + by[i % 3]) as Box;

/**
 * The middle of a piece drawn apart and how far it reaches from there, so that a camera can hold all of it. A part on
 * the side bench stands `shift` away.
 */
export function reach(placed: readonly { slot: Slot; shift: Mm3 }[]): { middle: Mm3; radius: number } | null {
  if (!placed.length) return null;
  const box = around(placed.map(({ slot, shift }) => moved(moved(boxOf(slot), slot.apart), shift)));
  const [low, high] = [box.slice(0, 3), box.slice(3)];
  return {
    middle: low.map((v, i) => (v + high[i]) / 2) as Mm3,
    radius: Math.hypot(...low.map((v, i) => high[i] - v)) / 2,
  };
}

// ---------------------------------------------------------------- the measures

export interface CutRow {
  part: string;
  name: string;
  count: number;
  length: number;
  width: number;
  thick: number;
  /** At each end. Nothing when the ends are not alike, or when it has none. */
  tenon: number;
}

/** What to cut for a piece: overall lengths, tenons included. */
export function cutList(work: Work): { rows: CutRow[]; volume: number; pieces: number } {
  const rows = Object.entries(work.parts).map(([part, { names, count, cut, tenon = 0 }]) => {
    const [length, width, thick] = cut;
    return { part, name: names, count, length, width, thick, tenon };
  });
  return {
    rows,
    pieces: rows.reduce((sum, row) => sum + row.count, 0),
    volume: rows.reduce((sum, row) => sum + row.count * row.length * row.width * row.thick, 0),
  };
}

/** How many of each part are still on the floor, given the places already filled. */
export function partsLeft(work: Work, filled: readonly string[]): Record<string, number> {
  const kinds = new Map(work.slots.map((slot) => [slot.id, slot.part]));
  return Object.fromEntries(
    Object.entries(work.parts).map(([part, { count }]) => [
      part,
      count - filled.filter((id) => kinds.get(id) === part).length,
    ]),
  );
}

/** What two tapes read across a frame whose top has slipped sideways by `lean`. */
export function tapes(width: number, height: number, lean: number): [number, number] {
  const rise = Math.sqrt(Math.max(0, height * height - lean * lean));
  return [Math.hypot(width + lean, rise), Math.hypot(width - lean, rise)];
}
