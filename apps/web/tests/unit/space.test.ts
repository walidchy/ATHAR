import { describe, expect, it } from "vitest";
import {
  adviceKind,
  countWall,
  courseDoor,
  device,
  interestsFrom,
  laidOrder,
  laidSince,
  lately,
  markHow,
  runs,
  skillGroups,
  standing,
  type BoardCourse,
  type SkillRow,
  type WallPiece,
} from "@/lib/space";
import type { PathItem } from "@/lib/types";
import { columnsFor, ownWall, stepSeat } from "@/lib/wall/own";
import { PITCH } from "@/lib/wall/pattern";

const piece = (over: Partial<WallPiece> & { href: string }): WallPiece => ({
  kind: "lesson",
  craft_slug: "zellige-fes",
  title: over.href,
  within: "A course",
  language: "en",
  within_language: "en",
  done: false,
  at: null,
  score: null,
  ...over,
});

const WALL: WallPiece[] = [
  piece({ href: "/learn/a/1", done: true, at: "2026-12-01T10:00:00+00:00", score: 100 }),
  piece({ href: "/learn/b/1", craft_slug: "hand-weaving" }),
  piece({ href: "/learn/a/2" }),
  piece({
    href: "/workshops/zellige?challenge=x",
    kind: "challenge",
    done: true,
    at: "2026-12-03T10:00:00+00:00",
    score: 86,
  }),
  piece({
    href: "/workshops/loom?challenge=y",
    kind: "challenge",
    craft_slug: "hand-weaving",
    done: true,
    at: "2026-12-02T10:00:00+00:00",
    score: 90,
  }),
];

describe("a learner's wall", () => {
  it("is laid craft after craft, each piece keeping the place the server gave it", () => {
    expect(runs(WALL).map((run) => [run.craft, run.pieces.length, run.done])).toEqual([
      ["zellige-fes", 3, 2],
      ["hand-weaving", 2, 1],
    ]);
    expect(laidOrder(WALL).map((p) => p.href)).toEqual([
      "/learn/a/1",
      "/learn/a/2",
      "/workshops/zellige?challenge=x",
      "/learn/b/1",
      "/workshops/loom?challenge=y",
    ]);
  });

  it("counts what is proved, lessons and exercises apart", () => {
    expect(countWall(WALL)).toEqual({ total: 5, done: 3, lessons: [1, 3], exercises: [2, 2] });
    expect(countWall([])).toEqual({ total: 0, done: 0, lessons: [0, 0], exercises: [0, 0] });
  });

  it("names the pieces proved last, newest first", () => {
    expect(lately(WALL).map((p) => p.href)).toEqual([
      "/workshops/zellige?challenge=x",
      "/workshops/loom?challenge=y",
      "/learn/a/1",
    ]);
    expect(lately(WALL, 1)).toHaveLength(1);
    expect(lately(WALL.filter((p) => !p.done))).toEqual([]);
  });
});

