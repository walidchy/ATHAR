import { describe, expect, it } from "vitest";
import {
  around,
  boxOf,
  closed,
  drawing,
  grainOf,
  isFlat,
  LYING,
  mouths,
  portrait,
  seen,
  shade,
  silhouette,
  SKINS,
  solid,
  STANDING,
  stood,
  turned,
  type Axis,
  type Box,
  type Drawing,
  type Mm3,
  type Stock,
  type View,
} from "@/lib/joinery";
import { corners, stocks } from "@/lib/wood";
import { stool, workOf, works } from "./joiners";

const partsOf = (name: string) => [...stocks(workOf(name)).values()];
const pieces = works.map(([name]) => name);
/** A rail of 100 with a tenon of 10 at each end, and a mortise of 10 x 10 x 5 in its front. */
const rail: Stock = {
  id: "rail",
  tone: "rail",
  at: [0, 0, 0],
  size: [100, 20, 20],
  tenons: [
    { in: "a", box: [-60, -5, -3, -50, 5, 3] },
    { in: "b", box: [50, -5, -3, 60, 5, 3] },
  ],
  cuts: [{ for: "c", box: [-5, -5, 5, 5, 5, 10] }],
};

/** The corners of the triangles of a part, three by three. */
function triangles({ position }: ReturnType<typeof solid>): [Mm3, Mm3, Mm3][] {
  const points = Array.from({ length: position.length / 3 }, (_, i) => [...position.slice(3 * i, 3 * i + 3)] as Mm3);
  return Array.from({ length: points.length / 3 }, (_, i) => points.slice(3 * i, 3 * i + 3) as [Mm3, Mm3, Mm3]);
}
const cross = ([a, b, c]: number[], [d, e, f]: number[]): Mm3 => [b * f - c * e, c * d - a * f, a * e - b * d];
const dot = (a: readonly number[], b: readonly number[]) => a.reduce((sum, v, i) => sum + v * b[i], 0);
const minus = (a: ArrayLike<number>, b: ArrayLike<number>) => [0, 1, 2].map((i) => a[i] - b[i]);

describe("a part in three dimensions", () => {
  it("has the volume of its block and its tenons, less its mortises", () => {
    const volume = triangles(solid(rail)).reduce((sum, [a, b, c]) => sum + dot(a, cross(b, c)) / 6, 0);
    expect(volume).toBeCloseTo(100 * 20 * 20 + 2 * (10 * 10 * 6) - 10 * 10 * 5, 3);
  });

  it.each(pieces)("has no hole in its skin: %s", (name) => {
    for (const part of partsOf(name)) {
      const all = triangles(solid(part));
      // the sides of a closed body look in every direction equally
      const sum = [0, 0, 0];
      for (const [a, b, c] of all) cross(minus(b, a), minus(c, a)).forEach((v, i) => (sum[i] += v));
      for (const v of sum) expect(Math.abs(v), part.id).toBeLessThan(1);
      expect(all.reduce((volume, [a, b, c]) => volume + dot(a, cross(b, c)) / 6, 0)).toBeGreaterThan(0);
    }
  });

  it("shows the fibres along it, cut fibres at its ends, and the dark of its mortise", () => {
    const { groups } = solid(rail);
    expect(groups).toHaveLength(SKINS.length);
    for (const { count } of groups) expect(count).toBeGreaterThan(0);
    const [, , hollow] = solid({ ...rail, cuts: [] }).groups;
    expect(hollow.count).toBe(0);
  });

  it("has a line wherever the wood turns, and none across a face", () => {
    const plain = { ...rail, tenons: [], cuts: [] };
    expect(solid(plain).lines).toHaveLength(12 * 6);
    // a tenon of 10 x 10 x 6 has its four long edges, and goes round once at its end and once at its shoulder
    const length = ({ lines }: ReturnType<typeof solid>) => {
      let sum = 0;
      for (let i = 0; i < lines.length; i += 6) sum += Math.hypot(...minus(lines.slice(i + 3, i + 6), lines.slice(i)));
      return sum;
    };
    expect(length(solid(plain))).toBeCloseTo(4 * (100 + 20 + 20), 3);
    expect(length(solid({ ...rail, cuts: [] }))).toBeCloseTo(4 * 140 + 2 * (4 * 10 + 2 * 32), 3);
  });
});

// ------------------------------------------------------------------ what is drawn

interface Shape {
  part: number;
  fill: string;
  points: [number, number][];
}
const shapes = ({ strokes }: Drawing): Shape[] =>
  strokes.flatMap(({ part, d, fill }) =>
    fill
      ? d
          .split("z")
          .filter(Boolean)
          .map((outline) => ({
            part,
            fill,
            points: outline
              .slice(1)
              .split("L")
              .map((pair) => pair.split(" ").map(Number) as [number, number]),
          }))
      : [],
  );

