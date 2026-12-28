import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { again, clothLines, drawdown, lifted, warpLines, type Pick, type ThreadPath } from "@/lib/loom";
import { startState, type StudioChallenge } from "@/lib/studio";

const repo = resolve(__dirname, "../../../..");
interface Challenge {
  id: string;
  threading: number[];
  tieup: number[];
  editable?: boolean;
  start?: { picks: Pick[] };
}
const loom = JSON.parse(readFileSync(resolve(repo, "content/simulations/loom.json"), "utf8")) as {
  shafts: number;
  challenges: Challenge[];
};
const golden = JSON.parse(readFileSync(resolve(repo, "content/simulations/golden/loom.json"), "utf8")) as {
  cases: {
    challenge: string;
    name: string;
    state: { picks?: Pick[]; threading?: number[]; tieup?: number[] };
    report: {
      picks: number;
      weftFloat: number;
      warpFloat: number;
      deadSheds: number;
      looseEnds: number;
      mirrorRows: boolean;
    };
  }[];
};

interface Model {
  id: string;
  threading: number[];
  tieup: number[];
  warp: string[];
  goal: { target: Pick[]; draft?: { threading: number[]; tieup: number[] } };
}
const book = JSON.parse(readFileSync(resolve(repo, "content/simulations/models/loom.json"), "utf8")) as {
  models: Model[];
};

const run = (line: readonly number[], value: number) => {
  let [best, now] = [0, 0];
  for (const cell of line) {
    now = cell === value ? now + 1 : 0;
    best = Math.max(best, now);
  }
  return best;
};

/** The measures the engine reports, taken here from the cloth the browser draws. */
function measure(cloth: number[][]) {
  if (!cloth.length) return { picks: 0, weftFloat: 0, warpFloat: 0, deadSheds: 0, looseEnds: 0, mirrorRows: false };
  const columns = cloth[0].map((_, c) => cloth.map((row) => row[c]));
  return {
    picks: cloth.length,
    weftFloat: Math.max(...cloth.map((row) => run(row, 0))),
    warpFloat: Math.max(...columns.map((col) => Math.max(run(col, 1), run(col, 0)))),
    deadSheds: cloth.filter((row) => row.every((cell) => cell === row[0])).length,
    looseEnds: columns.filter((col) => new Set(col).size === 1).length,
    mirrorRows: JSON.stringify(cloth) === JSON.stringify([...cloth].reverse()),
  };
}

describe("the drawdown", () => {
  it("lifts a warp thread where its shaft is tied to the treadle", () => {
    const threading = [0, 1, 0, 1];
    const tieup = [0b01, 0b10];
    expect(
      drawdown(threading, tieup, [
        { t: 0, y: "a" },
        { t: 1, y: "a" },
      ]),
    ).toEqual([
      [1, 0, 1, 0],
      [0, 1, 0, 1],
    ]);
  });

  it("lifts nothing for a treadle the loom does not have", () => {
    expect(drawdown([0, 1, 2, 3], [0b0011], [{ t: 5, y: "a" }])).toEqual([[0, 0, 0, 0]]);
  });

  it("names the shafts a treadle lifts the way weavers count them", () => {
    expect(lifted(0b0110, 4)).toEqual([2, 3]);
    expect(lifted(0, 4)).toEqual([]);
    expect(lifted(0b1111, 4)).toEqual([1, 2, 3, 4]);
    expect(lifted(0b10000, 4)).toEqual([]);
  });
});

describe("the cloth on screen", () => {
  it.each(golden.cases.map((c) => [`${c.challenge} / ${c.name}`, c] as const))(
    "is the cloth the engine measured: %s",
    (_, c) => {
      const ch = loom.challenges.find((x) => x.id === c.challenge)!;
      // an open loom may be re-threaded and re-tied; every other exercise keeps the loom it was given
      const threading = ch.editable && c.state.threading?.length ? c.state.threading : ch.threading;
      const tieup = ch.editable && c.state.tieup?.length ? c.state.tieup : ch.tieup;
      expect(measure(drawdown(threading, tieup, c.state.picks ?? []))).toEqual(c.report);
    },
  );
});

