/**
 * The map of the atlas: where a craft falls on the coast, which crafts share a mark,
 * and which marks have room for their name. Kept free of React so every rule can be tested.
 */
import coast from "@/content/coast.json";
import { fold } from "@/lib/format";
import type { Atlas, CraftCard, Level } from "@/lib/types";

/** The most preserved first. */
export const LEVELS: Level[] = ["taught", "recorded", "sourced", "named"];
export const byLevel = (a: CraftCard, b: CraftCard) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level);

/**
 * Whether a craft is what somebody is looking for: every word must be in its name, its town or its description.
 * Accents and Arabic vowel marks do not count, and the name in Latin letters is found in an Arabic page too.
 */
export function matches(craft: CraftCard, query: string): boolean {
  const text = fold([craft.name, craft.native_name, craft.slug, craft.place, craft.summary].join(" "));
  return fold(query)
    .split(/\s+/)
    .every((word) => text.includes(word));
}

/** What an address asks the atlas to show. A level or a family the atlas does not have filters nothing. */
export function filtersOf(asked: Pick<URLSearchParams, "get">, counts: Atlas["counts"]) {
  const known = (name: string, among: Record<string, number>) => {
    const value = asked.get(name) ?? "";
    return Object.hasOwn(among, value) ? value : "";
  };
  return {
    q: (asked.get("q") ?? "").slice(0, 80),
    level: known("level", counts.by_level) as Level | "",
    family: known("family", counts.by_family),
    risk: known("risk", counts.by_risk),
    film: asked.get("film") === "1" ? "1" : "",
  };
}

export interface Spot {
  key: string;
  x: number;
  y: number;
  names: string[];
  crafts: CraftCard[];
}
export interface Frame {
  x: number;
  y: number;
  w: number;
  h: number;
}

const project = (lon: number, lat: number): [number, number] => [
  (lon - coast.west) * coast.k * coast.scale,
  (coast.north - lat) * coast.scale,
];

/** The part of the coast that holds every craft with a known place, with room around it. */
export function frameOf(crafts: readonly CraftCard[]): Frame {
  const points = crafts
    .filter((c) => c.latitude != null && c.longitude != null)
    .map((c) => project(c.longitude!, c.latitude!));
  if (points.length === 0) return { x: 0, y: 0, w: coast.width, h: coast.height };
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const w = Math.min(coast.width, Math.max(520, Math.max(...xs) - Math.min(...xs) + 190));
  const h = Math.min(coast.height, Math.max(w * 0.86, Math.max(...ys) - Math.min(...ys) + 170));
  return {
    x: Math.max(0, Math.min(coast.width - w, cx - w / 2)),
    y: Math.max(0, Math.min(coast.height - h, cy - h / 2)),
    w,
    h,
  };
}

/**
 * Crafts that share a town become one mark, and so do towns too close to tell apart on the map: the mark stands on
 * the town with the most crafts and is named after it.
 */
export function spotsOf(crafts: readonly CraftCard[], near: number): Spot[] {
  const towns = new Map<string, Spot>();
  for (const craft of crafts) {
    if (craft.latitude == null || craft.longitude == null) continue;
    const town = towns.get(craft.place);
    if (town) town.crafts.push(craft);
    else {
      const [x, y] = project(craft.longitude, craft.latitude);
      towns.set(craft.place, { key: craft.place, x, y, names: [craft.place], crafts: [craft] });
    }
  }
  const found: Spot[] = [];
  for (const town of [...towns.values()].sort((a, b) => b.crafts.length - a.crafts.length)) {
    const close = found.find((s) => Math.hypot(s.x - town.x, s.y - town.y) < near);
    if (close) {
      close.crafts.push(...town.crafts);
      close.names.push(...town.names);
    } else found.push(town);
  }
  for (const s of found) s.crafts.sort(byLevel);
  return found;
}

/** The size of a mark in pixels: it grows with the crafts it holds, by their surface. */
export const markSize = (crafts: number) => Math.round(22 + 7 * Math.sqrt(crafts - 1));

/** The town alone: "Ighrem, Taroudant" is written "Ighrem" on the map. */
export const townOf = (spot: Spot) => spot.names[0].split(/[,،]/)[0];

export type Side = "right" | "left" | "below" | "above";
type Box = [left: number, top: number, right: number, bottom: number];
const clear = (a: Box, b: Box) => a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1];

/**
 * On which side of its mark a town's name can be written without covering another mark, another name or the edge
 * of the map; a town that is not in the answer has no room. The largest marks choose first. The sum is made for a
 * map as wide as on the smallest phone: on a wider one the marks only stand further apart.
 */
export function sidesOf(spots: readonly Spot[], frame: Frame, width = 280): Map<string, Side> {
  const scale = width / frame.w;
  const at = (s: Spot) => [(s.x - frame.x) * scale, (s.y - frame.y) * scale] as const;
  const marks = new Map<Spot, Box>(
    spots.map((s) => {
      const [x, y] = at(s);
      const r = markSize(s.crafts.length) / 2 + 1;
      // the count of a shared mark stands on its upper right corner
      return [s, [x - r, y - r - (s.crafts.length > 1 ? 6 : 0), x + r + (s.crafts.length > 1 ? 8 : 0), y + r]];
    }),
  );
  const taken: Box[] = [];
  const sides = new Map<string, Side>();
  for (const spot of [...spots].sort((a, b) => b.crafts.length - a.crafts.length)) {
    const [x, y] = at(spot);
    const [left, top, right, bottom] = marks.get(spot)!;
    const long = townOf(spot).length * 6.8;
    const places: [Side, Box][] = [
      ["right", [right + 2, y - 8, right + 2 + long, y + 8]],
      ["left", [left - 2 - long, y - 8, left - 2, y + 8]],
      ["below", [x - long / 2, bottom + 1, x + long / 2, bottom + 17]],
      ["above", [x - long / 2, top - 17, x + long / 2, top - 1]],
    ];
    const free = places.find(
      ([, box]) =>
        box[0] >= 4 &&
        box[1] >= 2 &&
        box[2] <= width - 4 &&
        box[3] <= frame.h * scale - 2 &&
        taken.every((other) => clear(box, other)) &&
        [...marks].every(([other, mark]) => other === spot || clear(box, mark)),
    );
    if (free) {
      sides.set(spot.key, free[0]);
      taken.push(free[1]);
    }
  }
  return sides;
}
