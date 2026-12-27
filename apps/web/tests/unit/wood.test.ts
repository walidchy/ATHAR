import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { startState, type StudioChallenge } from "@/lib/studio";
import {
  apart,
  cutList,
  meantPlace,
  mortiseFaces,
  partsLeft,
  quarterTurns,
  reach,
  solids,
  tapes,
  type PartId,
  type StoolDef,
  type StoolReport,
} from "@/lib/wood";

const repo = resolve(__dirname, "../../../..");
const wood = JSON.parse(readFileSync(resolve(repo, "content/simulations/woodworking.json"), "utf8")) as {
  stool: StoolDef;
  challenges: { id: string; goal: Record<string, number> }[];
};
const golden = JSON.parse(readFileSync(resolve(repo, "content/simulations/golden/woodworking.json"), "utf8")) as {
  cases: { challenge: string; name: string; state: Record<string, unknown>; report: Record<string, unknown> }[];
};
const stool = wood.stool;
const frame = wood.challenges.find((c) => c.id === "square-frame")!.goal;

describe("the place the pointer means", () => {
  const [seat, back, leg] = ["seat", "rail-b", "leg-br"].map((id) => stool.slots.find((slot) => slot.id === id)!);

  it("is the one made for the part in hand, even under the seat", () => {
    expect(meantPlace([seat, back, leg], "rail")).toBe(back);
    expect(meantPlace([seat, back, leg], "seat")).toBe(seat);
  });

  it("is the nearest when the part goes nowhere there, so that a mistake can be tried", () => {
    expect(meantPlace([seat, back], "stretcher")).toBe(seat);
    expect(meantPlace([], "leg")).toBeUndefined();
  });
});

describe("two tapes across a frame", () => {
  it("read the same on a square frame", () => {
    expect(tapes(300, 400, 0)).toEqual([500, 500]);
  });

  it("disagree as soon as the frame leans, the long one towards the lean", () => {
    const [d1, d2] = tapes(300, 400, 12);
    expect(d1).toBeGreaterThan(500);
    expect(d2).toBeLessThan(500);
    expect(tapes(300, 400, -12)).toEqual([d2, d1]);
  });

  it("obey the parallelogram law: the sides did not change length", () => {
    for (const lean of [-60, -7.5, 0, 3, 28, 60]) {
      const [d1, d2] = tapes(300, 400, lean);
      expect(d1 * d1 + d2 * d2).toBeCloseTo(2 * (300 * 300 + 400 * 400), 6);
    }
  });

  it.each(golden.cases.filter((c) => c.challenge === "square-frame").map((c) => [c.name, c] as const))(
    "show what the engine measured: %s",
    (_, c) => {
      const lean = typeof c.state.lean === "number" ? c.state.lean : frame.startLean;
      const [d1, d2] = tapes(frame.width, frame.height, lean);
      expect(Math.round(d1 * 100) / 100).toBe(c.report.d1);
      expect(Math.round(d2 * 100) / 100).toBe(c.report.d2);
    },
  );
});

describe("the legs of the stool", () => {
  it("carry two mortises on neighbouring faces", () => {
    for (let turn = 0; turn < 4; turn++) {
      const [[ax, az], [bx, bz]] = mortiseFaces(turn);
      expect(Math.abs(ax) + Math.abs(az)).toBe(1);
      expect(Math.abs(bx) + Math.abs(bz)).toBe(1);
      expect(ax * bx + az * bz).toBe(0);
    }
    expect(mortiseFaces(4)).toEqual(mortiseFaces(0));
    expect(mortiseFaces(-1)).toEqual(mortiseFaces(3));
  });

  it("are drawn with their mortises facing inwards exactly when the engine accepts the turn", () => {
    const legs = stool.slots.filter((s) => s.part === "leg");
    expect(legs).toHaveLength(4);
    for (const leg of legs) {
      for (let turn = 0; turn < 4; turn++) {
        const faces = mortiseFaces(turn);
        const towardsRailAlongX = faces.some(([dx, dz]) => dx === -Math.sign(leg.at[0]) && dz === 0);
        const towardsRailAlongZ = faces.some(([dx, dz]) => dz === -Math.sign(leg.at[2]) && dx === 0);
        // the engine refuses a leg whose turn is not the turn of its place
        expect(towardsRailAlongX && towardsRailAlongZ, `${leg.id} turned ${turn}`).toBe(turn === leg.turn);
      }
    }
  });

  it("show both mortises as dark marks on the +x and -z faces of an unturned leg", () => {
    const [body, a, b] = solids("leg", stool);
    expect(body.tone).toBe("wood");
    expect([a.tone, b.tone]).toEqual(["dark", "dark"]);
    expect(a.at[0]).toBeGreaterThan(stool.parts.leg.size[0] / 2);
    expect(b.at[2]).toBeLessThan(-stool.parts.leg.size[2] / 2);
    // both sit at the height of the rails
    const railHeight =
      stool.slots.find((s) => s.part === "rail")!.at[1] - stool.slots.find((s) => s.part === "leg")!.at[1];
    expect(a.at[1]).toBe(railHeight);
    expect(b.at[1]).toBe(railHeight);
  });
});

