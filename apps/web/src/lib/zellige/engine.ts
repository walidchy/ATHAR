/**
 * TypeScript port of apps/api/app/services/simulations/zellige.py.
 *
 * The server stays the scoring authority; this port gives instant feedback on
 * the bench. Both run against content/simulations/golden/zellige.json.
 *
 * Unit: the short edge shared by khatam, saft, louza and square is 1.
 */
import raw from "@/content/zellige.json";

export type Vec = readonly [number, number];
export type Poly = Vec[];
export type Localized = { en: string; fr: string; ar: string };
export type ShapeId = "khatam" | "saft" | "louza" | "square" | "triangle" | "octagon" | "cross";
export type GlazeId = "ivory" | "green" | "cobalt" | "honey" | "manganese" | "celadon" | "oxblood";

export interface Tile {
  id: string;
  shape: ShapeId;
  x: number;
  y: number;
  r: number;
  glaze: GlazeId;
  fixed?: boolean;
}

export interface Shape {
  id: ShapeId;
  vertices: Poly;
  parts: Poly[];
  order: number;
  radius: number;
  names: Localized;
  note: Localized;
}

/**
 * A challenge as the API sends it: the rules of the exercise, never its solution.
 * Its words arrive already in the reader's language, and the engine does not read them.
 */
export interface Challenge {
  id: string;
  level: "beginner" | "intermediate" | "advanced" | "creative";
  minutes: number;
  assist: boolean;
  title: string | Localized;
  story: string | Localized;
  learn: string | Localized;
  hints: (string | Localized)[];
  frame: Vec[] | null;
  fixed: Tile[];
  start: Tile[];
  tray: Partial<Record<ShapeId, number>>;
  goal: Record<string, number | boolean>;
  rubric: Record<string, number>;
  mustPass: string[];
  passScore: number;
}

export interface Criterion {
  id: string;
  weight: number;
  earned: number;
  ok: boolean;
  data: Record<string, unknown>;
}

export interface Report {
  tileCount: number;
  overlaps: { a: string; b: string; area: number }[];
  overlapArea: number;
  components: number;
  holes: number;
  holeArea: number;
  frameArea?: number;
  covered?: number;
  gapArea?: number;
  outside?: { id: string; area: number }[];
  symmetry?: { shape: Symmetry; colour: Symmetry };
}

export interface Symmetry {
  rotation: number;
  mirrors: number;
}

export interface Verdict {
  challengeId: string;
  score: number;
  passed: boolean;
  passScore: number;
  hintPenalty: number;
  criteria: Criterion[];
  report: Report;
  engine: string;
}

const S2 = Math.SQRT2;
const def = raw as unknown as {
  version: string;
  tolerances: { snap: number; edge: number; overlapArea: number; gapArea: number };
  shapes: Record<ShapeId, { vertices: number[][][]; order: number; names: Localized; note: Localized }>;
  glazes: Record<GlazeId, { hex: string; names: Localized }>;
};

export const TOL = def.tolerances;
export const GLAZES = def.glazes;
export const VERSION = def.version;

/* ----------------------------------------------------------------- polygons */

export function signedArea(p: readonly Vec[]): number {
  let t = 0;
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i];
    const [x2, y2] = p[(i + 1) % p.length];
    t += x1 * y2 - x2 * y1;
  }
  return t / 2;
}

export const area = (p: readonly Vec[]) => Math.abs(signedArea(p));

export function centroid(p: readonly Vec[]): Vec {
  const a = signedArea(p);
  if (Math.abs(a) < 1e-12) {
    const n = Math.max(p.length, 1);
    return [p.reduce((s, q) => s + q[0], 0) / n, p.reduce((s, q) => s + q[1], 0) / n];
  }
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i];
    const [x2, y2] = p[(i + 1) % p.length];
    const c = x1 * y2 - x2 * y1;
    cx += (x1 + x2) * c;
    cy += (y1 + y2) * c;
  }
  return [cx / (6 * a), cy / (6 * a)];
}

