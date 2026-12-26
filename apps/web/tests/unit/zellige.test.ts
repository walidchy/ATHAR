import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  analyse,
  area,
  convexParts,
  SHAPES,
  snap,
  tilePolygon,
  validate,
  type Challenge,
  type Tile,
} from "@/lib/zellige/engine";

const repo = resolve(__dirname, "../../../..");
// The full definition, solutions included, lives in the repository and stays on the server.
const full = JSON.parse(readFileSync(resolve(repo, "content/simulations/zellige.json"), "utf8")) as {
  challenges: (Challenge & { solution: Tile[] })[];
} & Record<string, unknown>;
const CHALLENGES = full.challenges;
const challengeById = (id: string) => CHALLENGES.find((c) => c.id === id);
const golden = JSON.parse(readFileSync(resolve(repo, "content/simulations/golden/zellige.json"), "utf8")) as {
  cases: {
    challenge: string;
    name: string;
    tiles: Tile[];
    score: number;
    passed: boolean;
    covered: number;
    overlapArea: number;
    holes: number;
    components: number;
    symmetry: unknown;
  }[];
};

describe("shared content", () => {
  const web = JSON.parse(readFileSync(resolve(__dirname, "../../src/content/zellige.json"), "utf8")) as Record<
    string,
    unknown
  >;
  it("ships the same pieces and tolerances as the API", () => {
    for (const key of ["version", "unit", "tolerances", "shapes", "glazes"]) expect(web[key]).toEqual(full[key]);
  });
  it("never ships a challenge or its solution to the browser", () => {
    expect(Object.keys(web).sort()).toEqual(["glazes", "shapes", "tolerances", "unit", "version"]);
    expect(JSON.stringify(web)).not.toContain("solution");
  });
});

describe("piece geometry", () => {
  it("draws the khatam from two squares: 16 equal edges, inner/outer radius 0.7654", () => {
    const v = SHAPES.khatam.vertices;
    v.forEach((p, i) => {
      const q = v[(i + 1) % v.length];
      expect(Math.hypot(p[0] - q[0], p[1] - q[1])).toBeCloseTo(1, 10);
    });
    expect(Math.hypot(...v[1]) / Math.hypot(...v[0])).toBeCloseTo(0.76536686, 7);
  });
  it("keeps the area when a piece is cut into convex parts", () => {
    for (const s of Object.values(SHAPES))
      expect(convexParts(s.vertices).reduce((t, p) => t + area(p), 0)).toBeCloseTo(area(s.vertices), 9);
  });
});

describe("parity with the Python engine", () => {
  it.each(golden.cases.map((c) => [`${c.challenge} / ${c.name}`, c] as const))("%s", (_, c) => {
    const v = validate(challengeById(c.challenge)!, c.tiles);
    expect(v.score).toBeCloseTo(c.score, 1);
    expect(v.passed).toBe(c.passed);
    expect(v.report.covered!).toBeCloseTo(c.covered, 5);
    expect(v.report.overlapArea).toBeCloseTo(c.overlapArea, 5);
    expect(v.report.holes).toBe(c.holes);
    expect(v.report.components).toBe(c.components);
    expect(v.report.symmetry).toEqual(c.symmetry);
  });
});

describe("snapping", () => {
  const framed = CHALLENGES.filter((c) => c.frame && c.solution.length);
  it.each(framed.map((c) => [c.id, c] as const))("%s can be built by dropping pieces roughly in place", (_, ch) => {
    // Drop each piece 0.2 edges off and let the bench pull it home.
    const bench: Tile[] = ch.fixed.map((t) => ({ ...t, fixed: true }));
    const queue = [...ch.solution];
    let guard = 0;
    while (queue.length && guard++ < 200) {
      const goal = queue.shift()!;
      const s = snap({ ...goal, x: goal.x + 0.14, y: goal.y - 0.12 }, bench, ch.frame);
      if (!s || Math.hypot(s.x - goal.x, s.y - goal.y) > 1e-6) {
        queue.push(goal);
        continue;
      }
      bench.push({ ...goal, x: s.x, y: s.y });
    }
    expect(queue).toHaveLength(0);
    expect(validate(ch, bench).score).toBe(100);
  });
  it("turns a piece only when asked to", () => {
    const ch = challengeById("almond-ring")!;
    const goal = ch.solution[0];
    const wrong = { ...goal, r: (goal.r + 1) % 8 };
    const bench = ch.fixed;
    const turned = snap(wrong, bench, ch.frame, { rotate: true })!;
    expect(area(tilePolygon({ ...wrong, ...turned }))).toBeCloseTo(Math.SQRT1_2, 9);
    expect(analyse([...bench, { ...wrong, x: turned.x, y: turned.y, r: turned.r }], ch.frame).overlaps).toHaveLength(0);
  });
});
