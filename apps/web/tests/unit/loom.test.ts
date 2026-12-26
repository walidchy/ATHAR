import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { drawdown, lifted, type Pick } from "@/lib/loom";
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