const cross = (o: Vec, a: Vec, b: Vec) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
const same = (p: Vec, q: Vec) => Math.abs(p[0] - q[0]) < 1e-9 && Math.abs(p[1] - q[1]) < 1e-9;
const mod = (n: number, m: number) => ((n % m) + m) % m;

export function triangulate(poly: readonly Vec[]): Poly[] {
  const pts = [...poly];
  if (signedArea(pts) < 0) pts.reverse();
  const out: Poly[] = [];
  while (pts.length > 3) {
    const n = pts.length;
    let ear = -1;
    for (let i = 0; i < n; i++) {
      const a = pts[mod(i - 1, n)];
      const b = pts[i];
      const c = pts[(i + 1) % n];
      const turn = cross(a, b, c);
      if (Math.abs(turn) <= 1e-12) {
        ear = i;
        break;
      }
      if (turn < 0) continue;
      const blocked = pts.some(
        (p) =>
          !same(p, a) &&
          !same(p, b) &&
          !same(p, c) &&
          cross(a, b, p) > -1e-9 &&
          cross(b, c, p) > -1e-9 &&
          cross(c, a, p) > -1e-9,
      );
      if (blocked) continue;
      out.push([a, b, c]);
      ear = i;
      break;
    }
    if (ear < 0) throw new Error("outline crosses itself");
    pts.splice(ear, 1);
  }
  if (pts.length === 3 && signedArea(pts) > 1e-12) out.push(pts);
  return out;
}

const isConvex = (p: readonly Vec[]) =>
  p.every((_, i) => cross(p[mod(i - 1, p.length)], p[i], p[(i + 1) % p.length]) >= -1e-9);

function join(a: Poly, b: Poly): Poly | null {
  for (let i = 0; i < a.length; i++) {
    const p = a[i];
    const q = a[(i + 1) % a.length];
    for (let j = 0; j < b.length; j++) {
      if (same(b[j], q) && same(b[(j + 1) % b.length], p)) {
        const ring: Vec[] = a.map((_, k) => a[(i + 1 + k) % a.length]);
        for (let k = 0; k < b.length - 2; k++) ring.push(b[(j + 2 + k) % b.length]);
        const n = ring.length;
        return ring.filter((_, k) => Math.abs(cross(ring[mod(k - 1, n)], ring[k], ring[(k + 1) % n])) > 1e-12);
      }
    }
  }
  return null;
}

export function convexParts(poly: readonly Vec[]): Poly[] {
  const parts = triangulate(poly);
  let merged = true;
  while (merged) {
    merged = false;
    outer: for (let i = 0; i < parts.length; i++) {
      for (let j = i + 1; j < parts.length; j++) {
        const joined = join(parts[i], parts[j]);
        if (joined && isConvex(joined)) {
          parts[i] = joined;
          parts.splice(j, 1);
          merged = true;
          break outer;
        }
      }
    }
  }
  return parts;
}

export function clipConvex(subject: readonly Vec[], clip: readonly Vec[]): Poly {
  let output: Vec[] = [...subject];
  for (let i = 0; i < clip.length && output.length; i++) {
    const a = clip[i];
    const b = clip[(i + 1) % clip.length];
    const pts = output;
    output = [];
    for (let j = 0; j < pts.length; j++) {
      const cur = pts[j];
      const prev = pts[mod(j - 1, pts.length)];
      const curIn = cross(a, b, cur) >= 0;
      const prevIn = cross(a, b, prev) >= 0;
      if (curIn !== prevIn) {
        const dx = cur[0] - prev[0];
        const dy = cur[1] - prev[1];
        const den = (b[0] - a[0]) * dy - (b[1] - a[1]) * dx;
        if (Math.abs(den) > 1e-15) {
          const t = ((b[1] - a[1]) * (prev[0] - a[0]) - (b[0] - a[0]) * (prev[1] - a[1])) / den;
          output.push([prev[0] + t * dx, prev[1] + t * dy]);
        }
      }
      if (curIn) output.push(cur);
    }
  }
  return output;
}

