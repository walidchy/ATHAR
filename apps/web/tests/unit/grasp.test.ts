import { describe, expect, it } from "vitest";
import { drawnHand } from "@/lib/hands/demo";
import { between, boxOf, EMPTY, followed, grasped, onBench, type Deed, type Grasp } from "@/lib/hands/grasp";
import type { Spot } from "@/lib/hands/hand";

const RATIO = 4 / 3;
/** The time between two pictures on an ordinary laptop. */
const EACH = 80;

interface Pose {
  x?: number;
  y?: number;
  tilt?: number;
  pinch?: number;
  palm?: number;
}
const hand = ({ x = 0.6, y = 0.5, tilt = 0, pinch = 0, palm = 0.16 }: Pose) => drawnHand({ x, y, tilt }, palm, pinch);
/** How far the fingers close for a given gap between the tips, in palms. */
const closing = (gap: number) => {
  let [low, high] = [0, 1];
  for (let i = 0; i < 40; i++) {
    const pinch = (low + high) / 2;
    const { spots, palm } = hand({ pinch });
    if (Math.hypot(spots[4][0] - spots[8][0], spots[4][1] - spots[8][1]) / palm > gap) low = pinch;
    else high = pinch;
  }
  return low;
};

/** Shows the poses one after the other, and gives back what the hand was seen doing. */
function shown(poses: Pose[], each = EACH): Deed[] {
  let state: Grasp = EMPTY;
  return poses.map((pose, i) => {
    const { now, deed } = grasped(state, hand(pose), i * each);
    state = now;
    return deed;
  });
}
const names = (deeds: Deed[]) => deeds.map((deed) => deed.name);
const [open, shut] = [{ pinch: 0 }, { pinch: 1 }];
const last = (deeds: Deed[]) => deeds.at(-1)!;

describe("a hand at a bench", () => {
  it("only points while it is at rest, however it trembles", () => {
    const rest = Array.from({ length: 60 }, (_, i) => ({ pinch: closing(0.41 + 0.09 * Math.sin(i * 2.3)) }));
    expect(new Set(names(shown(rest)))).toEqual(new Set(["points"]));
  });

  it("takes what it pointed at before its fingers began to close", () => {
    const closes = [0, 0, 0, 0.4, 0.8, 1, 1].map((pinch) => ({ pinch }));
    const deeds = shown(closes);
    const taken = deeds.find((deed) => deed.name === "takes")!;
    expect(names(deeds).filter((name) => name === "takes")).toHaveLength(1);
    const pointed = between(hand(open));
    expect(taken.name === "takes" && taken.aimed).toMatchObject({ at: 2 * EACH, spot: pointed });
    // the place between the tips has moved by itself meanwhile
    expect(Math.hypot(taken.spot[0] - pointed[0], taken.spot[1] - pointed[1])).toBeGreaterThan(0.02);
  });

  it("does not take twice while it stays closed, nor when it comes in closed", () => {
    expect(names(shown([open, open, shut, shut, shut, shut]))).toEqual([
      "points",
      "points",
      "takes",
      "carries",
      "carries",
      "carries",
    ]);
    expect(names(shown([shut, shut, shut]))).toEqual(["points", "points", "points"]);
    expect(names(shown([shut, shut, open, shut]))).toEqual(["points", "points", "points", "takes"]);
  });

  it("holds on when a picture or two are misread", () => {
    expect(names(shown([open, shut, shut, open, shut, open, open, shut, shut]))).not.toContain("leaves");
    // and a half closed hand still holds
    const half = { pinch: closing(0.4) };
    expect(names(shown([open, shut, half, half, half]))).not.toContain("leaves");
  });

  it("leaves the piece where it was before its fingers began to open", () => {
    // it was still on its way a moment ago
    const carries = [0.5, 0.55, 0.6, 0.62].map((x) => ({ x, pinch: 1 }));
    const poses = [0.6, 0.3, 0, 0, 0].map((pinch) => ({ x: 0.62, pinch }));
    const deeds = shown([open, shut, ...carries, ...poses]);
    const left = deeds.find((deed) => deed.name === "leaves")!;
    expect(left.laid.turned).toBe(0);
    between(hand(carries.at(-1)!)).forEach((value, axis) => expect(left.laid.spot[axis]).toBeCloseTo(value, 6));
    expect(names(deeds).slice(deeds.indexOf(left) + 1)).toEqual(["points"]);
  });

  it("keeps the piece where it is while its fingers may be opening", () => {
    const there = { x: 0.62, pinch: 1 };
    // the palm of an opening hand is read somewhere else, and so is one of a picture misread
    const opening = [0.3, 0, 0].map((pinch, i) => ({ x: 0.62 + 0.02 * (i + 1), y: 0.53, pinch }));
    const deeds = shown([open, shut, there, there, ...opening]);
    const [held, ...then] = deeds.slice(3).map((deed) => deed.spot);
    for (const spot of then.slice(0, -1)) expect(spot).toEqual(held);
    const left = last(deeds);
    expect(left.name === "leaves" && left.laid.spot).toEqual(held);
    // and it goes on from where the hand is when the fingers were closed after all
    const on = shown([open, shut, there, there, opening[1], { ...there, x: 0.7 }]);
    expect(on.at(-2)!.spot).toEqual(held);
    expect(last(on).spot[0]).toBeGreaterThan(held[0] + 0.05);
  });

  it("lays it where the hand has come to, however the closed fingers were read on the way", () => {
    // a closed hand is read with its tips anywhere from touching to a third of a palm apart
    const gaps = [0.08, 0.31, 0.12, 0.34, 0.27, 0.36];
    const carries = gaps.map((gap, i) => ({ x: 0.5 + 0.03 * i, pinch: closing(gap) }));
    const end = carries.at(-1)!;
    const deeds = shown([open, shut, ...carries, ...[0.3, 0, 0, 0].map((pinch) => ({ ...end, pinch }))]);
    const left = deeds.find((deed) => deed.name === "leaves")!;
    expect(left.name === "leaves" && left.laid.at).toBe((1 + carries.length) * EACH);
  });

  it("does all of it on a device that reads three pictures a second", () => {
    const deeds = names(shown([open, open, shut, shut, shut, open, open, open], 330));
    expect(deeds).toEqual(["points", "points", "takes", "carries", "carries", "carries", "leaves", "points"]);
  });
});

