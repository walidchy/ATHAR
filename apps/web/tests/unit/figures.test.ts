import { describe, expect, it } from "vitest";
import { FIGURE_NAMES } from "@/components/figures";
import { LESSON_DRAWINGS } from "@/components/learn/LessonDrawing";
import {
  FRAME_ORDERS,
  OAK,
  PIECES,
  angleCounts,
  aroundPoint,
  canEnter,
  floats,
  gap,
  isPlain,
  leaning,
  movement,
  onDial,
  piece,
  plain,
  pointThreading,
  pointTreadling,
  round,
  slice,
  stepped,
  stuckAt,
  stumbled,
  tenon,
  treadled,
  twoSquares,
  walk,
  wallStars,
  type FramePart,
  type PieceId,
  type Point,
} from "@/lib/figures";

const lengths = (points: Point[]) =>
  points.map((p, i) =>
    Math.hypot(points[(i + 1) % points.length][0] - p[0], points[(i + 1) % points.length][1] - p[1]),
  );

describe("two squares on one centre", () => {
  it("makes a regular star at 45° and only there", () => {
    const star = twoSquares(45);
    expect(star.regular).toBe(true);
    expect(star.spacing).toEqual([45, 45]);
    expect(star.notches).toEqual([225, 225]);
    expect(star.edges[0]).toBeCloseTo(star.edges[1], 9);
    for (const turn of [10, 30, 44, 46, 60, 80]) {
      const other = twoSquares(turn);
      expect(other.regular).toBe(false);
      expect(Math.abs(other.edges[0] - other.edges[1])).toBeGreaterThan(0.5);
    }
  });

  it("draws the outline it measures", () => {
    for (const turn of [20, 45, 70]) {
      const { outline, edges } = twoSquares(turn);
      expect(outline).toHaveLength(16);
      const drawn = lengths(outline);
      // going round: tip → notch → tip → notch, so the lengths come as e1 e1 e2 e2
      for (let i = 0; i < 16; i++) expect(drawn[i]).toBeCloseTo(i % 4 < 2 ? edges[0] : edges[1], 6);
    }
  });

  it("keeps every tip on the corners of the squares", () => {
    const { outline } = twoSquares(45, 100);
    for (let i = 0; i < 16; i += 2) expect(Math.hypot(...outline[i])).toBeCloseTo(50 * Math.SQRT2, 9);
  });

  it("gives the edge the lesson speaks of", () => {
    // a square of side 100 turned by 45°: sixteen edges of 100·(1 − tan 22.5°)/2
    expect(round(twoSquares(45).edges[0], 2)).toBe(29.29);
  });

  it("never measures an edge below nothing, even with no turn at all", () => {
    for (const turn of [0, 90]) {
      for (const edge of twoSquares(turn).edges) expect(Object.is(edge, -0) || edge < 0).toBe(false);
    }
    expect(twoSquares(0).edges.map((edge) => round(edge, 6))).toEqual([0, 50]);
  });
});

describe("the pieces of an eight-fold wall", () => {
  it.each(Object.entries(PIECES))("%s closes on itself with one edge length", (_, angles) => {
    expect(gap(angles)).toBeLessThan(1e-9);
    const sides = lengths(walk(angles, 40));
    for (const side of sides) expect(side).toBeCloseTo(40, 9);
  });

  it("has the angles a shape of that many sides must have", () => {
    for (const angles of Object.values(PIECES))
      expect(angles.reduce((a, b) => a + b, 0)).toBe((angles.length - 2) * 180);
  });

  it("is drawn round its own middle, whatever the piece", () => {
    for (const id of Object.keys(PIECES) as PieceId[]) {
      const points = piece(id, 10);
      expect(points).toHaveLength(PIECES[id].length);
      for (const axis of [0, 1] as const) {
        const values = points.map((point) => point[axis]);
        expect(Math.min(...values) + Math.max(...values)).toBeCloseTo(0, 9);
      }
    }
  });

  it("counts the angles the lesson gives", () => {
    expect(angleCounts(PIECES.louza)).toEqual([
      [45, 2],
      [135, 2],
    ]);
    expect(angleCounts(PIECES.saft)).toEqual([
      [90, 2],
      [135, 4],
    ]);
    expect(angleCounts(PIECES.khatam)).toEqual([
      [90, 8],
      [225, 8],
    ]);
    expect(angleCounts(PIECES.octagon)).toEqual([[135, 8]]);
  });
});