function box(p: readonly Vec[]): [number, number, number, number] {
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  for (const [x, y] of p) {
    if (x < x0) x0 = x;
    if (y < y0) y0 = y;
    if (x > x1) x1 = x;
    if (y > y1) y1 = y;
  }
  return [x0, y0, x1, y1];
}

export function intersectionArea(a: readonly Poly[], b: readonly Poly[]): number {
  let total = 0;
  const boxes = b.map(box);
  for (const pa of a) {
    const [ax0, ay0, ax1, ay1] = box(pa);
    b.forEach((pb, i) => {
      const [bx0, by0, bx1, by1] = boxes[i];
      if (ax1 <= bx0 || bx1 <= ax0 || ay1 <= by0 || by1 <= ay0) return;
      const c = clipConvex(pa, pb);
      if (c.length >= 3) total += area(c);
    });
  }
  return total;
}

/* ------------------------------------------------------------------- shapes */

export const SHAPES = Object.fromEntries(
  Object.entries(def.shapes).map(([id, s]) => {
    const vertices: Poly = s.vertices.map(([[ax, bx], [ay, by]]) => [ax + bx * S2, ay + by * S2] as Vec);
    return [
      id,
      {
        id: id as ShapeId,
        vertices,
        parts: convexParts(vertices),
        order: s.order,
        radius: Math.max(...vertices.map(([x, y]) => Math.hypot(x, y))),
        names: s.names,
        note: s.note,
      },
    ];
  }),
) as Record<ShapeId, Shape>;

const COS = Array.from({ length: 8 }, (_, i) => Math.cos((i * Math.PI) / 4));
const SIN = Array.from({ length: 8 }, (_, i) => Math.sin((i * Math.PI) / 4));

function transform(points: readonly Vec[], t: Pick<Tile, "x" | "y" | "r">): Poly {
  const c = COS[mod(t.r, 8)];
  const s = SIN[mod(t.r, 8)];
  return points.map(([px, py]) => [t.x + px * c - py * s, t.y + px * s + py * c] as Vec);
}

export const tilePolygon = (t: Pick<Tile, "shape" | "x" | "y" | "r">) => transform(SHAPES[t.shape].vertices, t);
export const tileParts = (t: Pick<Tile, "shape" | "x" | "y" | "r">) =>
  SHAPES[t.shape].parts.map((p) => transform(p, t));

/* ----------------------------------------------------------------- analysis */

class VertexIndex {
  points: Vec[] = [];
  private cells = new Map<string, number[]>();
  constructor(private tol: number) {}
  add(p: Vec): number {
    const cx = Math.floor(p[0] / this.tol);
    const cy = Math.floor(p[1] / this.tol);
    let best = -1;
    let bestD = this.tol;
    for (let ix = cx - 1; ix <= cx + 1; ix++) {
      for (let iy = cy - 1; iy <= cy + 1; iy++) {
        for (const idx of this.cells.get(`${ix},${iy}`) ?? []) {
          const q = this.points[idx];
          const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
          if (d <= bestD) {
            best = idx;
            bestD = d;
          }
        }
      }
    }
    if (best >= 0) return best;
    this.points.push(p);
    const idx = this.points.length - 1;
    const key = `${cx},${cy}`;
    const cell = this.cells.get(key);
    if (cell) cell.push(idx);
    else this.cells.set(key, [idx]);
    return idx;
  }
}