/** Whether a shape covers a point. Nothing when it is too near one of its sides to say: a drawing is in whole millimetres. */
function covers({ points }: Shape, [x, y]: readonly [number, number]): boolean | undefined {
  let inside = false;
  for (const [i, [x1, y1]] of points.entries()) {
    const [x2, y2] = points[(i + 1) % points.length];
    const [dx, dy] = [x2 - x1, y2 - y1];
    const along = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1)));
    if (Math.hypot(x - x1 - along * dx, y - y1 - along * dy) < 1.6) return undefined;
    if (y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) inside = !inside;
  }
  return inside;
}

/** What is on top at a point of the paper: `null` for the paper, nothing when it is too near a side to say. */
function painted(all: Shape[], point: readonly [number, number]): Shape | null | undefined {
  for (const shape of [...all].reverse()) {
    const inside = covers(shape, point);
    if (inside === undefined) return undefined;
    if (inside) return shape;
  }
  return null;
}

/** The same points of the paper every time, spread over a drawing. */
function* dots([x, y, width, height]: Drawing["box"], count: number): Generator<[number, number]> {
  for (let i = 1; i <= count; i++) yield [x + ((i * 0.754877666) % 1) * width, y + ((i * 0.569840291) % 1) * height];
}

/** The first wood an eye meets, found without any of the code that draws: the line of sight is cut by every block. */
function met(parts: readonly Stock[], view: View, [x, y]: readonly [number, number]) {
  const [across, down] = [0, 1].map((i) => view.map((axis) => axis[i]));
  const towards = cross(down, across);
  const start = across.map((v, i) => v * x + (down[i] * y) / dot(down, down));
  let nearest: { t: number; part: number; colour: string } | undefined;
  parts.forEach((stock, part) => {
    const enter = (box: Box): [number, Axis, number] | null => {
      let [low, high, side]: [number, number, Axis] = [-Infinity, Infinity, 0];
      for (const axis of [0, 1, 2] as const) {
        const from = start[axis] - stock.at[axis];
        low = Math.max(low, (box[axis] - from) / towards[axis]);
        const out = (box[axis + 3] - from) / towards[axis];
        if (out < high) [high, side] = [out, axis];
      }
      return low < high ? [low, side, high] : null;
    };
    const body = boxOf({ at: [0, 0, 0], size: stock.size });
    const blocks = [
      { hit: enter(body), end: false },
      ...(stock.tenons ?? []).map(({ box, out, flare }) => ({ hit: enter(box), end: !out && !flare })),
    ];
    const cuts = (stock.cuts ?? []).map(({ box, open }) => ({ hit: enter(box), open }));
    const ends = [...blocks, ...cuts].flatMap(({ hit }) => (hit ? [hit[0], hit[2]] : [])).sort((a, b) => b - a);
    for (let i = 0; i + 1 < ends.length; i++) {
      if (ends[i] - ends[i + 1] < 1e-6) continue;
      const middle = (ends[i] + ends[i + 1]) / 2;
      const holds = ({ hit }: { hit: [number, Axis, number] | null }) => hit && hit[0] < middle && middle < hit[2];
      const block = blocks.find(holds);
      if (!block || cuts.some(holds)) continue;
      if (nearest && nearest.t > ends[i]) return;
      // it leaves the wood through a side of the block, or into a joint
      const into = cuts.find(({ hit }) => hit && Math.abs(hit[0] - ends[i]) < 1e-6);
      let axis = block.hit![1];
      if (into)
        axis = ([0, 1, 2] as const).find((a) => {
          const from = start[a] - stock.at[a];
          const box = stock.cuts![cuts.indexOf(into)].box;
          return Math.abs((box[a] - from) / towards[a] - ends[i]) < 1e-6;
        })!;
      const skin = into && !into.open ? "hollow" : block.end || axis === grainOf(stock) ? "end" : "wood";
      nearest = { t: ends[i], part, colour: shade(stock.tone, skin, axis) };
      return;
    }
  });
  return nearest;
}