describe("the turning of a piece", () => {
  const leaning = (degrees: number[], more: (i: number) => Pose = () => ({})) =>
    shown([open, shut, ...degrees.map((d, i) => ({ pinch: 1, tilt: (d * Math.PI) / 180, ...more(i) }))]);
  const turned = (deed: Deed) => (deed.name === "carries" ? deed.turned : NaN);

  it("goes by eighths, clockwise with a hand that leans to the right", () => {
    expect(turned(last(leaning([10, 20])))).toBe(0);
    expect(turned(last(leaning([12, 32])))).toBe(1);
    expect(turned(last(leaning([12, 32, 52])))).toBe(2);
    expect(turned(last(leaning([-12, -32])))).toBe(-1);
    expect(turned(last(leaning([12, 32, 52, 30, 0])))).toBe(0);
  });

  it("does not tremble between two of them", () => {
    for (const middle of [20, 25, 40, 45]) {
      const steps = leaning([10, middle + 6, ...Array.from({ length: 30 }, (_, i) => middle + 3 * Math.sin(i * 1.7))]);
      expect(new Set(steps.slice(8).map(turned)).size).toBe(1);
    }
  });

  it("is kept when the hand comes upright again as its fingers open", () => {
    const lean = (degrees: number, pinch = 1) => ({ tilt: (degrees * Math.PI) / 180, pinch });
    const opens = [20, 6, 2, 0].map((degrees) => lean(degrees, 0));
    const deeds = shown([open, shut, lean(16), lean(34), lean(34), ...opens]);
    expect(deeds.find((deed) => deed.name === "leaves")).toMatchObject({ laid: { turned: 1 } });
  });

  // how far the hand leans, in degrees, and how far apart its tips are, from one picture to the next as they open
  // prettier-ignore
  const OPENINGS = [
    ["thirty pictures a second", 33, [[27, 0.12], [24, 0.13], [19, 0.16], [14, 0.22], [9, 0.33], [4, 0.48], [1, 0.66], [0, 0.8], [0, 0.86]]],
    ["a dozen pictures a second", 80, [[19, 0.16], [6, 0.45], [0, 0.8], [0, 0.86], [0, 0.86]]],
    ["three pictures a second", 330, [[12, 0.3], [0, 0.86], [0, 0.86]]],
  ] as const;
  it.each(OPENINGS)(
    "is kept when the hand begins to come upright before its fingers are seen to open, at %s",
    (_, each, opening) => {
      const lean = (degrees: number, gap: number) => ({ tilt: (degrees * Math.PI) / 180, pinch: closing(gap) });
      // it leans just far enough for an eighth of a turn, and holds it for a second
      const held = Array<Pose>(Math.ceil(1000 / each)).fill(lean(28, 0.12));
      const deeds = shown([open, shut, lean(16, 0.12), ...held, ...opening.map(([d, gap]) => lean(d, gap))], each);
      expect(turned(deeds[2 + held.length])).toBe(1);
      expect(deeds.find((deed) => deed.name === "leaves")).toMatchObject({ laid: { turned: 1 } });
    },
  );

  it("is taken back by a hand that comes upright and holds on", () => {
    const lean = (degrees: number) => ({ tilt: (degrees * Math.PI) / 180, pinch: 1 });
    const back = Array<Pose>(8).fill(lean(4));
    const deeds = shown([open, shut, lean(16), lean(34), lean(34), lean(18), ...back, ...Array<Pose>(4).fill(open)]);
    expect(deeds.find((deed) => deed.name === "leaves")).toMatchObject({ laid: { turned: 0 } });
  });

  describe("by an arm that has carried the piece from one side to the other", () => {
    const across = Array.from({ length: 24 }, (_, i) => 0.28 + (0.62 * i) / 23);
    const [first, end] = [across[0], across.at(-1)!];
    /** with the elbow on the table, five palms below, the hand leans as it goes; with the arm going along, it does not */
    const arms = {
      "with the elbow on the table": (palm: number) => (x: number) => Math.asin((x - 0.59) / (5 * palm)),
      "going along": () => () => 0,
    };
    const hands = { "near the camera": 0.16, "far from it": 0.11 };
    const cases = Object.entries(arms).flatMap(([arm, leans]) =>
      Object.entries(hands).map(([where, palm]) => [`${arm}, ${where}`, leans(palm), palm] as const),
    );
    it.each(cases)("%s", (_, tilt, palm) => {
      const goes = (then: number[] = []) =>
        shown([
          { x: first, tilt: tilt(first), palm },
          { x: first, tilt: tilt(first), palm, pinch: 1 },
          ...across.map((x) => ({ x, tilt: tilt(x), palm, pinch: 1 })),
          ...Array(5).fill({ x: end, tilt: tilt(end), palm, pinch: 1 }),
          ...then.map((degrees) => ({ x: end, tilt: tilt(end) + (degrees * Math.PI) / 180, palm, pinch: 1 })),
        ]).slice(2);
      for (const deed of goes()) expect(turned(deed)).toBe(0);
      // and where it has arrived, it turns its piece as it would have before
      for (const way of [1, -1])
        for (const [degrees, steps] of [
          [20, 0],
          [34, 1],
          [54, 2],
        ])
          // prettier-ignore
          expect(turned(last(goes([12 * way, 24 * way, degrees * way])))).toBe(steps * way || 0);
    });

    it("keeps the turn it was given before it left, however the hand is held on the way", () => {
      const lean = (degrees: number) => (degrees * Math.PI) / 180;
      const given = [open, shut, { pinch: 1, tilt: lean(16) }, { pinch: 1, tilt: lean(34) }];
      // it comes upright again as it goes
      const away = Array.from({ length: 12 }, (_, i) => ({ x: 0.57 - 0.03 * i, tilt: lean(34 - 3 * i), pinch: 1 }));
      const deeds = shown([...given, ...away, ...Array(5).fill(away.at(-1))]);
      expect(new Set(deeds.slice(3).map(turned))).toEqual(new Set([1]));
    });
  });
});