export function boundaryLoops(tiles: readonly Tile[], tol = TOL.edge): { loops: Poly[]; components: number } {
  const index = new VertexIndex(tol);
  const rawEdges: [number, number, number][] = [];
  tiles.forEach((tile, ti) => {
    const ids = tilePolygon(tile).map((v) => index.add(v));
    ids.forEach((a, i) => {
      const b = ids[(i + 1) % ids.length];
      if (a !== b) rawEdges.push([a, b, ti]);
    });
  });
  const pts = index.points;
  const byDir = new Map<string, { u: number; v: number; owners: number[] }>();
  for (const [a, b, ti] of rawEdges) {
    const pa = pts[a];
    const pb = pts[b];
    const dx = pb[0] - pa[0];
    const dy = pb[1] - pa[1];
    const len = Math.hypot(dx, dy);
    const on: [number, number][] = [];
    pts.forEach((p, k) => {
      if (k === a || k === b) return;
      const t = ((p[0] - pa[0]) * dx + (p[1] - pa[1]) * dy) / (len * len);
      if (t <= 0 || t >= 1) return;
      if (Math.abs((p[0] - pa[0]) * dy - (p[1] - pa[1]) * dx) / len <= tol / 2) on.push([t, k]);
    });
    on.sort((m, n) => m[0] - n[0]);
    const chain = [a, ...on.map(([, k]) => k), b];
    for (let i = 0; i + 1 < chain.length; i++) {
      const u = chain[i];
      const v = chain[i + 1];
      if (u === v) continue;
      const key = `${u}>${v}`;
      const hit = byDir.get(key);
      if (hit) hit.owners.push(ti);
      else byDir.set(key, { u, v, owners: [ti] });
    }
  }

  const parent = tiles.map((_, i) => i);
  const find = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  };
  const remaining = new Map<number, number[]>();
  for (const { u, v, owners } of byDir.values()) {
    const opposite = byDir.get(`${v}>${u}`)?.owners ?? [];
    for (const a of owners) for (const b of opposite) parent[find(a)] = find(b);
    for (let k = 0; k < owners.length - opposite.length; k++) {
      const list = remaining.get(u);
      if (list) list.push(v);
      else remaining.set(u, [v]);
    }
  }

  const loops: Poly[] = [];
  while (remaining.size) {
    const start = remaining.keys().next().value as number;
    const path = [start];
    let cur = start;
    let prev: number | null = null;
    for (;;) {
      const options = remaining.get(cur);
      if (!options?.length) break;
      let next: number;
      if (prev === null || options.length === 1) {
        next = options.pop() as number;
      } else {
        const base = Math.atan2(pts[prev][1] - pts[cur][1], pts[prev][0] - pts[cur][0]);
        const turn = (o: number) =>
          mod(base - Math.atan2(pts[o][1] - pts[cur][1], pts[o][0] - pts[cur][0]), 2 * Math.PI) || 2 * Math.PI;
        next = options.reduce((m, o) => (turn(o) < turn(m) ? o : m));
        options.splice(options.indexOf(next), 1);
      }
      if (!options.length) remaining.delete(cur);
      prev = cur;
      cur = next;
      if (cur === start) break;
      path.push(cur);
    }
    if (path.length >= 3) loops.push(path.map((i) => pts[i]));
  }
  return { loops, components: tiles.length ? new Set(tiles.map((_, i) => find(i))).size : 0 };
}

const samePolygon = (a: Poly, b: Poly, tol: number) =>
  a.length === b.length && a.every((p) => b.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) <= tol));

function mapsOnto(tiles: readonly Tile[], polys: Poly[], fn: (p: Vec) => Vec, tol: number, glaze: boolean): boolean {
  return tiles.every((tile, i) => {
    const [cx, cy] = fn([tile.x, tile.y]);
    const image = polys[i].map(fn);
    return tiles.some(
      (o, j) =>
        o.shape === tile.shape &&
        (!glaze || o.glaze === tile.glaze) &&
        Math.hypot(o.x - cx, o.y - cy) <= tol &&
        samePolygon(image, polys[j], tol),
    );
  });
}

export function panelCentre(tiles: readonly Tile[]): Vec {
  const polys = tiles.map(tilePolygon);
  const total = polys.reduce((s, p) => s + area(p), 0) || 1;
  let x = 0;
  let y = 0;
  for (const p of polys) {
    const c = centroid(p);
    const a = area(p);
    x += c[0] * a;
    y += c[1] * a;
  }
  return [x / total, y / total];
}