describe("a drawing", () => {
  // the cheeks of a dovetail lean, and the line of sight above only knows straight blocks
  const straight = pieces.filter((name) => !partsOf(name).some(({ tenons }) => tenons?.some(({ flare }) => flare)));

  it("is tried on eleven pieces of straight joints", () => {
    expect(straight).toHaveLength(11);
  });

  it.each(straight)("shows what an eye would see, whole and apart: %s", (name) => {
    const whole = partsOf(name);
    const apart = whole.map((part, i) => {
      const by = workOf(name).slots[i].apart;
      return { ...part, at: part.at.map((v, axis) => v + by[axis]) as Mm3 };
    });
    for (const parts of [whole, apart]) {
      for (const view of [STANDING, LYING]) {
        const picture = drawing(parts, view);
        const all = shapes(picture);
        let sure = 0;
        for (const dot of dots(picture.box, 260)) {
          const top = painted(all, dot);
          if (top === undefined) continue;
          const nearest = met(parts, view, dot);
          expect([top?.part, top?.fill], `${dot}`).toEqual([nearest?.part, nearest?.colour]);
          sure += 1;
        }
        expect(sure).toBeGreaterThan(90);
      }
    }
  });

  it.each(pieces)("is the same without the joints nobody can see: %s", (name) => {
    const parts = partsOf(name);
    for (const view of [STANDING, LYING]) {
      const [open, shut] = [drawing(parts, view), drawing(closed(parts), view)];
      expect(shut.box).toEqual(open.box);
      expect(shut.strokes.length).toBeLessThanOrEqual(open.strokes.length);
      const [before, after] = [shapes(open), shapes(shut)];
      for (const dot of dots(open.box, 260)) {
        const [a, b] = [painted(before, dot), painted(after, dot)];
        if (a !== undefined && b !== undefined) expect([b?.part, b?.fill], `${dot}`).toEqual([a?.part, a?.fill]);
      }
    }
  });

  it("holds all of its strokes in its box", () => {
    for (const name of pieces) {
      const { box, strokes } = portrait(partsOf(name));
      const [x, y, width, height] = box;
      for (const { d } of strokes)
        for (const [, a, b] of d.matchAll(/[ML](-?\d+) (-?\d+)/g)) {
          expect(Number(a) >= x && Number(a) <= x + width).toBe(true);
          expect(Number(b) >= y && Number(b) <= y + height).toBe(true);
        }
    }
  });

  it("is empty when there is nothing to draw", () => {
    expect(drawing([], STANDING)).toEqual({ box: [0, 0, 0, 0], strokes: [] });
  });

  it("has its light from above and its shade on the right", () => {
    const light = (axis: Axis) => parseInt(shade("rail", "wood", axis).slice(1, 3), 16);
    expect(light(1)).toBeGreaterThan(light(2));
    expect(light(2)).toBeGreaterThan(light(0));
  });
});

describe("the outline of a block", () => {
  it.each([
    ["standing", STANDING],
    ["lying", LYING],
  ])("goes round all of its corners: %s", (_, view) => {
    const box: Box = [-40, 0, -25, 60, 30, 15];
    const ring = silhouette(view, box);
    const turns = ring.map(([x, y], i) => {
      const [[x1, y1], [x2, y2]] = [ring[(i + 1) % 6], ring[(i + 2) % 6]];
      return Math.sign((x1 - x) * (y2 - y1) - (y1 - y) * (x2 - x1));
    });
    expect(new Set(turns).size, "it never turns back on itself").toBe(1);
    for (const corner of corners(box)) {
      const [x, y] = seen(view, corner);
      for (const [i, [x1, y1]] of ring.entries()) {
        const [x2, y2] = ring[(i + 1) % 6];
        expect(turns[0] * ((x2 - x1) * (y - y1) - (y2 - y1) * (x - x1))).toBeGreaterThan(-1e-6);
      }
    }
  });
});

describe("a part that is turned, or stood on its end", () => {
  const leg = stocks(stool).get("leg-fl")!;

  it("is itself again after four quarters", () => {
    expect(turned(leg, 4)).toEqual(leg);
    expect(turned(leg, -1)).toEqual(turned(leg, 3));
  });

  it("sends to the back what looked to the right", () => {
    // the front left leg has its rails on its right and behind it
    expect(mouths(leg)).toEqual([
      [1, 0],
      [0, -1],
    ]);
    expect(mouths(turned(leg, 1))).toEqual([
      [-1, 0],
      [0, -1],
    ]);
  });

  it("stands a door on its lower rail, and leaves a stool on its legs", () => {
    const door = partsOf("door-four");
    expect([isFlat(door), isFlat(partsOf("stool")), isFlat([])]).toEqual([true, false, false]);
    const [x0, y0, z0, x1, y1, z1] = around(stood(door).map(boxOf));
    expect([x1 - x0, y1 - y0, z1 - z0]).toEqual([540, 900, 30]);
    const height = (id: string) => stood(door).find((part) => part.id === id)!.at[1];
    expect(height("rail-t")).toBeGreaterThan(height("rail-b"));
  });
});

describe("parts that are home", () => {
  it("lose the tenons that nobody can see, and keep those that come through", () => {
    const tenons = (name: string) => closed(partsOf(name)).flatMap((part) => part.tenons ?? []);
    expect(tenons("stool")).toEqual([]);
    expect(tenons("trestle-table").some(({ out }) => out)).toBe(true);
  });

  it("keep them all while their neighbour is not there", () => {
    const front = partsOf("stool").filter(({ id }) => id === "rail-f" || id === "leg-fl");
    const [leg, railF] = ["leg-fl", "rail-f"].map((id) => closed(front).find((part) => part.id === id)!);
    expect(railF.tenons!.map((tenon) => tenon.in)).toEqual(["leg-fr"]);
    expect(leg.cuts!.map((cut) => cut.for)).not.toContain("rail-f");
    expect(leg.cuts!.map((cut) => cut.for)).toContain("rail-l");
  });
});
