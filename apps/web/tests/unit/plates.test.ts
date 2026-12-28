import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { hasHeart, isCloth, plateDrawing, type PanelPlate } from "@/lib/plates";
import { SHAPES, validate, type Challenge, type Tile, type Vec } from "@/lib/zellige/engine";

interface Model extends Challenge {
  frame: Vec[];
  steps: unknown[];
  drawing: (Tile & { ring: number })[];
}
// the book as the API keeps it: with the finished drawings, which a learner is only shown as pictures
const book = JSON.parse(
  readFileSync(resolve(__dirname, "../../../../content/simulations/models/zellige.json"), "utf8"),
) as { models: Model[] };
const model = (id: string) => book.models.find((one) => one.id === id)!;

const pictureOf = ({ drawing, steps }: Model): PanelPlate => ({
  rings: steps.map((_, ring) => {
    const mine = drawing.filter((tile) => tile.ring === ring);
    return { glaze: mine[0].glaze, pieces: mine.map(({ shape, x, y, r }) => [shape, x, y, r]) };
  }),
});

describe("a plate", () => {
  it("draws every piece of every model, ring by ring", () => {
    for (const one of book.models) {
      const { layers } = plateDrawing(pictureOf(one));
      expect(layers).toHaveLength(one.steps.length);
      expect(layers.map(({ d }) => d.match(/M/g)!.length).reduce((a, b) => a + b)).toBe(one.drawing.length);
    }
  });

  it("closes each outline where it began, however its corners were rounded", () => {
    for (const { d } of plateDrawing(pictureOf(model("star-12"))).layers)
      for (const outline of d.split("z").filter(Boolean)) {
        const [, , ...steps] = outline.match(/-?\d*\.?\d+/g)!.map(Number);
        const [x, y] = [0, 1].map((axis) => steps.filter((_, i) => i % 2 === axis).reduce((a, b) => a + b, 0));
        // the last side is drawn by the closing itself: it is as long as every other side of a piece, or one diagonal
        expect(Math.hypot(x, y)).toBeGreaterThan(0.98);
        expect(Math.hypot(x, y)).toBeLessThan(1.43);
      }
  });

  it("reaches as far as the corner furthest from its centre", () => {
    // a khatam alone goes from tip to tip; the frame of a panel holds all of it
    expect(plateDrawing({ rings: [{ glaze: "honey", pieces: [["khatam", 0, 0, 0]] }] }).reach).toBeCloseTo(
      SHAPES.khatam.radius,
      6,
    );
    for (const one of book.models)
      expect(plateDrawing(pictureOf(one)).reach).toBeCloseTo(
        Math.max(...one.frame.map(([x, y]) => Math.hypot(x, y))),
        4,
      );
  });

  it("knows a panel laid around a piece from one laid around a point", () => {
    expect(hasHeart(pictureOf(model("star-7")))).toBe(true);
    expect(hasHeart(pictureOf(model("octagon-2")))).toBe(false);
  });

  it("knows a cloth from a panel", () => {
    const cloth = { rows: ["10", "01"], weft: ["#A33A28", "#EDE4D0"], warp: ["#75685A", "#75685A"] };
    expect([isCloth(cloth), isCloth(pictureOf(model("star-7")))]).toEqual([true, false]);
    expect(hasHeart(cloth)).toBe(false);
  });
});

describe("the pattern book", () => {
  it("holds nothing the engine of the browser refuses", () => {
    for (const one of book.models)
      expect(validate(one, one.drawing.slice(1)), one.id).toMatchObject({ score: 100, passed: true });
  });
});