describe("corners around a point", () => {
  it("closes at exactly one full turn", () => {
    expect(aroundPoint([225, 135])).toEqual({ sum: 360, left: 0, state: "closed" });
    expect(aroundPoint([225, 45, 90])).toMatchObject({ state: "closed" });
    expect(aroundPoint([90, 90, 90, 90])).toMatchObject({ state: "closed" });
    expect(aroundPoint([135, 135, 90])).toMatchObject({ state: "closed" });
  });

  it("says what is left, as in the check of the lesson", () => {
    expect(aroundPoint([45, 45, 90])).toEqual({ sum: 180, left: 180, state: "open" });
    expect(aroundPoint([])).toEqual({ sum: 0, left: 360, state: "open" });
  });

  it("says when two pieces want the same place", () => {
    expect(aroundPoint([225, 135, 45])).toEqual({ sum: 405, left: -45, state: "over" });
  });
});

describe("a wall of repeated cells", () => {
  it("completes a star wherever four cells meet", () => {
    expect(wallStars(1, 1)).toEqual({ cells: 1, hearts: 1, joined: 0 });
    expect(wallStars(3, 2)).toEqual({ cells: 6, hearts: 6, joined: 2 });
    expect(wallStars(6, 4)).toEqual({ cells: 24, hearts: 24, joined: 15 });
  });
});

describe("wood that keeps moving", () => {
  it("follows the sum of the lesson: width × rate × change", () => {
    expect(movement(300, OAK.flat, 4)).toBeCloseTo(4.2, 9);
    expect(movement(300, OAK.quarter, 4)).toBeCloseTo(2.28, 9);
    expect(movement(300, OAK.flat, -4)).toBeCloseTo(-4.2, 9);
    expect(movement(300, OAK.flat, 0)).toBe(0);
  });

  it("moves a flat-sawn board about twice as much as a quarter-sawn one", () => {
    expect(OAK.flat / OAK.quarter).toBeGreaterThan(1.7);
    expect(OAK.flat / OAK.quarter).toBeLessThan(2.1);
  });
});

describe("a tenon marked on a rail", () => {
  it("is right at a third, centred", () => {
    expect(tenon(24, 8, 16)).toMatchObject({ tongue: 8, walls: [8, 8], state: "thirds" });
    expect(tenon(24, 16, 8)).toMatchObject({ tongue: 8, walls: [8, 8], state: "thirds" });
  });

  it("names what is wrong", () => {
    expect(tenon(24, 10, 14).state).toBe("thin");
    expect(tenon(24, 4, 20).state).toBe("weakWall");
    expect(tenon(24, 6, 14).state).toBe("offCentre");
    expect(tenon(24, 7, 17).state).toBe("near");
  });

  it("always accounts for the whole thickness", () => {
    for (const [near, far] of [
      [3, 9],
      [8, 16],
      [0, 24],
      [11.5, 12.5],
    ]) {
      const { tongue, walls } = tenon(24, near, far);
      expect(tongue + walls[0] + walls[1]).toBeCloseTo(24, 9);
    }
  });
});

describe("a frame that leans", () => {
  it("has equal diagonals when it is square: 300 by 400 gives 500", () => {
    const frame = leaning(400, 300, 0);
    expect(frame.diagonals).toEqual([500, 500]);
    expect(frame.square).toBe(true);
  });

  it("has one diagonal longer as soon as it leans", () => {
    const frame = leaning(400, 300, 30);
    expect(frame.diagonals[0]).toBeGreaterThan(500);
    expect(frame.diagonals[1]).toBeLessThan(500);
    expect(frame.square).toBe(false);
    // pushed the other way, the other diagonal is the long one
    expect(leaning(400, 300, -30).diagonals).toEqual([frame.diagonals[1], frame.diagonals[0]]);
  });

  it("keeps the four sides at their length", () => {
    const sides = lengths(leaning(400, 300, 45).corners);
    expect(sides.map((side) => round(side, 6))).toEqual([400, 300, 400, 300]);
  });
});

