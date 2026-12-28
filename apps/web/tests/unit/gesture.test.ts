import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { report, type Asked, type GestureReport, type Point } from "@/lib/gesture";

const repo = resolve(__dirname, "../../../..");
const read = <T>(path: string) => JSON.parse(readFileSync(resolve(repo, "content/simulations", path), "utf8")) as T;
const { challenges } = read<{ challenges: { id: string; gesture: Asked }[] }>("gesture.json");
const { cases } = read<{
  cases: { challenge: string; name: string; state: { trace: Point[] }; report: GestureReport }[];
}>("golden/gesture.json");
const asked = (id: string) => challenges.find((c) => c.id === id)!.gesture;

describe("the gesture read in the browser", () => {
  it.each(cases.map((c) => [`${c.challenge} / ${c.name}`, c] as const))("%s is read as the server reads it", (_, c) => {
    expect(report(c.state.trace, asked(c.challenge))).toEqual(c.report);
  });

  it("covers every exercise with a hand that does it well", () => {
    const good = cases.filter((c) => c.name === "good");
    expect(good.map((c) => c.challenge)).toEqual(challenges.map((c) => c.id));
    for (const c of good) expect(c.report.strokes).toHaveLength(asked(c.challenge).count);
  });
});

describe("a gesture that is still going on", () => {
  const { state } = cases.find((c) => c.challenge === "even-blow" && c.name === "good")!;

  it("never takes back a blow it has counted", () => {
    let counted = 0;
    for (let n = 3; n <= state.trace.length; n++) {
      const now = report(state.trace.slice(0, n), asked("even-blow")).strokes.length;
      expect(now, `after ${n} points`).toBeGreaterThanOrEqual(counted);
      counted = now;
    }
    expect(counted).toBe(12);
  });

  it("is read fast enough to be read at every picture", () => {
    const minute = Array.from({ length: 1800 }, (_, k): Point => [k * 33, 0.5, 0.5 + 0.2 * Math.sin(k / 3), 0.15]);
    const start = performance.now();
    for (let i = 0; i < 20; i++) report(minute, asked("even-blow"));
    expect((performance.now() - start) / 20).toBeLessThan(33);
  });
});
