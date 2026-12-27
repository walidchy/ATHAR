import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { area, intersectionArea, tileParts, TOL, type ShapeId, type Tile, type Vec } from "@/lib/zellige/engine";
import {
  boxOf,
  cuttingList,
  freeName,
  freeSpot,
  GLAZE_ORDER,
  panelBox,
  panelSize,
  panelSvg,
  SHAPE_ORDER,
  trayLeft,
  waitingSpot,
} from "@/lib/zellige/panel";

const repo = resolve(__dirname, "../../../..");
// The full definition, solutions included, lives in the repository and stays on the server.
const full = JSON.parse(readFileSync(resolve(repo, "content/simulations/zellige.json"), "utf8")) as {
  challenges: {
    id: string;
    frame: Vec[];
    fixed: Tile[];
    start: Tile[];
    tray: Partial<Record<ShapeId, number>>;
    solution: Tile[];
  }[];
};
const challenge = (id: string) => full.challenges.find((c) => c.id === id)!;
const ring = challenge("almond-ring");
const repair = challenge("repair-panel");
const overlap = (a: Tile, b: Tile) => intersectionArea(tileParts(a), tileParts(b));
const louza = (id: string, x = 0, y = 0): Tile => ({ id, shape: "louza", x, y, r: 0, glaze: "honey" });

describe("the tray", () => {
  it("never runs out on a bench with no supply and no starting pieces", () => {
    expect(trayLeft({}, [], [])).toBeNull();
    expect(trayLeft({}, [], [louza("a")])).toBeNull();
  });

  it("counts down as pieces reach the bench", () => {
    expect(trayLeft(ring.tray, ring.start, [])).toEqual({ louza: 8 });
    expect(trayLeft(ring.tray, ring.start, ring.solution.slice(0, 3))).toEqual({ louza: 5 });
    expect(trayLeft(ring.tray, ring.start, ring.solution)).toEqual({ louza: 0 });
  });

  it("gives back a starting piece that is taken off the bench", () => {
    const before = trayLeft(repair.tray, repair.start, repair.start)!;
    const taken = repair.start[0];
    const after = trayLeft(repair.tray, repair.start, repair.start.slice(1))!;
    expect(after[taken.shape]).toBe((before[taken.shape] ?? 0) + 1);
  });

  it("is never negative, whatever a saved draft holds", () => {
    const many = Array.from({ length: 12 }, (_, i) => louza(`x${i}`));
    expect(trayLeft(ring.tray, ring.start, many)).toEqual({ louza: 0 });
  });
});

describe("a name for a new piece", () => {
  it("is carried by none of the pieces on the bench, in whatever order they were laid", () => {
    expect(freeName([])).toBe("p1");
    expect(freeName([louza("p3"), louza("p1"), ...ring.fixed])).toBe("p4");
  });

  it("does not trip over the names of an older draft", () => {
    expect(freeName([louza("pm5x2k0"), louza("p2")])).toBe("p3");
  });
});

describe("a place for a new piece", () => {
  it("is the asked place when nothing lies there", () => {
    expect(freeSpot(louza("n"), [], [3, -2])).toEqual([3, -2]);
  });

  it("moves aside rather than land on another piece", () => {
    const there = louza("a", 1, 1);
    const [x, y] = freeSpot(louza("n"), [there], [1, 1]);
    expect([x, y]).not.toEqual([1, 1]);
    expect(overlap(louza("n", x, y), there)).toBeLessThanOrEqual(TOL.overlapArea);
  });

  it("lines eight almonds up under the frame, none on another and none on the star", () => {
    const frameFloor = boxOf(ring.frame)![1];
    const bench: Tile[] = [...ring.fixed];
    for (let i = 0; i < 8; i++) {
      const piece = louza(`w${i}`);
      const [x, y] = waitingSpot(piece, bench, ring.frame);
      const placed = { ...piece, x, y };
      expect(y).toBeLessThan(frameFloor);
      for (const other of bench) expect(overlap(placed, other)).toBeLessThanOrEqual(TOL.overlapArea);
      bench.push(placed);
    }
    expect(new Set(bench.map((t) => `${t.x.toFixed(3)}:${t.y.toFixed(3)}`)).size).toBe(bench.length);
  });
});

describe("the cutting list", () => {
  const panel = [...ring.fixed, ...ring.solution];
  const list = cuttingList(panel);

  it("counts every piece once, by shape and glaze", () => {
    expect(list.pieces).toBe(9);
    expect(list.rows.reduce((n, row) => n + row.count, 0)).toBe(9);
    expect(list.rows.map((row) => [row.shape, row.glaze, row.count])).toEqual([
      ["khatam", "cobalt", 1],
      ["louza", "honey", 8],
    ]);
  });

  it("measures a finished panel as the frame it fills", () => {
    expect(list.area).toBeCloseTo(area(ring.frame), 4);
    const [minX, minY, maxX, maxY] = boxOf(ring.frame)!;
    expect(list.width).toBeCloseTo(maxX - minX, 6);
    expect(list.height).toBeCloseTo(maxY - minY, 6);
  });

  it("lists shapes and glazes in the order the tray shows them", () => {
    const mixed = cuttingList([
      { ...louza("a"), glaze: GLAZE_ORDER[3] },
      { ...louza("b", 4), glaze: GLAZE_ORDER[0] },
      { id: "k", shape: SHAPE_ORDER[0], x: 9, y: 0, r: 0, glaze: GLAZE_ORDER[1] },
    ]);
    expect(mixed.rows.map((row) => row.shape)).toEqual([SHAPE_ORDER[0], "louza", "louza"]);
    expect(mixed.rows.slice(1).map((row) => row.glaze)).toEqual([GLAZE_ORDER[0], GLAZE_ORDER[3]]);
  });

  it("is empty for an empty bench", () => {
    expect(cuttingList([])).toEqual({ rows: [], pieces: 0, area: 0, width: 0, height: 0 });
  });
});

describe("the drawing a learner keeps", () => {
  const panel = [...ring.fixed, ...ring.solution];

  it("stands on its own: one polygon a piece, no script, nothing fetched", () => {
    const svg = panelSvg(panel);
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
    expect(svg.match(/<polygon /g)).toHaveLength(panel.length);
    expect(svg).not.toMatch(/<script|href|url\(|<image|<foreignObject/i);
    expect(svg).not.toMatch(/NaN|Infinity/);
  });

  it("is sized from the panel and its margin", () => {
    const [minX, minY, maxX, maxY] = panelBox(panel, null, 0.6);
    const svg = panelSvg(panel, { margin: 0.6, px: 50 });
    expect(svg).toContain(`width="${Math.round((maxX - minX) * 50)}"`);
    expect(svg).toContain(`height="${Math.round((maxY - minY) * 50)}"`);
  });

  it("never asks for a picture larger than it was allowed", () => {
    const small = panelSize(panel);
    expect(small.scale).toBe(120);
    const wide = panelSize([louza("a", -60, 0), louza("b", 60, 0)], 0.6, 2400);
    expect(Math.max(wide.width, wide.height)).toBeLessThanOrEqual(2400);
    expect(wide.scale).toBeLessThan(120);
  });

  it("keeps room for an empty bench", () => {
    expect(boxOf([])).toBeNull();
    expect(panelBox([], null, 1, 5)).toEqual([-6, -6, 6, 6]);
  });
});
