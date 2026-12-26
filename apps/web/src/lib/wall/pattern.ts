/**
 * The wall is built from the same pieces a learner sets in the studio.
 *
 * One cell = one khatam and the four safts of the cross next to it. The khatam
 * itself opens into eight half squares, eight small louzas and a smaller
 * khatam: scaling by 1/√2 maps the pattern into itself, so every seam is exact.
 */
import { SHAPES, tilePolygon, triangulate, type Vec } from "@/lib/zellige/engine";

export type Rgb = readonly [number, number, number];
export type Role = "heart" | "point" | "almond" | "saft" | "free";

export interface WallTile {
  verts: Vec[];
  color: Rgb;
  /** Unglazed clay on both faces: knowledge nobody has recorded yet. */
  raw: boolean;
  role: Role;
  cell: readonly [number, number];
  /** 0 → turns over first, 1 → last. */
  delay: number;
}

export const PITCH = 2 + 2 * Math.SQRT2;
const K = Math.SQRT1_2;

export const hash = (x: number, y: number): number => {
  const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return h - Math.floor(h);
};

export function hexToLinear(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return [f((n >> 16) & 255), f((n >> 8) & 255), f(n & 255)];
}

const place = (verts: readonly Vec[], cx: number, cy: number, k = 1): Vec[] =>
  verts.map(([x, y]) => [cx + x * k, cy + y * k]);

/** Pieces of one khatam centred on the origin, in edge units. */
const KHATAM_PARTS = (() => {
  const points: Vec[][] = [];
  const almonds: Vec[][] = [];
  const reach = 1 + K;
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    points.push(tilePolygon({ shape: "triangle", x: reach * Math.cos(a), y: reach * Math.sin(a), r: 3 + k }));
  }
  const star = SHAPES.khatam.vertices;
  for (let k = 0; k < 8; k++) {
    // the same louza ring as the first challenge, one √2 smaller
    const tip = star[2 * k];
    const notch = star[2 * k + 1];
    const next = star[(2 * k + 2) % 16];
    const outer: Vec = [tip[0] + next[0] - notch[0], tip[1] + next[1] - notch[1]];
    almonds.push([tip, outer, next, notch].map(([x, y]) => [x * K, y * K] as Vec));
  }
  return { points, almonds, heart: star.map(([x, y]) => [x * K, y * K] as Vec) };
})();

const SAFTS = (() => {
  const d = (1 + Math.SQRT2) / 2;
  return [
    tilePolygon({ shape: "saft", x: 0, y: d, r: 0 }),
    tilePolygon({ shape: "saft", x: d, y: 0, r: 2 }),
    tilePolygon({ shape: "saft", x: 0, y: -d, r: 0 }),
    tilePolygon({ shape: "saft", x: -d, y: 0, r: 2 }),
  ];
})();

export interface CellStyle {
  heart: Rgb;
  raw?: boolean;
  point: Rgb;
  almond: Rgb;
  saft: readonly [Rgb, Rgb];
}

export interface FieldOptions {
  cols: [number, number];
  rows: [number, number];
  style: (i: number, j: number) => CellStyle;
  /** Return false for places the setter has not reached yet. */
  laid?: (x: number, y: number, role: Role) => boolean;
  delay?: (x: number, y: number) => number;
}

export function buildField({ cols, rows, style, laid, delay }: FieldOptions): WallTile[] {
  const out: WallTile[] = [];
  const push = (verts: Vec[], role: Role, color: Rgb, cell: [number, number], raw = false) => {
    let x = 0;
    let y = 0;
    for (const v of verts) {
      x += v[0];
      y += v[1];
    }
    x /= verts.length;
    y /= verts.length;
    if (laid && !laid(x, y, role)) return;
    out.push({ verts, role, color, cell, raw, delay: delay ? delay(x, y) : 0 });
  };
  for (let j = rows[0]; j <= rows[1]; j++) {
    for (let i = cols[0]; i <= cols[1]; i++) {
      const s = style(i, j);
      const cx = i * PITCH;
      const cy = j * PITCH;
      const cell: [number, number] = [i, j];
      KHATAM_PARTS.points.forEach((p) => push(place(p, cx, cy), "point", s.point, cell));
      KHATAM_PARTS.almonds.forEach((p) => push(place(p, cx, cy), "almond", s.almond, cell));
      push(place(KHATAM_PARTS.heart, cx, cy), "heart", s.heart, cell, s.raw);
      SAFTS.forEach((p, k) => push(place(p, cx + PITCH / 2, cy + PITCH / 2), "saft", s.saft[k % 2], cell));
    }
  }
  return out;
}

/* --------------------------------------------------------------------- mesh */

/** Floats per vertex; keep in step with the attribute table of the renderer. */
export const STRIDE = 18;

const unit = (x: number, y: number): Vec => {
  const l = Math.hypot(x, y) || 1;
  return [x / l, y / l];
};

/** Moves every edge inwards by `d` (polygon must be counter-clockwise). */
export function inset(poly: readonly Vec[], d: number): Vec[] {
  const n = poly.length;
  return poly.map((c, i) => {
    const p = poly[(i - 1 + n) % n];
    const q = poly[(i + 1) % n];
    const [ax, ay] = unit(-(c[1] - p[1]), c[0] - p[0]);
    const [bx, by] = unit(-(q[1] - c[1]), q[0] - c[0]);
    const k = d / Math.max(1 + ax * bx + ay * by, 0.35);
    return [c[0] + (ax + bx) * k, c[1] + (ay + by) * k] as Vec;
  });
}

