import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { clothOf, loomRef, MOST_PICKS, MOST_TILES, panelOf, type LoomRef } from "@/lib/kept";
import { WARP } from "@/lib/loom";

const repo = resolve(__dirname, "../../../..");
const bench = JSON.parse(readFileSync(resolve(repo, "content/simulations/loom.json"), "utf8")) as unknown;

const loom: LoomRef = {
  yarns: { ivory: { hex: "#EDE4D0" }, madder: { hex: "#A33A28" }, odd: { hex: "url(javascript:alert(1))" } },
};
/** What the bench sets up for its first exercise. */
const plain = { threading: [0, 1, 2, 3], tieup: [5, 10] };
const ys = (points: string) => points.split(" ").map((pair) => Number(pair.split(",")[1]));
const xs = (points: string) => points.split(" ").map((pair) => Number(pair.split(",")[0]));

describe("panelOf: a kept zellige panel as a picture", () => {
  it("draws each piece in its place and in the bench's own glaze, with the bench's upward y turned downwards", () => {
    const picture = panelOf({
      tiles: [
        { id: "a", shape: "square", x: 0, y: 0, r: 0, glaze: "cobalt" },
        { id: "b", shape: "square", x: 2, y: 10, r: 1, glaze: "ivory" },
      ],
    });
    expect(picture?.tiles.map((tile) => tile.fill)).toEqual(["#1D4C8F", "#EDE4D0"]);
    // the second piece is higher on the bench, so it is drawn nearer the top of the picture
    expect(Math.max(...ys(picture!.tiles[1].points))).toBeLessThan(Math.min(...ys(picture!.tiles[0].points)));
    for (const tile of picture!.tiles) expect(tile.points).toMatch(/^[-\d., ]+$/);
  });

  it("frames every corner with a little room around", () => {
    const picture = panelOf({
      tiles: [
        { shape: "khatam", x: -3, y: 1, r: 0, glaze: "green" },
        { shape: "saft", x: 4, y: -2, r: 3, glaze: "honey" },
      ],
    })!;
    const [x, y, width, height] = picture.box;
    const allX = picture.tiles.flatMap((tile) => xs(tile.points));
    const allY = picture.tiles.flatMap((tile) => ys(tile.points));
    expect(Math.min(...allX) - x).toBeCloseTo(0.5, 2);
    expect(Math.min(...allY) - y).toBeCloseTo(0.5, 2);
    expect(x + width - Math.max(...allX)).toBeCloseTo(0.5, 2);
    expect(y + height - Math.max(...allY)).toBeCloseTo(0.5, 2);
  });

  it("leaves out whatever is not a piece of the bench", () => {
    const good = { shape: "square", x: 0, y: 0, r: 0, glaze: "cobalt" };
    const picture = panelOf({
      tiles: [
        good,
        { ...good, shape: "<script>" },
        { ...good, shape: "constructor" },
        { ...good, glaze: "toString" },
        { ...good, glaze: "#ff0000" },
        { ...good, x: Number.NaN },
        { ...good, x: Infinity },
        { ...good, y: 401 },
        { ...good, x: "3" },
        { ...good, r: 0.5 },
        { ...good, r: 65 },
        null,
        "tile",
        7,
        [],
      ],
    });
    expect(picture?.tiles).toHaveLength(1);
  });

  it("has no picture when nothing is left to draw", () => {
    for (const state of [
      null,
      undefined,
      3,
      "tiles",
      {},
      { tiles: "x" },
      { tiles: [] },
      { tiles: [{ shape: "nope", glaze: "cobalt", x: 0, y: 0, r: 0 }] },
    ])
      expect(panelOf(state)).toBeNull();
  });

  it("never draws more pieces than a panel can hold", () => {
    const tiles = Array.from({ length: MOST_TILES + 100 }, (_, i) => ({
      shape: "square",
      x: i % 20,
      y: Math.floor(i / 20),
      r: 0,
      glaze: "ivory",
    }));
    expect(panelOf({ tiles })?.tiles).toHaveLength(MOST_TILES);
  });
});

describe("a panel built around a piece the bench had laid", () => {
  const star = { id: "f1", shape: "khatam", x: 0, y: 0, r: 0, glaze: "celadon" };
  const mine = [{ id: "p1", shape: "square", x: 2, y: 0, r: 0, glaze: "cobalt" }];

  it("shows that piece with the learner's own, and nothing when the learner laid none", () => {
    expect(panelOf({ tiles: mine }, { tiles: [star] })?.tiles).toHaveLength(2);
    expect(panelOf({ tiles: mine }, {})?.tiles).toHaveLength(1);
    expect(panelOf({ tiles: [] }, { tiles: [star] })).toBeNull();
    expect(panelOf({ tiles: mine }, { tiles: "x" })?.tiles).toHaveLength(1);
  });
});

