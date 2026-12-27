import { describe, expect, it } from "vitest";
import type { World } from "@/lib/types";
import { mapOf, own } from "@/lib/world";

const lesson = (slug: string, done = false) => ({ id: slug, slug, title: slug.toUpperCase(), done });
const exercise = (id: string, taught: string | null, attempts = 0, passed = false) => ({
  id,
  title: id.toUpperCase(),
  attempts,
  passed,
  lesson: taught && { href: `/learn/wall/${taught}` },
});

/** As much of a craft as its map is drawn from: a course, its bench, a project, and one recording with its own. */
const craft = {
  recordings: [{ id: "film" }],
  courses: [
    { slug: "wall", source_id: null, outline: [lesson("one", true), lesson("two"), lesson("three")] },
    { slug: "drafted", source_id: "film", outline: [lesson("recording")] },
  ],
  workshops: [
    {
      slug: "bench",
      source_id: null,
      challenges: [
        exercise("free", null),
        exercise("second", "two", 2),
        exercise("first", "one", 1, true),
        exercise("lost", "a-lesson-that-left"),
      ],
    },
    { slug: "gestures", source_id: "film", challenges: [exercise("order", "one")] },
  ],
  projects: [
    {
      slug: "panel",
      title: "PANEL",
      href: "/workshops/bench?project=panel",
      passed: false,
      kept: 1,
      prerequisites: [
        { type: "lesson", href: "/learn/wall/three" },
        { type: "challenge", workshop: "bench", challenge: "second" },
        { type: "challenge", workshop: "closed", challenge: "gone" },
      ],
    },
  ],
} as unknown as World;

describe("the map of a craft", () => {
  const map = mapOf(craft);

  it("holds what ATHAR wrote; what was made of a recording stays beside the recording", () => {
    expect(own(craft, craft.courses).map((course) => course.slug)).toEqual(["wall"]);
    expect(own(craft, craft.workshops).map((bench) => bench.slug)).toEqual(["bench"]);
    expect(map.lessons.map((node) => node.title)).toEqual(["ONE", "TWO", "THREE"]);
    expect(map.exercises.map((node) => node.id)).not.toContain("gestures:order");
  });

  it("puts the exercises in the order of the lessons that teach them, the others last as they came", () => {
    expect(map.exercises.map((node) => node.id)).toEqual(["bench:first", "bench:second", "bench:free", "bench:lost"]);
  });

  it("draws only lines between two things that are there", () => {
    expect(map.edges).toEqual([
      { from: "/learn/wall/one", to: "bench:first" },
      { from: "/learn/wall/two", to: "bench:second" },
      { from: "/learn/wall/three", to: "panel", far: true },
      { from: "bench:second", to: "panel", far: false },
    ]);
  });

  it("tells what is done, what is begun, and where each star leads", () => {
    expect(map.lessons.map((node) => node.done)).toEqual([true, false, false]);
    expect(map.exercises.slice(0, 3).map((node) => [node.done, node.begun])).toEqual([
      [true, true],
      [false, true],
      [false, false],
    ]);
    expect(map.exercises[1]!.href).toBe("/workshops/bench?challenge=second");
    expect(map.projects).toEqual([
      { id: "panel", title: "PANEL", href: "/workshops/bench?project=panel", done: false, begun: true },
    ]);
  });
});