describe("the bench under the hand", () => {
  it("is reached from edge to edge with the whole hand in the picture", () => {
    for (const ratio of [4 / 3, 16 / 9, 3 / 4]) {
      const box = boxOf(ratio);
      expect(onBench([box.x, box.y], ratio)).toEqual([0, 0]);
      const [u, v] = onBench([box.x + box.width, box.y + box.height], ratio);
      expect([u, v]).toEqual([expect.closeTo(1, 9), expect.closeTo(1, 9)]);
      expect(onBench([-1, 2], ratio)).toEqual([0, 1]);
    }
    // with thumb and index at the lowest place, the wrist is still seen; at the highest, the longest finger is
    const box = boxOf(RATIO);
    const held = hand(shut);
    const [, y] = between(held);
    const down = box.y + box.height - y;
    expect(Math.max(...held.spots.map((spot) => spot[1])) + down).toBeLessThan(1);
    expect(Math.min(...held.spots.map((spot) => spot[1])) + box.y - y).toBeGreaterThan(0);
  });

  it("is followed without the trembling, and without delay when the hand goes far", () => {
    const frame = 1000 / 60;
    let place: Spot = [400, 300];
    let most = 0;
    for (let i = 0; i < 240; i++) {
      // a hand held still, read a dozen times a second, six pixels off on either side
      const read = Math.floor((i * frame) / EACH);
      place = followed(place, [400 + (read % 2 ? 6 : -6), 300], frame);
      if (i > 60) most = Math.max(most, Math.abs(place[0] - 400));
    }
    expect(most).toBeLessThan(2.5);
    place = [0, 0];
    for (let ms = 0; ms < 150; ms += frame) place = followed(place, [500, 0], frame);
    expect(500 - place[0]).toBeLessThan(30);
  });
});
