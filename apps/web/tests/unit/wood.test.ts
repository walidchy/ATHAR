import { describe, expect, it } from "vitest";
import { around, boxOf, grainOf, mouths, type Mm3 } from "@/lib/joinery";
import { startState, type StudioChallenge } from "@/lib/studio";
import {
  benches,
  corners,
  cutList,
  held,
  meantPlace,
  moved,
  partsLeft,
  reach,
  standBack,
  stocks,
  tapes,
  type Report,
  type Slot,
  type Work,
} from "@/lib/wood";
import { read, shop, stool, workOf, works } from "./joiners";

const golden = read<{
  cases: { challenge: string; name: string; state: Record<string, unknown>; report: Record<string, unknown> }[];
}>("golden/woodworking.json");
const frame = shop.challenges.find((one) => one.id === "square-frame")!.goal;
const place = (work: Work, id: string): Slot => work.slots.find((slot) => slot.id === id)!;

describe("the place the pointer means", () => {
  const [seat, back, leg] = ["seat", "rail-b", "leg-br"].map((id) => place(stool, id));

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

describe("the part in hand", () => {
  it("opens its joints towards its neighbours exactly when the engine accepts the turn", () => {
    let turning = 0;
    for (const [name, work] of works) {
      const wood = stocks(work);
      for (const slot of work.slots.filter((one) => work.parts[one.part].turns)) {
        const right = mouths(wood.get(slot.id)!).map(String).sort();
        for (let turn = 0; turn < 4; turn++) {
          const open = mouths(held(work, slot.part, slot, turn))
            .map(String)
            .sort();
          expect(open.join() === right.join(), `${name}: ${slot.id} turned ${turn}`).toBe(turn === slot.turn);
          turning += 1;
        }
      }
    }
    // the legs of the stool, the posts of the chest, and the four legs of the chair
    expect(turning).toBe(12 * 4);
  });

  it("keeps its own size where it does not belong", () => {
    const seat = place(stool, "seat");
    const rail = held(stool, "rail", seat);
    expect(rail.at).toEqual(seat.at);
    expect(rail.size).toEqual(place(stool, "rail-f").size);
  });

  it("lies the way of the place it is tried in, when it lies that way somewhere", () => {
    const [across, along] = [place(stool, "rail-f"), place(stool, "rail-l")];
    expect([grainOf(across), grainOf(along)]).toEqual([0, 2]);
    expect(grainOf(held(stool, "rail", place(stool, "str-f")))).toBe(0);
    expect(held(stool, "rail", along).size).toEqual(along.size);
  });
});

describe("the two benches", () => {
  it.each(works)("hold the %s and stand clear of each other", (_, work) => {
    const { slab, side, height, low } = benches(work);
    const box = around(work.slots.map(boxOf));
    expect(slab[0]).toBeGreaterThan(box[3] - box[0]);
    expect(slab[1]).toBeGreaterThan(box[5] - box[2]);
    expect(height).toBeCloseTo(box[4] - box[1]);
    expect(low).toBe(height < 0.3 * Math.max(box[3] - box[0], box[5] - box[2]));
    expect(Math.abs(side[0]) > slab[0] || Math.abs(side[2]) > slab[1]).toBe(true);
  });

  it("stand side by side, or one behind the other when a beam leaves no room", () => {
    expect(benches(stool).side).toEqual([540, 0, 0]);
    expect(benches(workOf("beam")).side[0]).toBe(0);
    expect(benches(workOf("beam")).side[2]).toBeLessThan(0);
  });
});

describe("an eye that steps back", () => {
  const from: Mm3 = [0.48, 0.6, 0.64];
  const half = Math.tan((16 * Math.PI) / 180);
  const points = works.flatMap(([, work]) => corners(around(work.slots.map(boxOf))));

  /** How far from the middle of the picture a point falls: 1 is its edge. */
  const seen = (point: Mm3, aim: Mm3, distance: number, aspect: number) => {
    const eye = from.map((v, i) => aim[i] + v * distance);
    const flat = Math.hypot(from[0], from[2]);
    const right = [from[2] / flat, 0, -from[0] / flat];
    const up = [from[1] * right[2], from[2] * right[0] - from[0] * right[2], -from[1] * right[0]];
    const to = point.map((v, i) => v - eye[i]);
    const [x, y, z] = [right, up, from].map((axis) => axis.reduce((sum, v, i) => sum + v * to[i], 0));
    return Math.max(Math.abs(x) / (-z * half * aspect), Math.abs(y) / (-z * half));
  };

  it.each([0.6, 1, 1.9])("sees every corner, and not from further than it has to, in a picture of %s", (aspect) => {
    const aim: Mm3 = [40, 180, -25];
    const distance = standBack(points, aim, from, half, aspect);
    const worst = Math.max(...points.map((point) => seen(point, aim, distance, aspect)));
    expect(worst).toBeCloseTo(1, 6);
  });
});

describe("a piece drawn apart", () => {
  it.each(works)("is all within reach of its middle: %s", (_, work) => {
    const shift: Mm3 = [540, 0, 0];
    const { middle, radius } = reach(work.slots.map((slot) => ({ slot, shift })))!;
    for (const slot of work.slots)
      for (const corner of corners(moved(moved(boxOf(slot), slot.apart), shift)))
        expect(Math.hypot(...corner.map((v, i) => v - middle[i]))).toBeLessThanOrEqual(radius + 1e-6);
  });

  it("has no middle before it has a part", () => {
    expect(reach([])).toBeNull();
  });

  it("has every part of the stool going outwards, and its seat up", () => {
    for (const slot of stool.slots) {
      const [dx, dy, dz] = slot.apart;
      if (slot.part === "seat") expect(dy).toBeGreaterThan(0);
      else {
        expect(dy).toBe(0);
        expect([Math.sign(dx), Math.sign(dz)]).toEqual([Math.sign(slot.at[0]), Math.sign(slot.at[2])]);
      }
    }
  });
});

describe("a cutting list", () => {
  it.each(works)("counts every part of the %s, tenons included", (_, work) => {
    const { rows, pieces } = cutList(work);
    expect(pieces).toBe(work.slots.length);
    for (const row of rows) {
      expect(row.length).toBeGreaterThanOrEqual(row.width);
      expect(row.width).toBeGreaterThanOrEqual(row.thick);
      for (const slot of work.slots.filter((one) => one.part === row.part)) {
        const tenons = (slot.tenons ?? []).filter(({ peg }) => !peg).map(({ box }) => box);
        const own = around([boxOf({ at: [0, 0, 0], size: slot.size }), ...tenons]);
        const measures = [0, 1, 2].map((i) => Math.round(own[i + 3] - own[i])).sort((a, b) => b - a);
        expect(measures, slot.id).toEqual([row.length, row.width, row.thick]);
      }
    }
  });

  it("has a row for each kind of part of the stool, and its finished wood", () => {
    const { rows, volume } = cutList(stool);
    expect(rows.map(({ part, count }) => [part, count])).toEqual([
      ["leg", 4],
      ["rail", 4],
      ["stretcher", 2],
      ["seat", 1],
    ]);
    expect(rows.map(({ tenon }) => tenon)).toEqual([0, 24, 24, 0]);
    expect(volume / 1e6).toBeCloseTo(6.84, 2);
  });
});

describe("what is left on the floor", () => {
  it("is every part before the first move", () => {
    expect(partsLeft(stool, [])).toEqual({ leg: 4, rail: 4, stretcher: 2, seat: 1 });
  });

  it.each(golden.cases.filter((c) => c.challenge === "stool").map((c) => [c.name, c] as const))(
    "follows the engine's report: %s",
    (_, c) => {
      const report = c.report as unknown as Report;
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
    startState("woodworking", shop.challenges.find((one) => one.id === id) as unknown as StudioChallenge);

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
