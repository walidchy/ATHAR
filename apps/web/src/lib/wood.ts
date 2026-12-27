/**
 * The shapes and measures a joinery bench draws. Nothing here decides whether an
 * assembly holds: the engine replays the moves and says what it found.
 */

export type PartId = "leg" | "rail" | "stretcher" | "seat";
export type Axis = "x" | "y" | "z";
export type Mm3 = [number, number, number];

export interface PartDef {
  size: Mm3;
  tenon?: number;
  count: number;
  names: string;
}
export interface Slot {
  id: string;
  part: PartId;
  turn?: number;
  axis?: Axis;
  at: Mm3;
}
export interface StoolDef {
  parts: Record<PartId, PartDef>;
  slots: Slot[];
  joints: { a: string; b: string; axis: Axis }[];
  seatNeeds: number;
}

export type Move = { op: "place"; part: PartId; slot: string; turn?: number; bench: "A" | "B" } | { op: "close" };

/** What the engine reports after replaying the moves. */
export interface StoolReport {
  placed: string[];
  aside: string[];
  closedJoints: number;
  totalJoints: number;
  faults: { move: number; code: string; slot?: string; axes?: string[] }[];
}

export interface Solid {
  size: Mm3;
  at: Mm3;
  tone: "wood" | "end" | "dark";
}

const THIRD = 1 / 3;

/**
 * The solids one part is made of, in its own frame: a rail lies along x, a leg
 * stands along y with its two mortises on its +x and -z faces (turn 0).
 */
export function solids(kind: PartId, stool: StoolDef): Solid[] {
  const def = stool.parts[kind];
  const [a, b, c] = def.size;
  const main: Solid = { size: def.size, at: [0, 0, 0], tone: "wood" };
  if (kind === "leg") {
    const rail = stool.parts.rail;
    const legY = stool.slots.find((s) => s.part === "leg")?.at[1] ?? b / 2;
    const railY = (stool.slots.find((s) => s.part === "rail")?.at[1] ?? legY) - legY;
    const tall = rail.size[1] * 0.66;
    const wide = rail.size[2] * THIRD + 1;
    return [
      main,
      { size: [1.6, tall, wide], at: [a / 2 + 0.2, railY, 0], tone: "dark" },
      { size: [wide, tall, 1.6], at: [0, railY, -(c / 2 + 0.2)], tone: "dark" },
    ];
  }
  if (kind === "seat") {
    const legs = stool.slots.filter((s) => s.part === "leg");
    const pegs: Solid[] = legs.map((leg) => ({
      size: [12, 18, 12],
      at: [leg.at[0], -(b / 2 + 9), leg.at[2]],
      tone: "end",
    }));
    return [main, ...pegs];
  }
  const tenon = def.tenon ?? 0;
  if (!tenon) return [main];
  const cheek: Mm3 = [tenon, b * 0.66, c * THIRD];
  return [
    main,
    { size: cheek, at: [a / 2 + tenon / 2, 0, 0], tone: "end" },
    { size: cheek, at: [-(a / 2 + tenon / 2), 0, 0], tone: "end" },
  ];
}

/** Quarter turns about the vertical: how a part sits in its place. */
export const quarterTurns = (slot: Slot, turn = slot.turn ?? 0): number =>
  slot.part === "leg" ? turn : slot.axis === "z" ? 1 : 0;

/**
 * The place the pointer means, of those it goes through (nearest first). Places lie one behind another: seen from the
 * front, the back rail is under the seat. The nearest one made for the part in hand wins. Without one it is the nearest
 * of all, and the engine says why the part does not go there.
 */
export const meantPlace = (under: readonly Slot[], part: PartId): Slot | undefined =>
  under.find((slot) => slot.part === part) ?? under[0];

/** Where a part goes when the stool is drawn apart, so that every tenon shows. */
export function apart(slot: Slot, amount: number): Mm3 {
  if (slot.part === "seat") return [0, 120 * amount, 0];
  return [slot.at[0] * 0.55 * amount, 0, slot.at[2] * 0.55 * amount];
}

/**
 * The middle of a stool drawn apart and how far it reaches from there, so that a camera can hold all of it. A part on
 * the side bench stands `shift` further to the right.
 */
export function reach(
  placed: readonly { slot: Slot; shift: number }[],
  stool: StoolDef,
): { middle: Mm3; radius: number } | null {
  if (!placed.length) return null;
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  for (const { slot, shift } of placed) {
    const [length, height, depth] = stool.parts[slot.part].size;
    const size = slot.axis === "z" ? [depth, height, length] : [length, height, depth];
    const off = apart(slot, 1);
    off[0] += shift;
    for (let i = 0; i < 3; i++) {
      low[i] = Math.min(low[i], slot.at[i] + off[i] - size[i] / 2);
      high[i] = Math.max(high[i], slot.at[i] + off[i] + size[i] / 2);
    }
  }
  return {
    middle: [(low[0] + high[0]) / 2, (low[1] + high[1]) / 2, (low[2] + high[2]) / 2],
    radius: Math.hypot(high[0] - low[0], high[1] - low[1], high[2] - low[2]) / 2,
  };
}

/** The two faces of a leg that carry mortises, as directions seen from above (x to the right, z towards you). */
export function mortiseFaces(turn: number): [[number, number], [number, number]] {
  // turn 0: +x and -z; each quarter turn about the vertical sends +x to -z
  const spin = ([x, z]: [number, number], n: number): [number, number] => {
    let p: [number, number] = [x, z];
    for (let i = 0; i < ((n % 4) + 4) % 4; i++) p = [p[1], -p[0]];
    return p;
  };
  return [spin([1, 0], turn), spin([0, -1], turn)];
}

export interface CutRow {
  part: PartId;
  name: string;
  count: number;
  length: number;
  width: number;
  thick: number;
  tenon: number;
}

/** What to cut for one stool: overall lengths, tenons included. */
export function cutList(stool: StoolDef): { rows: CutRow[]; volume: number; pieces: number } {
  const rows = (Object.keys(stool.parts) as PartId[]).map((part) => {
    const def = stool.parts[part];
    const [thick, width, long] = [...def.size].sort((p, q) => p - q);
    const tenon = def.tenon ?? 0;
    return { part, name: def.names, count: def.count, length: long + 2 * tenon, width, thick, tenon };
  });
  return {
    rows,
    pieces: rows.reduce((s, r) => s + r.count, 0),
    volume: rows.reduce((s, r) => s + r.count * r.length * r.width * r.thick, 0),
  };
}

/** How many of each part are still on the floor, given the places already filled. */
export function partsLeft(stool: StoolDef, filled: readonly string[]): Record<PartId, number> {
  const kinds = new Map(stool.slots.map((s) => [s.id, s.part]));
  const out = {} as Record<PartId, number>;
  for (const part of Object.keys(stool.parts) as PartId[]) {
    out[part] = stool.parts[part].count - filled.filter((id) => kinds.get(id) === part).length;
  }
  return out;
}

/** What two tapes read across a frame whose top has slipped sideways by `lean`. */
export function tapes(width: number, height: number, lean: number): [number, number] {
  const rise = Math.sqrt(Math.max(0, height * height - lean * lean));
  return [Math.hypot(width + lean, rise), Math.hypot(width - lean, rise)];
}