describe("clothOf: a kept cloth as a picture", () => {
  it("weaves an exercise on the bench's own threading and tie-up, from the first pick", () => {
    const cloth = clothOf(
      {
        picks: [
          { t: 0, y: "madder" },
          { t: 1, y: "ivory" },
        ],
      },
      plain,
      loom,
    )!;
    expect(cloth.rows).toEqual([
      [1, 0, 1, 0],
      [0, 1, 0, 1],
    ]);
    expect(cloth.weft).toEqual(["#A33A28", "#EDE4D0"]);
  });

  it("shows the warp the bench had put on, and a plain one where it says nothing it can be believed on", () => {
    const picks = [{ t: 0, y: "ivory" }];
    const on = (warp: unknown) => clothOf({ picks }, { ...plain, warp }, loom)!.warp;
    expect(on(["madder", "ivory", "madder", "ivory"])).toEqual(["#A33A28", "#EDE4D0", "#A33A28", "#EDE4D0"]);
    expect(on(["madder", "toString", "odd"])).toEqual(["#A33A28", WARP, WARP, WARP]);
    for (const warp of [undefined, "madder", {}, 4]) expect(on(warp)).toEqual(Array(4).fill(WARP));
  });

  it("uses the weaver's own threading and tie-up on the open loom", () => {
    const cloth = clothOf({ threading: [0, 0, 1, 1], tieup: [1, 2], picks: [{ t: 0, y: "ivory" }] }, {}, loom)!;
    expect(cloth.warp).toHaveLength(4);
    expect(cloth.rows[0]).toEqual([1, 1, 0, 0]);
  });

  it("falls back to the exercise when the work carries a threading that cannot be one", () => {
    for (const threading of [[0, 99], ["0", "1"], [], [0.5], "0123", Array(200).fill(0)]) {
      expect(clothOf({ threading, picks: [{ t: 0, y: "ivory" }] }, plain, loom)?.warp).toHaveLength(4);
    }
  });

  it("leaves out a pick whose treadle or yarn the bench does not have, or whose colour is not a colour", () => {
    const picks = [
      { t: 0, y: "ivory" },
      { t: 2, y: "ivory" },
      { t: -1, y: "ivory" },
      { t: 0, y: "gold" },
      { t: 0, y: "toString" },
      { t: 0, y: "odd" },
      { t: "0", y: "ivory" },
      null,
      5,
    ];
    expect(clothOf({ picks }, plain, loom)?.rows).toHaveLength(1);
  });

  it("has no picture without a bench, without a threading, or with nothing woven", () => {
    const picks = [{ t: 0, y: "ivory" }];
    expect(clothOf({ picks }, plain, undefined)).toBeNull();
    expect(clothOf({ picks }, {}, loom)).toBeNull();
    expect(clothOf({ picks }, { threading: "0123", tieup: [5, 10] }, loom)).toBeNull();
    expect(clothOf({ picks: [] }, plain, loom)).toBeNull();
    expect(clothOf({ picks: [{ t: 9, y: "ivory" }] }, plain, loom)).toBeNull();
    for (const state of [null, undefined, "cloth", {}, { picks: "x" }]) expect(clothOf(state, plain, loom)).toBeNull();
  });

  it("never draws more picks than a cloth can hold", () => {
    const picks = Array.from({ length: MOST_PICKS + 60 }, (_, i) => ({ t: i % 2, y: "ivory" }));
    expect(clothOf({ picks }, plain, loom)?.rows).toHaveLength(MOST_PICKS);
  });
});

describe("loomRef: what a page keeps of a loom bench", () => {
  it("keeps the colours of the yarns, nothing else", () => {
    const ref = loomRef({
      yarns: { ivory: { hex: "#EDE4D0", names: { en: "Ivory" } }, bare: {}, nothing: null },
      challenges: [{ id: "plain-weave", threading: [0, 1], tieup: [1, 2] }],
    });
    expect(ref).toEqual({ yarns: { ivory: { hex: "#EDE4D0" } } });
  });

  it("is nothing when the bench does not describe itself as a loom", () => {
    for (const definition of [
      null,
      undefined,
      "loom",
      {},
      { yarns: {} },
      { yarns: null },
      { yarns: { ivory: null, madder: {} } },
    ])
      expect(loomRef(definition)).toBeUndefined();
  });

  it("does not let a name reach the prototype", () => {
    const ref = loomRef(JSON.parse('{"yarns":{"__proto__":{"hex":"#000000"},"ivory":{"hex":"#EDE4D0"}}}'))!;
    expect(Object.keys(ref.yarns)).toEqual(["ivory"]);
    expect(({} as Record<string, unknown>).hex).toBeUndefined();
  });

  it("reads the real loom bench, and a cloth kept on it can be drawn", () => {
    const ref = loomRef(bench)!;
    expect(Object.keys(ref.yarns).length).toBeGreaterThanOrEqual(4);
    const cloth = clothOf(
      {
        picks: [
          { t: 0, y: "madder" },
          { t: 1, y: "indigo" },
          { t: 0, y: "madder" },
        ],
      },
      plain,
      ref,
    )!;
    expect(cloth.rows).toHaveLength(3);
    expect(cloth.weft).toHaveLength(3);
    expect(cloth.rows.every((row) => row.length === cloth.warp.length)).toBe(true);
  });
});
