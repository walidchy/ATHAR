import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { report, type Asked, type Point } from "@/lib/gesture";
import { CameraTrouble, openCamera } from "@/lib/hands/camera";
import { DRAWN, drawnHand, paceOf, pathOf, placeAt, stagesOf } from "@/lib/hands/demo";
import { handOf, middleOf, pointOf, type Mark } from "@/lib/hands/hand";
import { openReader, type Told } from "@/lib/hands/reader";
import { looked, opened } from "@/lib/hands/sight";

const web = resolve(__dirname, "../..");
const { challenges } = JSON.parse(readFileSync(resolve(web, "../../content/simulations/gesture.json"), "utf8")) as {
  challenges: { id: string; gesture: Asked }[];
};

/** A flat hand of twenty centimetres, turned by `angle` around the arm, then seen by a camera that is far enough. */
function seen(angle: number, { x = 0.5, y = 0.5, scale = 2 } = {}) {
  const flat = drawnHand({ x: 0, y: 0, tilt: 0 }, 0.09).spots;
  const metres = flat.map(([a, b]): Mark => ({ x: a * Math.cos(angle), y: b, z: a * Math.sin(angle) + b * 0.1 }));
  return { metres, marks: metres.map((m): Mark => ({ x: x + (m.x * scale) / (4 / 3), y: y + m.y * scale, z: 0 })) };
}

describe("a hand, from what the reader finds", () => {
  it("is shown as in a mirror, in heights of the picture", () => {
    const { marks, metres } = seen(0, { x: 0.25 });
    const [x, y] = middleOf(handOf(marks, metres, 4 / 3));
    // a quarter from the left of the camera's picture is a quarter from the right of the learner's
    expect(x).toBeCloseTo(0.75 * (4 / 3), 1);
    expect(y).toBeCloseTo(0.5, 1);
  });

  it("has a palm of the same length whichever way it is turned", () => {
    const palm = (angle: number) => {
      const { marks, metres } = seen(angle);
      return handOf(marks, metres, 4 / 3).palm;
    };
    for (const angle of [0.4, 0.9, 1.3, -0.8]) expect(palm(angle) / palm(0)).toBeCloseTo(1, 1);
  });

  it("has a palm that grows as it comes nearer", () => {
    const [far, near] = [2, 3].map((scale) => {
      const { marks, metres } = seen(0, { scale });
      return handOf(marks, metres, 4 / 3).palm;
    });
    expect(near / far).toBeCloseTo(1.5, 2);
  });

  it("is written down as a moment, a place and a palm the engine accepts", () => {
    const { marks, metres } = seen(0);
    const point = pointOf(handOf(marks, metres, 4 / 3), 1234.56);
    expect(point[0]).toBe(1235);
    for (const value of point) expect(String(value).split(".")[1]?.length ?? 0).toBeLessThanOrEqual(4);
    expect(pointOf({ ...drawnHand({ x: 0.5, y: 0.5, tilt: 0 }), palm: 0 }, 1)[3]).toBe(0.01);
  });
});

describe("the hand that shows the exercise", () => {
  it.each(challenges.map((c) => [c.id, c.gesture] as const))("is drawn on paper along one stroke of %s", (_, asked) => {
    const stages = stagesOf(asked, 4 / 3);
    const [start, end] = [pathOf(asked, 4 / 3)[0], stages.at(-1)!];
    expect(Math.hypot(stages[0].x - start[0], stages[0].y - start[1])).toBeLessThan(0.001);
    if (asked.counts === "turn") return;
    const last = pathOf(asked, 4 / 3).at(-1)!;
    expect(Math.hypot(end.x - last[0], end.y - last[1])).toBeLessThan(0.001);
    // always onwards: a picture of the way back would lie on top of the others
    const gone = stages.map((stage) => Math.hypot(stage.x - start[0], stage.y - start[1]));
    expect(gone).toEqual([...gone].sort((a, b) => a - b));
  });

  it.each(challenges.map((c) => [c.id, c.gesture] as const))("does %s as it asks", (_, asked) => {
    const trace: Point[] = [];
    for (let ms = 0; ms <= paceOf(asked) * (asked.count + 1.5); ms += 33)
      trace.push(pointOf(drawnHand(placeAt(asked, 4 / 3, ms)), ms));
    const { strokes, measure } = report(trace, asked);
    expect(strokes.length).toBeGreaterThanOrEqual(asked.count);
    if (asked.tempo) expect(measure.beat! / asked.tempo).toBeCloseTo(1, 1);
    if (asked.least) expect(measure.length!).toBeGreaterThan(asked.least);
  });

  it.each(challenges.map((c) => [c.id, c.gesture] as const))("stays in the frame during %s", (_, asked) => {
    for (const ratio of [4 / 3, 16 / 9]) {
      const places = Array.from({ length: 200 }, (_, i) => placeAt(asked, ratio, i * 25));
      const spots = [...pathOf(asked, ratio), ...places.flatMap((place) => drawnHand(place, DRAWN).spots)];
      for (const [x, y] of spots) {
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(ratio);
        expect(y).toBeGreaterThan(0);
        expect(y).toBeLessThan(1);
      }
    }
  });
});