describe("the order of hands", () => {
  it("gets stuck on the last rail when the frame is built all the way round", () => {
    expect(stuckAt(FRAME_ORDERS.round)).toBe(7);
    expect(FRAME_ORDERS.round[7]).toEqual(["rail-l"]);
  });

  it("closes when two ladders are joined by one push", () => {
    expect(stuckAt(FRAME_ORDERS.ladders)).toBeNull();
    expect(FRAME_ORDERS.ladders.flat().sort()).toEqual(FRAME_ORDERS.round.flat().sort());
  });

  it("refuses one push for joints that point two ways", () => {
    const ladder: FramePart[] = ["leg-fl", "rail-f", "leg-fr"];
    expect(canEnter(ladder, ["rail-l", "rail-r"])).toBe(true);
    expect(canEnter(ladder, ["rail-b", "rail-r"])).toBe(false);
  });

  it("refuses the side rails one after the other once both ladders stand", () => {
    const ladders: FramePart[] = ["leg-fl", "rail-f", "leg-fr", "leg-bl", "rail-b", "leg-br"];
    expect(canEnter(ladders, ["rail-l"])).toBe(true);
    expect(canEnter([...ladders, "rail-l"], ["rail-r"])).toBe(false);
  });
});

describe("cloth", () => {
  it("holds every crossing in plain weave", () => {
    const cloth = plain(6, 6);
    expect(isPlain(cloth)).toBe(true);
    expect(floats(cloth)).toEqual({ weft: 1, warp: 1 });
    cloth[2][3] = !cloth[2][3];
    expect(isPlain(cloth)).toBe(false);
    expect(floats(cloth).weft + floats(cloth).warp).toBeGreaterThan(2);
  });

  it("draws stripes at step 0 and a diagonal at step 1", () => {
    const stripes = stepped(8, 6, 0);
    expect(stripes.every((row) => row.join() === stripes[0].join())).toBe(true);
    // nothing holds the lifted threads down: they float over every pick
    expect(floats(stripes).warp).toBe(6);
    const twill = stepped(8, 8, 1);
    expect(floats(twill)).toEqual({ weft: 2, warp: 2 });
    for (let r = 1; r < 8; r++) for (let c = 1; c < 8; c++) expect(twill[r][c]).toBe(twill[r - 1][c - 1]);
    // step 3 walks the other way
    const left = stepped(8, 8, 3);
    for (let r = 1; r < 8; r++) for (let c = 0; c < 7; c++) expect(left[r][c]).toBe(left[r - 1][c + 1]);
  });

  it("weaves the same cloth from treadles as from a step", () => {
    expect(treadled(8, [0, 1, 2, 3, 0, 1])).toEqual(stepped(8, 6, 1));
  });

  it("shows a pick woven twice as a float of three, at that row", () => {
    for (const wrong of [2, 5, 8]) {
      const treadles = stumbled(10, wrong);
      expect(treadles[wrong]).toBe(treadles[wrong - 1]);
      const cloth = treadled(12, treadles);
      expect(cloth[wrong]).toEqual(cloth[wrong - 1]);
      expect(floats(cloth).warp).toBe(3);
      // every other pick differs from the one before it
      for (let r = 1; r < 10; r++) if (r !== wrong) expect(cloth[r]).not.toEqual(cloth[r - 1]);
    }
  });

  it("threads there and back", () => {
    expect(pointThreading(13)).toEqual([0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 2, 1, 0]);
  });

  it("turns the treadles once for a point, twice for a lozenge", () => {
    expect(pointTreadling(9, 4, false)).toEqual([0, 1, 2, 3, 0, 3, 2, 1, 0]);
    expect(pointTreadling(12, 3, true)).toEqual([0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 0, 1]);
    // the pick at the turn is woven once, unless it is asked for twice
    expect(pointTreadling(8, 3, false, true)).toEqual([0, 1, 2, 3, 3, 2, 1, 0]);
  });

  it("mirrors the cloth about the turning pick", () => {
    const threading = pointThreading(13);
    const cloth = treadled(13, pointTreadling(9, 4, false), threading);
    for (let d = 1; d <= 4; d++) expect(cloth[4 + d]).toEqual(cloth[4 - d]);
    // and about the middle thread, because the threading turns too
    for (const row of cloth) for (let c = 0; c < 6; c++) expect(row[6 + (6 - c)]).toBe(row[c]);
  });
});

describe("a slice of a dial", () => {
  it("starts at the top and goes round clockwise", () => {
    expect(onDial(10, 0)).toEqual([0, -10]);
    expect(onDial(10, 90)).toEqual([10, 0]);
    expect(slice(10, 0, 90)).toBe("M0,0 L0,-10 A10,10 0 0 1 10,0 Z");
  });

  it("takes the long way round past half a turn", () => {
    expect(slice(10, 0, 225)).toContain(" 0 1 1 ");
  });
});

describe("the small drawing of a lesson", () => {
  it("exists for every figure a lesson can name", () => {
    expect(Object.keys(LESSON_DRAWINGS).sort()).toEqual([...FIGURE_NAMES].sort());
  });
});