describe("the stars that catch the light", () => {
  it("are those laid after the last one this browser saw", () => {
    expect([...laidSince(WALL, "2026-12-01T10:00:00+00:00")]).toEqual([4, 3]);
    expect([...laidSince(WALL, "2026-12-03T10:00:00+00:00")]).toEqual([]);
  });

  it("are the last dozen at most, for a wall opened in this browser for the first time", () => {
    const many = Array.from({ length: 20 }, (_, i) =>
      piece({ href: `/learn/a/${i}`, done: true, at: `2026-12-${String(i + 1).padStart(2, "0")}T10:00:00+00:00` }),
    );
    expect([...laidSince(many, "")]).toEqual([8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);
  });
});

describe("the panel a wall is drawn on", () => {
  it("gives every piece one star, and leaves the places after the last piece empty", () => {
    const wall = ownWall(29);
    expect([wall.cols, wall.rows]).toEqual([8, 4]);
    expect(wall.stars).toHaveLength(32);
    expect(wall.stars.map((s) => s.seat).filter((s) => s !== null)).toEqual(Array.from({ length: 29 }, (_, k) => k));
    expect(wall.stars.slice(29).every((s) => s.seat === null)).toBe(true);
    expect(
      wall.stars.every(
        (s) => s.heart.startsWith("M") && s.almonds.split("Z").length === 9 && s.points.split("Z").length === 9,
      ),
    ).toBe(true);
    // the outline a finger touches is the whole star: sixteen corners, reaching half a cell from its centre
    expect(wall.stars[0].ring.split("L")).toHaveLength(16);
    expect(wall.stars[0].ring.startsWith(`M${Math.round((PITCH / 2) * 1000) / 1000} 0`)).toBe(true);
  });

  it("frames the stars exactly: a panel is whole cells, with half a cross on each edge", () => {
    const wall = ownWall(16);
    expect(wall.box[0]).toBeCloseTo(-PITCH / 2);
    expect(wall.box[2]).toBeCloseTo(8 * PITCH);
    expect(wall.box[3]).toBeCloseTo(2 * PITCH);
    // one cross of four arms at every corner where four cells meet, the edges included
    expect(wall.arms).toHaveLength((8 + 1) * (2 + 1) * 4);
  });

  it("knows which two stars every arm lies between", () => {
    const wall = ownWall(16);
    // an arm inside the panel touches two neighbouring places; one on the edge touches a single place
    const inside = wall.arms.filter((arm) => arm.between[0] !== null && arm.between[1] !== null);
    expect(
      inside.every((arm) => {
        const [a, b] = arm.between as [number, number];
        return Math.abs(a - b) === 1 || Math.abs(a - b) === wall.cols;
      }),
    ).toBe(true);
    // every place is touched by eight arms: two in each of the four gaps around its star
    const touches = new Map<number, number>();
    for (const arm of wall.arms)
      for (const seat of arm.between) if (seat !== null) touches.set(seat, (touches.get(seat) ?? 0) + 1);
    expect([...touches.values()].every((count) => count === 8)).toBe(true);
    expect(touches.size).toBe(16);
  });

  it("reads from the right in a right-to-left page", () => {
    const ltr = ownWall(10);
    const rtl = ownWall(10, { rtl: true });
    expect(ltr.stars.find((s) => s.seat === 0)).toMatchObject({ col: 0, row: 0 });
    expect(rtl.stars.find((s) => s.seat === 0)).toMatchObject({ col: 7, row: 0 });
    expect(rtl.stars.find((s) => s.seat === 9)).toMatchObject({ col: 6, row: 1 });
  });

  it("widens only when it would get too tall", () => {
    expect([columnsFor(1), columnsFor(40), columnsFor(41), columnsFor(80), columnsFor(81)]).toEqual([8, 8, 10, 10, 12]);
    expect(ownWall(0).stars).toHaveLength(8);
  });

  it("moves along the wall with the arrow keys and stops at its edges", () => {
    expect(stepSeat(0, "forward", 29, 8)).toBe(1);
    expect(stepSeat(0, "back", 29, 8)).toBe(0);
    expect(stepSeat(3, "down", 29, 8)).toBe(11);
    expect(stepSeat(27, "down", 29, 8)).toBe(27);
    expect(stepSeat(11, "up", 29, 8)).toBe(3);
    expect(stepSeat(3, "up", 29, 8)).toBe(3);
    expect(stepSeat(12, "first", 29, 8)).toBe(0);
    expect(stepSeat(12, "last", 29, 8)).toBe(28);
    expect(stepSeat(28, "forward", 29, 8)).toBe(28);
    expect(stepSeat(0, "forward", 0, 8)).toBe(0);
  });
});

describe("advice", () => {
  it("keeps a reason the page does not know yet", () => {
    expect(adviceKind("continue")).toBe("continue");
    expect(adviceKind("something_new")).toBe("other");
  });
});

const course = (done: string[], last: string | null): BoardCourse => ({
  id: "c",
  slug: "walls",
  title: "Walls",
  description: "",
  difficulty: "beginner",
  minutes: 30,
  lesson_count: 2,
  languages: ["en"],
  served_language: "en",
  origin: "editorial",
  is_sample: false,
  version: 1,
  workshop_slug: null,
  craft_id: "x",
  outline: [
    { id: "l1", slug: "one", title: "One", minutes: 10 },
    { id: "l2", slug: "two", title: "Two", minutes: 20 },
  ],
  progress: { percent: done.length * 50, completed_lessons: done, last_lesson_id: last, completed: done.length === 2 },
  percent: done.length * 50,
  resume: "/learn/walls/one",
  last_accessed_at: null,
  completed: done.length === 2,
});

describe("the door of a started course", () => {
  it("opens the first lesson not finished, not the one last visited", () => {
    expect(courseDoor(course(["l1"], "l1"))).toEqual({ href: "/learn/walls/two", state: "continue" });
    expect(courseDoor(course([], "l2"))).toEqual({ href: "/learn/walls/two", state: "continue" });
  });

  it("leads back to the course page once every lesson is finished", () => {
    expect(courseDoor(course(["l1", "l2"], "l2"))).toEqual({ href: "/courses/walls", state: "again" });
  });

  it("starts an enrolment nobody has opened a lesson of", () => {
    expect(courseDoor(course([], null))).toEqual({ href: "/learn/walls/one", state: "start" });
    expect(courseDoor({ ...course([], null), outline: [] })).toEqual({ href: "/courses/walls", state: "start" });
  });
});

const skill = (slug: string, craft: string, state: SkillRow["state"]): SkillRow => ({
  id: slug,
  slug,
  name: slug,
  language: "en",
  difficulty: "beginner",
  craft_slug: craft,
  craft_name: craft.toUpperCase(),
  exercises: 3,
  proven: state === "solid" ? 3 : state === "growing" ? 1 : 0,
  tried: state === "untouched" ? 0 : 3,
  mastery: state === "solid" ? 1 : state === "growing" ? 0.3 : 0,
  state,
  mistakes: [],
});

describe("skills by craft", () => {
  it("puts the crafts a learner has touched first and keeps the order inside each", () => {
    const groups = skillGroups([
      skill("a", "wood", "untouched"),
      skill("b", "wood", "untouched"),
      skill("c", "cloth", "growing"),
      skill("d", "cloth", "solid"),
      skill("e", "clay", "untouched"),
    ]);
    expect(groups.map((g) => [g.craft, g.name, g.skills.map((s) => s.slug).join(""), g.solid, g.growing])).toEqual([
      ["cloth", "CLOTH", "cd", 1, 1],
      ["wood", "WOOD", "ab", 0, 0],
      ["clay", "CLAY", "e", 0, 0],
    ]);
    expect(skillGroups([])).toEqual([]);
  });
});

const step = (done: boolean, minutes: number, type: PathItem["type"] = "lesson"): PathItem => ({
  type,
  title: `${type} ${minutes}`,
  minutes,
  href: `/x/${minutes}`,
  done,
});

describe("where a learner stands on a path", () => {
  it("is new before the first step", () => {
    expect(standing([step(false, 5), step(false, 3, "challenge")])).toMatchObject({
      done: 0,
      total: 2,
      minutes: 8,
      left: 8,
      position: 1,
      state: "new",
    });
  });

  it("points at the first step not taken, even after a later one", () => {
    const where = standing([step(true, 5), step(false, 3, "challenge"), step(true, 7)]);
    expect(where).toMatchObject({ done: 2, total: 3, minutes: 15, left: 3, position: 2, state: "going" });
    expect(where.next?.href).toBe("/x/3");
  });

  it("is walked when every step is taken, and never for an empty path", () => {
    expect(standing([step(true, 5), step(true, 3)])).toMatchObject({
      next: null,
      left: 0,
      position: 2,
      state: "walked",
    });
    expect(standing([])).toMatchObject({ done: 0, total: 0, next: null, state: "new" });
  });
});

describe("what a person types in their profile", () => {
  it("reads interests one per comma or line, in Latin or Arabic punctuation", () => {
    expect(interestsFrom("zellige,  cedar   joinery\nweaving")).toEqual(["zellige", "cedar joinery", "weaving"]);
    expect(interestsFrom("الزليج، النسيج؛ الخشب")).toEqual(["الزليج", "النسيج", "الخشب"]);
  });

  it("drops blanks and repeats, and stops at what the server takes", () => {
    expect(interestsFrom("a, ,A,, b ,")).toEqual(["a", "b"]);
    expect(interestsFrom(Array.from({ length: 20 }, (_, i) => `craft ${i}`).join(","))).toHaveLength(12);
    expect(interestsFrom("x".repeat(300))[0]).toHaveLength(120);
    expect(interestsFrom("")).toEqual([]);
  });
});

describe("naming the device of a session", () => {
  it("recognises the common browsers and systems", () => {
    expect(
      device(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
      ),
    ).toEqual({ browser: "Edge", system: "Windows" });
    expect(
      device(
        "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
      ),
    ).toEqual({ browser: "Chrome", system: "Android" });
    expect(
      device(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
      ),
    ).toEqual({ browser: "Safari", system: "iOS" });
    expect(device("Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0")).toEqual({
      browser: "Firefox",
      system: "Linux",
    });
  });

  it("says nothing it does not know", () => {
    expect(device("python-httpx/0.28")).toEqual({ browser: "", system: "" });
    expect(device("")).toEqual({ browser: "", system: "" });
  });
});

describe("what a milestone takes", () => {
  const wall: WallPiece[] = [
    piece({ href: "/learn/a/1" }),
    piece({
      kind: "challenge",
      href: "/workshops/zellige?challenge=almond-ring",
      title: "Set the eight almonds",
      within: "Zellige Studio",
    }),
    piece({
      kind: "challenge",
      href: "/workshops/zellige?challenge=swirl",
      title: "A swirl",
      within: "Zellige Studio",
    }),
  ];

  it("names the exercise and its bench as the wall names them", () => {
    expect(markHow("first_star", wall)).toEqual({
      how: "exercise",
      bench: "Zellige Studio",
      exercise: "Set the eight almonds",
    });
    expect(markHow("every_challenge", wall)).toEqual({ how: "every_challenge", bench: "Zellige Studio" });
  });

  it("promises no bench that is closed today", () => {
    expect(markHow("first_cloth", wall)).toEqual({ how: "generic" });
    expect(markHow("every_challenge", [])).toBeNull();
  });

  it("states the fixed rules, and says nothing of a milestone it does not know", () => {
    expect(markHow("curious", [])).toEqual({ how: "curious" });
    expect(markHow("ten_plates", [])).toEqual({ how: "ten_plates" });
    expect(markHow("keeper", wall)).toEqual({ how: "keeper" });
    expect(markHow("something_new", wall)).toBeNull();
    expect(markHow("constructor", wall)).toBeNull();
  });
});