export function symmetry(tiles: readonly Tile[], centre: Vec | null = null, glaze = true, tol = 0.04): Symmetry {
  if (!tiles.length) return { rotation: 1, mirrors: 0 };
  const polys = tiles.map(tilePolygon);
  const [ox, oy] = centre ?? panelCentre(tiles);
  const rotation = (k: number) => {
    const c = Math.cos((2 * Math.PI) / k);
    const s = Math.sin((2 * Math.PI) / k);
    return (p: Vec): Vec => [ox + (p[0] - ox) * c - (p[1] - oy) * s, oy + (p[0] - ox) * s + (p[1] - oy) * c];
  };
  const mirror = (k: number) => {
    const c = Math.cos((k * Math.PI) / 4);
    const s = Math.sin((k * Math.PI) / 4);
    return (p: Vec): Vec => [ox + (p[0] - ox) * c + (p[1] - oy) * s, oy + (p[0] - ox) * s - (p[1] - oy) * c];
  };
  const order = [8, 4, 2].find((k) => mapsOnto(tiles, polys, rotation(k), tol, glaze)) ?? 1;
  let mirrors = 0;
  for (let k = 0; k < 8; k++) if (mapsOnto(tiles, polys, mirror(k), tol, glaze)) mirrors++;
  return { rotation: order, mirrors };
}

const frameCache = new WeakMap<object, Poly[]>();
function frameParts(frame: readonly Vec[]): Poly[] {
  let hit = frameCache.get(frame);
  if (!hit) {
    hit = convexParts(frame);
    frameCache.set(frame, hit);
  }
  return hit;
}

export function analyse(tiles: readonly Tile[], frame: readonly Vec[] | null = null): Report {
  const parts = tiles.map(tileParts);
  const overlaps: Report["overlaps"] = [];
  for (let i = 0; i < tiles.length; i++) {
    for (let j = i + 1; j < tiles.length; j++) {
      const a = tiles[i];
      const b = tiles[j];
      if (Math.hypot(a.x - b.x, a.y - b.y) >= SHAPES[a.shape].radius + SHAPES[b.shape].radius) continue;
      const shared = intersectionArea(parts[i], parts[j]);
      if (shared > TOL.overlapArea) overlaps.push({ a: a.id, b: b.id, area: shared });
    }
  }
  const overlapArea = overlaps.reduce((s, o) => s + o.area, 0);
  const { loops, components } = boundaryLoops(tiles);
  const holes = loops.filter((l) => signedArea(l) < 0);
  const report: Report = {
    tileCount: tiles.length,
    overlaps,
    overlapArea,
    components,
    holes: holes.length,
    holeArea: holes.reduce((s, h) => s + area(h), 0),
  };
  if (frame) {
    const fp = frameParts(frame);
    const frameArea = area(frame);
    const inside = parts.map((p) => intersectionArea(p, fp));
    const covered = Math.max(0, inside.reduce((s, a) => s + a, 0) - overlapArea);
    const gap = Math.max(0, frameArea - covered);
    report.frameArea = frameArea;
    report.covered = Math.min(1, covered / frameArea);
    report.gapArea = gap <= TOL.gapArea ? 0 : gap;
    report.outside = tiles
      .map((t, i) => ({ id: t.id, area: area(tilePolygon(t)) - inside[i] }))
      .filter((o) => o.area > TOL.overlapArea);
  }
  return report;
}