describe("what was seen between two pictures", () => {
  const after = (pictures: [at: number, there: boolean][]) =>
    pictures.reduce((sight, [at, there]) => looked(sight, at, there), opened(1000));

  it("counts for how long the hand has been missing, until it is back", () => {
    expect(after([[1100, true], [1200, false], [1300, false]]).away).toBe(200); // prettier-ignore
    expect(after([[1100, true], [1200, false], [1300, true]]).away).toBe(0); // prettier-ignore
  });

  it("does not take a reader that stalls for a hand that has gone", () => {
    const sight = after([[1100, true], [7100, false]]); // prettier-ignore
    expect(sight.away).toBe(500);
    expect(sight.blind).toBe(6000);
  });

  it("is not troubled by a picture taken just before the gesture began", () => {
    expect(after([[960, true], [1060, false]])).toEqual({ read: 1060, away: 100, blind: 100 }); // prettier-ignore
  });
});

describe("the reader", () => {
  /** Stands for the thread the pictures are read on. */
  class Thread {
    static last: Thread;
    onmessage: (event: { data: Told }) => void = () => {};
    onerror: (event: { message: string }) => void = () => {};
    given: [unknown, unknown][] = [];
    ended = false;
    constructor() {
      Thread.last = this;
    }
    postMessage(data: unknown, moved: unknown) {
      this.given.push([data, moved]);
    }
    terminate() {
      this.ended = true;
    }
    say(data: Told) {
      this.onmessage({ data });
    }
  }
  beforeEach(() => vi.stubGlobal("Worker", Thread));
  afterEach(() => vi.unstubAllGlobals());
  const picture = {} as ImageBitmap;

  it("tells how much has been fetched, then reads one picture after another", async () => {
    const parts: number[] = [];
    const opening = openReader((part) => parts.push(part), new AbortController().signal);
    Thread.last.say({ kind: "part", part: 0.4 });
    Thread.last.say({ kind: "ready" });
    const reader = await opening;
    expect(parts).toEqual([0.4]);

    const reading = reader.look(picture);
    expect(Thread.last.given).toEqual([[picture, [picture]]]); // handed over whole, not copied
    const hand = drawnHand({ x: 0.5, y: 0.5, tilt: 0 });
    Thread.last.say({ kind: "seen", hand });
    expect(await reading).toBe(hand);
  });

  it("says that it stopped, whether it was opening or reading", async () => {
    const opening = openReader(() => {}, new AbortController().signal);
    Thread.last.say({ kind: "failed", why: "404" });
    await expect(opening).rejects.toThrow("404");
    expect(Thread.last.ended).toBe(true);

    const again = openReader(() => {}, new AbortController().signal);
    Thread.last.say({ kind: "ready" });
    const reading = (await again).look(picture);
    Thread.last.onerror({ message: "out of memory" });
    await expect(reading).rejects.toThrow("out of memory");
  });

  it("goes away with the learner who does not wait for it", async () => {
    const leave = new AbortController();
    const opening = openReader(() => {}, leave.signal);
    leave.abort();
    await expect(opening).rejects.toThrow();
    expect(Thread.last.ended).toBe(true);
  });
});

describe("the camera", () => {
  const ask = vi.fn();
  /** What a browser draws on, with its graphics on or off. */
  const sheet = (graphics: boolean) =>
    class {
      getContext = () => (graphics ? {} : null);
    };
  beforeEach(() => {
    vi.stubGlobal("window", { isSecureContext: true });
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: ask } });
    vi.stubGlobal("OffscreenCanvas", sheet(true));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    ask.mockReset();
  });
  const trouble = () =>
    openCamera().then(
      () => null,
      (error: unknown) => (error instanceof CameraTrouble ? error.trouble : error),
    );
  const named = (name: string) => Object.assign(new Error(name), { name });

  it("is asked for without the sound", async () => {
    const stream = {};
    ask.mockResolvedValue(stream);
    expect(await openCamera()).toBe(stream);
    expect(ask).toHaveBeenCalledWith(expect.objectContaining({ audio: false }));
  });

  it.each([
    ["NotAllowedError", "blocked"],
    ["NotFoundError", "missing"],
    ["NotReadableError", "busy"],
    ["SomethingNew", "missing"],
  ])("has words for %s", async (name, expected) => {
    ask.mockRejectedValue(named(name));
    expect(await trouble()).toBe(expected);
  });

  it("is not asked for where a browser would refuse, or could not read a hand", async () => {
    vi.stubGlobal("OffscreenCanvas", sheet(false));
    expect(await trouble()).toBe("graphics");
    vi.stubGlobal("OffscreenCanvas", undefined);
    expect(await trouble()).toBe("old");
    vi.stubGlobal("window", { isSecureContext: false });
    expect(await trouble()).toBe("insecure");
    expect(ask).not.toHaveBeenCalled();
  });
});

describe("the library that reads the hand", () => {
  const file = (path: string) => readFileSync(resolve(web, path), "utf8");

  it("is the version that was read before it was let in, and no other", () => {
    const pinned = JSON.parse(file("package.json")).dependencies["@mediapipe/tasks-vision"];
    expect(pinned).toMatch(/^\d+\.\d+\.\d+$/);
    expect(JSON.parse(file("node_modules/@mediapipe/tasks-vision/package.json")).version).toBe(pinned);
  });

  it("knows no address it could tell anything to", () => {
    // from its version 1.0 on, it reports how it is used to its makers
    expect(file("node_modules/@mediapipe/tasks-vision/vision_bundle.mjs")).not.toMatch(/https?:\/\//);
  });
});