describe("a cloth drawn as lines", () => {
  /** The crossings each line passes over, read back from the drawing: "row:thread" and the colour laid there. */
  const crossings = (paths: ThreadPath[], height: number) => {
    const found = { h: [] as [string, string][], v: [] as [string, string][] };
    for (const { d, stroke } of paths) {
      let [x, y] = [0, 0];
      for (const [, dx, dy, way, length] of d.matchAll(/m(-?[\d.]+) (-?[\d.]+)([hv])(\d+)/g)) {
        x += Number(dx);
        y += Number(dy);
        for (let step = 0; step < Number(length); step++) {
          const [at, down] = way === "h" ? [x + step, y - 0.5] : [x - 0.5, y + step];
          found[way as "h" | "v"].push([`${height - 1 - down}:${at}`, stroke]);
        }
        if (way === "h") x += Number(length);
        else y += Number(length);
      }
    }
    return found;
  };

  it("lays one thread over every crossing of every cloth of the book, in its own colour", () => {
    for (const { id, goal, warp, ...loomed } of book.models) {
      const draft = goal.draft ?? loomed;
      const rows = drawdown(draft.threading, draft.tieup, goal.target);
      const weft = goal.target.map((pick) => pick.y);
      const seen = crossings(
        clothLines(rows, weft, (thread) => warp[thread]),
        rows.length,
      );
      const want = (value: number, colour: (r: number, c: number) => string) =>
        rows.flatMap((row, r) => row.flatMap((cell, c) => (cell === value ? [[`${r}:${c}`, colour(r, c)]] : [])));
      expect(seen.h.toSorted(), id).toEqual(want(0, (r) => weft[r]).toSorted());
      expect(seen.v.toSorted(), id).toEqual(want(1, (_, c) => warp[c]).toSorted());
    }
  });

  it("draws one path for each colour, whether a row is made of numbers or written as a word", () => {
    const [weft, warp] = [["red", "blue"], () => "red"];
    const paths = clothLines(["0110", "1001"], weft, warp);
    expect(paths.map((path) => path.stroke)).toEqual(["red", "blue"]);
    expect(
      clothLines(
        [
          [0, 1, 1, 0],
          [1, 0, 0, 1],
        ],
        weft,
        warp,
      ),
    ).toEqual(paths);
    expect(clothLines([], [], warp)).toEqual([]);
  });

  it("stands one thread of the warp in the middle of each place", () => {
    expect(warpLines(3, 2, (thread) => (thread === 1 ? "blue" : "red"))).toEqual([
      { stroke: "red", d: "M.5 0v2M2.5 0v2" },
      { stroke: "blue", d: "M1.5 0v2" },
    ]);
  });
});

describe("weaving the same rows again", () => {
  it("goes round from the first row until the cloth is as long as it should be", () => {
    expect(again([1, 2, 3], 8)).toEqual([1, 2, 3, 1, 2, 3, 1, 2]);
    expect(again([1], 3)).toEqual([1, 1, 1]);
  });

  it("goes back once, and does not weave the row it turns on twice", () => {
    expect(again([1, 2, 3], 5, true)).toEqual([1, 2, 3, 2, 1]);
    expect(again([1, 2, 3], 4, true)).toEqual([1, 2, 3, 2]);
    expect(again([1, 2, 3], 20, true)).toEqual([1, 2, 3, 2, 1]);
  });

  it("leaves a cloth that is long enough, or not begun, as it is", () => {
    for (const back of [false, true]) {
      expect(again([1, 2, 3], 2, back)).toEqual([1, 2, 3]);
      expect(again([], 6, back)).toEqual([]);
    }
    expect(again([1], 6, true)).toEqual([1]);
  });
});

describe("where an exercise starts", () => {
  const as = (c: Challenge) => c as unknown as StudioChallenge;

  it("starts an empty cloth, or the cloth someone left on the loom", () => {
    const plain = loom.challenges.find((c) => c.id === "plain-weave")!;
    expect(startState("loom", as(plain))).toEqual({ picks: [] });
    const broken = loom.challenges.find((c) => c.id === "broken-twill")!;
    expect(startState("loom", as(broken))).toEqual({ picks: broken.start!.picks });
  });

  it("hands the threading and the tie-up over only on the open loom", () => {
    const free = loom.challenges.find((c) => c.id === "free")!;
    expect(startState("loom", as(free))).toEqual({ picks: [], threading: free.threading, tieup: free.tieup });
  });
});