export function adjacency(tiles: readonly Tile[]): [number, number][] {
  const index = new VertexIndex(TOL.edge);
  const edges = new Map<string, number[]>();
  tiles.forEach((tile, ti) => {
    const ids = tilePolygon(tile).map((v) => index.add(v));
    ids.forEach((a, i) => {
      const b = ids[(i + 1) % ids.length];
      const key = a < b ? `${a}-${b}` : `${b}-${a}`;
      const list = edges.get(key);
      if (list) list.push(ti);
      else edges.set(key, [ti]);
    });
  });
  const pairs = new Map<string, [number, number]>();
  for (const owners of edges.values())
    for (let i = 0; i < owners.length; i++)
      for (let j = i + 1; j < owners.length; j++)
        if (owners[i] !== owners[j]) {
          const a = Math.min(owners[i], owners[j]);
          const b = Math.max(owners[i], owners[j]);
          pairs.set(`${a}-${b}`, [a, b]);
        }
  return [...pairs.values()];
}

/* ------------------------------------------------------------------- scoring */

export function validate(ch: Challenge, placedRaw: readonly Tile[], hintsUsed = 0): Verdict {
  const placed = placedRaw.filter((t) => !t.fixed);
  const fixed = ch.fixed.map((t) => ({ ...t, fixed: true }));
  const tiles = [...fixed, ...placed];
  const frame = ch.frame;
  const report = analyse(tiles, frame);
  const centre = frame ? centroid(frame) : null;
  const shapeSym = symmetry(tiles, centre, false);
  const colourSym = symmetry(tiles, centre, true);
  report.symmetry = { shape: shapeSym, colour: colourSym };
  const goal = ch.goal;
  const criteria: Criterion[] = [];
  const add = (id: string, ratio: number, data: Record<string, unknown>) => {
    const weight = ch.rubric[id] ?? 0;
    if (weight <= 0) return;
    const r = Math.max(0, Math.min(1, ratio));
    criteria.push({ id, weight, earned: Math.round(weight * r * 100) / 100, ok: r >= 0.999, data });
  };
  const any = placed.length > 0;
  if (frame) {
    const given = fixed.length ? (analyse(fixed, frame).covered ?? 0) : 0;
    const open = Math.max(1e-9, 1 - given);
    add("coverage", report.gapArea === 0 ? 1 : Math.max(0, (report.covered ?? 0) - given) / open, {
      covered: report.covered,
      gapArea: report.gapArea,
    });
    const outside = report.outside ?? [];
    const spill = outside.reduce((s, o) => s + o.area, 0);
    add("inside", any ? (outside.length ? Math.max(0, 1 - spill / 2) : 1) : 0, { outside: outside.length });
  }
  const bad = report.overlaps.length;
  add("fit", any ? (bad === 0 ? 1 : Math.max(0, 1 - bad * 0.25)) : 0, { overlaps: bad });
  if ("rotation" in goal) {
    const want = Number(goal.rotation);
    const partial = shapeSym.rotation >= want ? 0.5 : 0;
    add("symmetry", any ? (colourSym.rotation >= want ? 1 : partial) : 0, {
      want,
      got: colourSym.rotation,
      shape: shapeSym.rotation,
    });
  }
  if ("maxGlazes" in goal || "minGlazes" in goal) {
    const used = new Set(tiles.map((t) => t.glaze)).size;
    const min = Number(goal.minGlazes ?? 1);
    const max = Number(goal.maxGlazes ?? 99);
    add("palette", used >= min && used <= max && any ? 1 : 0, { used, min, max });
  }
  if (goal.noSameNeighbours) {
    const clashes = adjacency(tiles).filter(([a, b]) => tiles[a].glaze === tiles[b].glaze);
    add("contrast", any ? (clashes.length ? Math.max(0, 1 - clashes.length * 0.2) : 1) : 0, {
      clashes: clashes.length,
    });
  }
  if ("minTiles" in goal) {
    const need = Number(goal.minTiles);
    add("ambition", placed.length / need, { need, placed: placed.length });
  }
  if (goal.connected) {
    add("joined", report.components === 1 && report.holes === 0 && any ? 1 : 0, {
      components: report.components,
      holes: report.holes,
    });
  }
  const penalty = Math.min(15, Math.max(0, hintsUsed) * 5);
  const score = Math.round(Math.max(0, criteria.reduce((s, c) => s + c.earned, 0) - penalty) * 10) / 10;
  const passed = score >= ch.passScore && criteria.every((c) => c.ok || !ch.mustPass.includes(c.id));
  return {
    challengeId: ch.id,
    score,
    passed,
    passScore: ch.passScore,
    hintPenalty: penalty,
    criteria,
    report,
    engine: `zellige-${VERSION}`,
  };
}

