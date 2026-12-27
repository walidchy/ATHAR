import { describe, expect, it } from "vitest";
import { filtersOf, frameOf, markSize, matches, sidesOf, spotsOf, townOf, type Spot } from "@/lib/atlas";
import type { CraftCard, Level } from "@/lib/types";

const craft = (
  slug: string,
  place: string,
  latitude: number | null,
  longitude: number | null,
  level: Level = "named",
) => ({ slug, place, latitude, longitude, level }) as CraftCard;

const crafts = [
  craft("damascening", "Meknes", 33.8935, -5.5473, "sourced"),
  craft("brocade", "Fez", 34.0646, -4.973, "sourced"),
  craft("zellige", "Fez", 34.0646, -4.973, "taught"),
  craft("silk-buttons", "Sefrou", 33.8305, -4.8353),
  craft("burnous", "Figuig", 32.1092, -1.229),
  craft("copper", "Ighrem, Taroudant", 30.0858, -8.4583),
  craft("taouka", "", null, null),
];
const frame = frameOf(crafts);
const spots = spotsOf(crafts, frame.w * 0.062);

describe("what an address asks the atlas", () => {
  const counts = {
    total: 3,
    on_film: 1,
    by_level: { taught: 1, recorded: 0, sourced: 1, named: 1 },
    by_family: { wood: 2, clay: 1 },
    by_risk: { endangered: 1 },
  };
  const asks = (query: string) => filtersOf(new URLSearchParams(query), counts);

  it("is read filter by filter", () => {
    expect(asks("q=loom&level=taught&family=wood&risk=endangered&film=1")).toEqual({
      q: "loom",
      level: "taught",
      family: "wood",
      risk: "endangered",
      film: "1",
    });
  });

  it("filters nothing with a word the atlas does not know", () => {
    const nothing = { q: "", level: "", family: "", risk: "", film: "" };
    expect(asks("")).toEqual(nothing);
    expect(asks("level=gold&family=toString&risk=&film=yes")).toEqual(nothing);
  });
});

describe("the search of the atlas", () => {
  const zellige = {
    name: "Zellige de Fès",
    native_name: "الزليج الفاسي",
    slug: "zellige-fes",
    place: "Fès",
    summary: "Des carreaux émaillés taillés à la main.",
  } as CraftCard;
  const arabic = { ...zellige, name: "الزليج الفاسي", place: "فاس", summary: "بلاط مطلي يُقطع يدوياً" } as CraftCard;

  it("does not ask for the accents, nor for the vowel marks", () => {
    for (const asked of ["fes", "FÈS", "emailles", "الزليج", " main  fes "]) expect(matches(zellige, asked)).toBe(true);
    expect(matches(arabic, "يقطع")).toBe(true);
    expect(matches(zellige, "fes cuivre")).toBe(false);
  });

  it("finds a craft by its Latin name in an Arabic page, and everything when nothing is asked", () => {
    expect(matches(arabic, "zellige")).toBe(true);
    expect(matches(arabic, "  ")).toBe(true);
  });
});

describe("the map of the atlas", () => {
  it("frames every craft whose place is known, with room around it", () => {
    for (const s of spots) {
      expect(s.x - frame.x).toBeGreaterThan(40);
      expect(frame.x + frame.w - s.x).toBeGreaterThan(40);
      expect(s.y - frame.y).toBeGreaterThan(40);
      expect(frame.y + frame.h - s.y).toBeGreaterThan(40);
    }
    expect(frameOf([craft("taouka", "", null, null)]).w).toBeGreaterThan(900); // nothing placed: the whole coast
  });

  it("makes one mark of the crafts of a town and of its close neighbours, the most preserved first", () => {
    const fez = spots.find((s) => s.key === "Fez")!;
    expect(fez.names).toEqual(["Fez", "Meknes", "Sefrou"]); // the town with the most crafts names the mark
    expect(fez.crafts.map((c) => c.slug)).toEqual(["zellige", "brocade", "damascening", "silk-buttons"]);
    expect(spots.flatMap((s) => s.crafts)).toHaveLength(6); // a craft without a place has no mark
  });

  it("names a town where nothing is in the way, and leaves out a name that has no room", () => {
    const mark = (key: string, x: number, y: number, count = 1): Spot => ({ key, x, y, names: [key], crafts: Array(count).fill(crafts[0]) }); // prettier-ignore
    const wide = { x: 0, y: 0, w: 280, h: 240 };
    expect(sidesOf([mark("Rabat", 100, 120)], wide).get("Rabat")).toBe("right");
    // at the right edge the name turns to the other side
    expect(sidesOf([mark("Oujda", 260, 120)], wide).get("Oujda")).toBe("left");
    // a neighbour on each side sends it below
    const row = [mark("Salé", 100, 120, 5), mark("Khemisset", 145, 120), mark("Mamora", 55, 120)];
    expect(sidesOf(row, wide).get("Salé")).toBe("below");
    // hemmed in on all sides, it is left out
    const crowd = [[0, 0], [30, 0], [-30, 0], [0, 32], [0, -32], [30, 32], [-30, 32], [30, -32], [-30, -32]]; // prettier-ignore
    const names = sidesOf(crowd.map(([x, y], i) => mark(`Town ${i}`, 140 + x, 120 + y, i ? 1 : 2)), wide); // prettier-ignore
    expect(names.has("Town 0")).toBe(false);
  });

  it("writes the town, not the region after it", () => {
    expect(townOf(spots.find((s) => s.key === "Ighrem, Taroudant")!)).toBe("Ighrem");
    expect(markSize(1)).toBe(22);
  });
});
