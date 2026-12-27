/**
 * The mark of ATHAR, as pieces of zellige: a star cut in two, one half glazed, the other still raw clay, held by a
 * point of saffron. The raw half is an ordinary glazed piece laid face down.
 */
import type { WallTile } from "@/lib/wall/pattern";
import { star } from "../theme";
import { lit } from "./fields";

type P = readonly [number, number];
const half = (side: 1 | -1, gap: number): P[] => {
  // the star of the pattern, cut along the diagonal that rises to the right
  const away = (p: P) => (side * (p[1] - p[0])) / Math.SQRT2;
  const whole = star(1).map(([x, y]) => [x, -y] as const);
  const out: P[] = [];
  whole.forEach((p, i) => {
    const q = whole[(i + 1) % whole.length];
    const [dp, dq] = [away(p) - gap, away(q) - gap];
    if (dp >= 0) out.push(p);
    if (dp >= 0 !== dq >= 0) {
      const t = dp / (dp - dq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  });
  return out;
};

const centre = (shape: readonly P[]): P => [
  shape.reduce((sum, p) => sum + p[0], 0) / shape.length,
  shape.reduce((sum, p) => sum + p[1], 0) / shape.length,
];

const piece = (shape: readonly P[], colour: Parameters<typeof lit>[0], size: number): WallTile => ({
  verts: shape.map(([x, y]) => [x * size, y * size]),
  color: lit(colour),
  raw: false,
  role: "free",
  cell: [0, 0],
  delay: 0,
});

/** The three pieces, each around its own middle, and where that middle belongs in a mark of this radius. */
export function mark(radius: number) {
  const round = Array.from({ length: 28 }, (_, k) => {
    const a = (k * Math.PI) / 14;
    return [Math.cos(a), Math.sin(a)] as const;
  });
  const made = (["raw", "glazed"] as const).map((name) => {
    const shape = half(name === "raw" ? 1 : -1, 1.1 / 21);
    const [x, y] = centre(shape);
    const own = shape.map((p) => [p[0] - x, p[1] - y] as const);
    return { name, tile: piece(own, "emerald", radius), at: [x * radius, y * radius] as const };
  });
  return [...made, { name: "point" as const, tile: piece(round, "saffron", (radius * 3.4) / 21), at: [0, 0] as const }];
}