/* ------------------------------------------------------------------ snapping */

interface Edge {
  a: Vec;
  b: Vec;
}
const edgesOf = (p: readonly Vec[]): Edge[] => p.map((a, i) => ({ a, b: p[(i + 1) % p.length] }));

export interface Snap {
  x: number;
  y: number;
  r: number;
  distance: number;
  edge: Edge;
}

/**
 * Nearest pose in which one edge of `tile` lies exactly on an edge of the
 * neighbours (or of the frame). With `rotate`, all orientations are tried and
 * turning costs a little, so a piece only spins when that clearly helps.
 */
export function snap(
  tile: Tile,
  others: readonly Tile[],
  frame: readonly Vec[] | null,
  { radius = TOL.snap, rotate = false }: { radius?: number; rotate?: boolean } = {},
): Snap | null {
  const near = others.filter(
    (o) =>
      o.id !== tile.id &&
      Math.hypot(o.x - tile.x, o.y - tile.y) < SHAPES[o.shape].radius + SHAPES[tile.shape].radius + radius,
  );
  // Neighbour edges are walked backwards: two tiles share an edge in opposite directions.
  const targets: Edge[] = near.flatMap((o) => edgesOf(tilePolygon(o)).map(({ a, b }) => ({ a: b, b: a })));
  if (frame) targets.push(...edgesOf(frame).map(({ a, b }) => ({ a, b })));
  if (!targets.length) return null;
  const parts = near.map((o) => ({ o, parts: tileParts(o) }));
  const spins = rotate ? Array.from({ length: SHAPES[tile.shape].order }, (_, k) => k) : [0];
  let best: (Snap & { cost: number }) | null = null;
  for (const spin of spins) {
    const r = mod(tile.r + spin, 8);
    const turn = Math.min(spin, SHAPES[tile.shape].order - spin);
    const poly = tilePolygon({ ...tile, r });
    for (const e of edgesOf(poly)) {
      const ex = e.b[0] - e.a[0];
      const ey = e.b[1] - e.a[1];
      const el = Math.hypot(ex, ey);
      for (const t of targets) {
        const tx = t.b[0] - t.a[0];
        const ty = t.b[1] - t.a[1];
        const tl = Math.hypot(tx, ty);
        if (Math.abs(ex * ty - ey * tx) > 1e-6 * el * tl + 1e-9 || ex * tx + ey * ty <= 0) continue;
        // equal edges meet corner to corner; unequal ones may align at either end
        const anchors: [Vec, Vec][] =
          Math.abs(el - tl) < 1e-6
            ? [[e.a, t.a]]
            : [
                [e.a, t.a],
                [e.b, t.b],
              ];
        for (const [from, to] of anchors) {
          const dx = to[0] - from[0];
          const dy = to[1] - from[1];
          const d = Math.hypot(dx, dy);
          if (d > radius) continue;
          const cost = d + turn * 0.12;
          if (best && cost >= best.cost - 1e-9) continue;
          const pose = { ...tile, r, x: tile.x + dx, y: tile.y + dy };
          const mine = tileParts(pose);
          if (parts.some(({ parts: q }) => intersectionArea(mine, q) > TOL.overlapArea)) continue;
          best = { x: pose.x, y: pose.y, r, distance: d, cost, edge: { a: t.a, b: t.b } };
        }
      }
    }
  }
  return best && { x: best.x, y: best.y, r: best.r, distance: best.distance, edge: best.edge };
}