/**
 * A piece laid face down shows its mirror image, so it only fits its place if it
 * turns over around one of its own mirror axes. Returns such an axis (radians).
 */
export function flipAxis(verts: readonly Vec[], cx: number, cy: number, pick: number): number {
  const valid: number[] = [];
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 8;
    const c = Math.cos(2 * a);
    const s = Math.sin(2 * a);
    const fits = verts.every(([x, y]) => {
      const dx = x - cx;
      const dy = y - cy;
      const mx = cx + dx * c + dy * s;
      const my = cy + dx * s - dy * c;
      return verts.some((q) => Math.abs(q[0] - mx) < 1e-6 && Math.abs(q[1] - my) < 1e-6);
    });
    if (fits) valid.push(a);
  }
  return valid.length ? valid[Math.floor(pick * valid.length) % valid.length] : pick * Math.PI;
}

export interface MeshOptions {
  joint?: number;
  bevel?: number;
  height?: number;
}

export function buildMesh(
  tiles: readonly WallTile[],
  { joint = 0.05, bevel = 0.075, height = 0.06 }: MeshOptions = {},
) {
  const V: number[] = [];
  const I: number[] = [];
  let count = 0;
  for (const t of tiles) {
    let a = 0;
    t.verts.forEach(([x, y], i) => {
      const q = t.verts[(i + 1) % t.verts.length];
      a += x * q[1] - q[0] * y;
    });
    const verts = a < 0 ? [...t.verts].reverse() : t.verts;
    const n = verts.length;
    const cx = verts.reduce((s, v) => s + v[0], 0) / n;
    const cy = verts.reduce((s, v) => s + v[1], 0) / n;
    const s1 = hash(cx * 3.1, cy * 1.7);
    const s2 = hash(cx * 7.7 + 3, cy * 5.3 + 1);
    const role = t.role === "heart" ? 1 : t.role === "saft" ? 0 : 0.5;
    const axis = flipAxis(verts, cx, cy, s1);
    const put = (x: number, y: number, z: number, nx: number, ny: number, nz: number, e: number) => {
      V.push(
        x,
        y,
        z,
        nx,
        ny,
        nz,
        e,
        cx,
        cy,
        s1,
        s2,
        t.color[0],
        t.color[1],
        t.color[2],
        t.raw ? 1 : 0,
        t.delay,
        role,
        axis,
      );
      return count++;
    };
    const outer = inset(verts, joint / 2);
    // small pieces get a finer bevel, otherwise a louza is all edge and no face
    const size = Math.sqrt(Math.abs(a) / 2);
    const inner = inset(outer, Math.min(bevel, size * 0.085));
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const [ex, ey] = unit(outer[j][1] - outer[i][1], -(outer[j][0] - outer[i][0]));
      const l = Math.hypot(0.8, 0.6);
      const nx = (ex * 0.8) / l;
      const ny = (ey * 0.8) / l;
      const nz = 0.6 / l;
      const p0 = put(outer[i][0], outer[i][1], 0, nx, ny, nz, 0);
      const p1 = put(outer[j][0], outer[j][1], 0, nx, ny, nz, 0);
      const p2 = put(inner[j][0], inner[j][1], height, nx, ny, nz, 1);
      const p3 = put(inner[i][0], inner[i][1], height, nx, ny, nz, 1);
      I.push(p0, p1, p2, p0, p2, p3);
    }
    const first = count;
    inner.forEach(([x, y]) => put(x, y, height, 0, 0, 1, 1));
    for (const tri of triangulate(inner)) {
      for (const p of tri) {
        const k = inner.findIndex((q) => q[0] === p[0] && q[1] === p[1]);
        I.push(first + k);
      }
    }
  }
  return { vertices: new Float32Array(V), indices: new Uint32Array(I), count: tiles.length };
}

/** Pencil construction of a khatam: circle, two squares and the axes. */
export function draftLines(cells: readonly (readonly [number, number])[]): Float32Array {
  const out: number[] = [];
  const R = 1 + Math.SQRT2;
  for (const [i, j] of cells) {
    const cx = i * PITCH;
    const cy = j * PITCH;
    const seg = (ax: number, ay: number, bx: number, by: number) => out.push(cx + ax, cy + ay, cx + bx, cy + by);
    for (let k = 0; k < 72; k++) {
      const a = (k * Math.PI) / 36;
      const b = ((k + 1) * Math.PI) / 36;
      seg(R * Math.cos(a), R * Math.sin(a), R * Math.cos(b), R * Math.sin(b));
    }
    for (const off of [0, Math.PI / 4]) {
      for (let k = 0; k < 4; k++) {
        const a = off + (k * Math.PI) / 2;
        const b = a + Math.PI / 2;
        seg(R * Math.cos(a), R * Math.sin(a), R * Math.cos(b), R * Math.sin(b));
      }
    }
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 4;
      const L = R * 1.18;
      seg(-L * Math.cos(a), -L * Math.sin(a), L * Math.cos(a), L * Math.sin(a));
    }
  }
  return new Float32Array(out);
}