describe("the other parts", () => {
  it("give a rail a tenon at each end, one third of its thickness", () => {
    const [body, left, right] = solids("rail", stool);
    const { size, tenon } = stool.parts.rail;
    expect(body.size).toEqual(size);
    expect(left.size[0]).toBe(tenon);
    expect(left.size[2]).toBeCloseTo(size[2] / 3, 9);
    expect(left.at[0]).toBe(size[0] / 2 + tenon! / 2);
    expect(right.at[0]).toBe(-left.at[0]);
  });

  it("lay a part along the side of the stool with a quarter turn", () => {
    const along = (id: string) => quarterTurns(stool.slots.find((s) => s.id === id)!);
    expect(along("rail-f")).toBe(0);
    expect(along("rail-l")).toBe(1);
    expect(along("leg-br")).toBe(2);
    expect(
      quarterTurns(
        stool.slots.find((s) => s.id === "leg-fl")!,
        3,
      ),
    ).toBe(3);
  });

  it("are all within reach of the middle of a stool drawn apart", () => {
    const { middle, radius } = reach(
      stool.slots.map((slot) => ({ slot, shift: 540 })),
      stool,
    )!;
    expect(middle[0]).toBeCloseTo(540);
    expect(middle[2]).toBeCloseTo(0);
    for (const slot of stool.slots) {
      const off = apart(slot, 1);
      const [x, y, z] = slot.at.map((v, i) => v + off[i] - middle[i]);
      expect(Math.hypot(x + 540, y, z)).toBeLessThan(radius);
    }
    expect(reach([], stool)).toBeNull();
  });

  it("stay where they are until the stool is drawn apart, then move outwards", () => {
    for (const slot of stool.slots) {
      expect(apart(slot, 0).every((v) => v === 0)).toBe(true);
      const [dx, dy, dz] = apart(slot, 1);
      if (slot.part === "seat") expect(dy).toBeGreaterThan(0);
      else {
        expect(dy).toBe(0);
        expect(Math.sign(dx)).toBe(Math.sign(slot.at[0]));
        expect(Math.sign(dz)).toBe(Math.sign(slot.at[2]));
      }
    }
  });
});

describe("the cutting list of the stool", () => {
  const list = cutList(stool);
  const row = (part: PartId) => list.rows.find((r) => r.part === part)!;

  it("has a row for each kind of part and counts eleven pieces", () => {
    expect(list.rows.map((r) => r.part)).toEqual(["leg", "rail", "stretcher", "seat"]);
    expect(list.pieces).toBe(11);
    expect(list.pieces).toBe(stool.slots.length);
  });

  it("adds both tenons to the length a joiner has to cut", () => {
    const { size, tenon } = stool.parts.rail;
    expect(row("rail").length).toBe(size[0] + 2 * tenon!);
    expect(row("rail").length - 2 * row("rail").tenon).toBe(size[0]);
    expect(row("leg").tenon).toBe(0);
    expect(row("leg").length).toBe(420);
  });

  it("reads each part as length, width, thickness whatever way it lies", () => {
    for (const r of list.rows) {
      expect(r.length).toBeGreaterThanOrEqual(r.width);
      expect(r.width).toBeGreaterThanOrEqual(r.thick);
    }
    expect([row("seat").length, row("seat").width, row("seat").thick]).toEqual([330, 330, 28]);
  });

  it("totals the finished wood", () => {
    const sum = list.rows.reduce((s, r) => s + r.count * r.length * r.width * r.thick, 0);
    expect(list.volume).toBe(sum);
    expect(list.volume / 1e6).toBeCloseTo(6.84, 2);
  });
});

describe("what is left on the floor", () => {
  it("is every part before the first move", () => {
    expect(partsLeft(stool, [])).toEqual({ leg: 4, rail: 4, stretcher: 2, seat: 1 });
  });

  it.each(golden.cases.filter((c) => c.challenge === "stool").map((c) => [c.name, c] as const))(
    "follows the engine's report: %s",
    (_, c) => {
      const report = c.report as unknown as StoolReport;
      const filled = [...report.placed, ...report.aside];
      const left = partsLeft(stool, filled);
      expect(Object.values(left).reduce((a, b) => a + b, 0)).toBe(stool.slots.length - filled.length);
      for (const n of Object.values(left)) expect(n).toBeGreaterThanOrEqual(0);
      expect(report.totalJoints).toBe(stool.joints.length);
    },
  );
});

describe("where a joinery exercise starts", () => {
  const start = (id: string) =>
    startState("woodworking", wood.challenges.find((c) => c.id === id) as unknown as StudioChallenge);

  it("starts from a gauge that is wrong, a frame that leans, a panel with no room, an empty bench", () => {
    expect(start("mark-tenon")).toEqual({ near: 3, far: 19 });
    expect(start("square-frame")).toEqual({ lean: frame.startLean, diagonal: null });
    expect(start("panel-movement")).toEqual({ cut: null, gap: 0 });
    expect(start("stool")).toEqual({ ops: [] });
  });

  it("never starts on the answer", () => {
    for (const c of golden.cases.filter((x) => x.name === "solution")) {
      expect(start(c.challenge), c.challenge).not.toEqual(c.state);
    }
  });
});
