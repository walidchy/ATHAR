import { describe, expect, it } from "vitest";
import {
  blank,
  cited,
  exchanges,
  following,
  found,
  lessonHref,
  moved,
  originOf,
  paragraphs,
  ready,
  repeats,
  restored,
  resume,
  segmentAt,
  startTime,
  tongue,
  webLink,
  youtubeEmbed,
  type CourseProgress,
  type MentorMessage,
  type Question,
  type Segment,
} from "@/lib/learn";

const LESSONS = [
  { id: "l1", slug: "one" },
  { id: "l2", slug: "two" },
  { id: "l3", slug: "three" },
];
const progress = (done: string[], last: string | null): CourseProgress => ({
  percent: (done.length / 3) * 100,
  completed_lessons: done,
  last_lesson_id: last,
  completed: done.length === 3,
});

describe("picking a course up again", () => {
  it("starts a visitor, and a learner who has not begun, at the first lesson", () => {
    expect(resume(LESSONS, null)).toEqual({ slug: "one", state: "start" });
    expect(resume(LESSONS, progress([], null))).toEqual({ slug: "one", state: "start" });
  });

  it("goes back to the lesson that was left unfinished", () => {
    expect(resume(LESSONS, progress(["l1"], "l2"))).toEqual({ slug: "two", state: "continue" });
    expect(resume(LESSONS, progress([], "l3"))).toEqual({ slug: "three", state: "continue" });
  });

  it("moves on from a finished lesson to the next unfinished one", () => {
    expect(resume(LESSONS, progress(["l1", "l2"], "l2"))).toEqual({ slug: "three", state: "continue" });
  });

  it("wraps round to a lesson that was skipped", () => {
    expect(resume(LESSONS, progress(["l2", "l3"], "l3"))).toEqual({ slug: "one", state: "continue" });
  });

  it("offers a finished course again from the start", () => {
    expect(resume(LESSONS, progress(["l1", "l2", "l3"], "l3"))).toEqual({ slug: "one", state: "again" });
  });

  it("survives a last lesson that the new version of the course no longer has", () => {
    expect(resume(LESSONS, progress(["l1"], "gone"))).toEqual({ slug: "two", state: "continue" });
  });

  it("has nowhere to send anyone in an empty course", () => {
    expect(resume([], null)).toBeNull();
  });

  it("offers the next lesson after this one, finished or not", () => {
    expect(following(LESSONS, "l1", null)).toEqual({ lesson: LESSONS[1], left: false });
    expect(following(LESSONS, "l2", new Set(["l1", "l3"]))).toEqual({ lesson: LESSONS[2], left: false });
  });

  it("goes back from the last lesson to the first one left unfinished", () => {
    expect(following(LESSONS, "l3", new Set(["l1"]))).toEqual({ lesson: LESSONS[1], left: true });
    // the lesson the reader is in is not one to go back to
    expect(following(LESSONS, "l3", new Set(["l1", "l2"]))).toBeNull();
    expect(following(LESSONS, "l3", new Set(["l1", "l2", "l3"]))).toBeNull();
  });

  it("calls nothing unfinished for a visitor, of whom nothing is kept", () => {
    expect(following(LESSONS, "l3", null)).toBeNull();
  });

  it("writes the address of a lesson", () => {
    expect(lessonHref("reading-a-cloth", "over-under")).toBe("/learn/reading-a-cloth/over-under");
  });
});

const question = (type: Question["type"], extra: Partial<Question> = {}): Question => ({
  id: `q-${type}`,
  type,
  prompt: "?",
  unit: "",
  figure: null,
  options: [
    { key: "a", label: "A" },
    { key: "b", label: "B" },
    { key: "c", label: "C" },
  ],
  ...extra,
});

describe("answers before they are sent", () => {
  it("starts every kind of question empty, and an order as it was served", () => {
    expect(blank(question("number"))).toBe("");
    expect(blank(question("single"))).toBe("");
    expect(blank(question("multiple"))).toEqual([]);
    expect(blank(question("match"))).toEqual({});
    expect(blank(question("order"))).toEqual(["a", "b", "c"]);
  });

  it("takes a number written with a point or a comma, and nothing else", () => {
    const q = question("number", { options: [] });
    for (const good of ["45", " 45 ", "45.5", "45,5", "-3", "+7"]) expect(ready(q, good), good).toBe(true);
    for (const bad of ["", " ", "forty", "4 5", "45°", "1e3", ".", "4.", "1,2,3"])
      expect(ready(q, bad), bad).toBe(false);
    expect(ready(q, undefined)).toBe(false);
    expect(ready(q, ["45"])).toBe(false);
  });

  it("wants one of the options for a single choice", () => {
    expect(ready(question("single"), "b")).toBe(true);
    expect(ready(question("single"), "z")).toBe(false);
    expect(
      ready(
        question("true_false", {
          options: [
            { key: "true", label: "True" },
            { key: "false", label: "False" },
          ],
        }),
        "false",
      ),
    ).toBe(true);
  });

  it("wants at least one known option for a multiple choice", () => {
    expect(ready(question("multiple"), [])).toBe(false);
    expect(ready(question("multiple"), ["a", "c"])).toBe(true);
    expect(ready(question("multiple"), ["a", "z"])).toBe(false);
  });

  it("wants every option exactly once in an order", () => {
    expect(ready(question("order"), ["c", "a", "b"])).toBe(true);
    expect(ready(question("order"), ["c", "a"])).toBe(false);
    expect(ready(question("order"), ["c", "a", "a"])).toBe(false);
  });

  it("wants a partner for every item of a match", () => {
    const q = question("match", {
      targets: [
        { key: "1", label: "one" },
        { key: "2", label: "two" },
        { key: "3", label: "three" },
      ],
    });
    expect(ready(q, { a: "1", b: "2" })).toBe(false);
    expect(ready(q, { a: "1", b: "2", c: "3" })).toBe(true);
    expect(ready(q, { a: "1", b: "2", c: "9" })).toBe(false);
    // two items may point at the same partner: whether that is right is for the server to say
    expect(ready(q, { a: "1", b: "1", c: "1" })).toBe(true);
    expect(ready(q, ["1", "2", "3"])).toBe(false);
  });

  it("moves one item of an order by one place and stops at both ends", () => {
    expect(moved(["a", "b", "c"], 0, 1)).toEqual(["b", "a", "c"]);
    expect(moved(["a", "b", "c"], 2, -1)).toEqual(["a", "c", "b"]);
    expect(moved(["a", "b", "c"], 0, -1)).toEqual(["a", "b", "c"]);
    expect(moved(["a", "b", "c"], 2, 1)).toEqual(["a", "b", "c"]);
    const list = ["a", "b"];
    expect(moved(list, 0, 1)).not.toBe(list);
  });
});

describe("answers put aside while signing in", () => {
  const questions = [
    question("number", { options: [] }),
    question("single"),
    question("multiple"),
    question("order"),
    question("match", { targets: [{ key: "1", label: "one" }] }),
  ];

  it("takes back what fits each question", () => {
    const stash = {
      "q-number": "45",
      "q-single": "b",
      "q-multiple": ["a"],
      "q-order": ["c", "b", "a"],
      "q-match": { a: "1" },
    };
    expect(restored(JSON.stringify(stash), questions)).toEqual(stash);
  });

  it("drops what is broken, foreign or of the wrong shape", () => {
    expect(restored(null, questions)).toEqual({});
    expect(restored("{not json", questions)).toEqual({});
    expect(restored("[1,2]", questions)).toEqual({});
    expect(restored('"text"', questions)).toEqual({});
    const stash = {
      "q-number": ["45"],
      "q-single": 3,
      "q-multiple": "a",
      "q-order": ["c", "b"],
      "q-match": ["1"],
      other: "x",
    };
    expect(restored(JSON.stringify(stash), questions)).toEqual({});
    expect(restored(JSON.stringify({ "q-number": "9".repeat(41) }), questions)).toEqual({});
    expect(restored(JSON.stringify({ "q-match": { a: 1 } }), questions)).toEqual({});
  });
});

const TALK: Segment[] = [
  { start: 0, end: 4, text: "The tile is glazed, then fired." },
  { start: 4, end: 9.5, text: "Le maâlem pose les pièces face cachée." },
  { start: 12, end: 20, text: "يُفرَش الجبس على ظهور القطع." },
];

describe("the words of a recording", () => {
  it("knows which sentence is being spoken", () => {
    expect(segmentAt(TALK, 0)).toBe(0);
    expect(segmentAt(TALK, 3.99)).toBe(0);
    expect(segmentAt(TALK, 4)).toBe(1);
    expect(segmentAt(TALK, 19.9)).toBe(2);
  });

  it("knows a silence from a sentence", () => {
    expect(segmentAt(TALK, 10)).toBe(-1);
    expect(segmentAt(TALK, 20)).toBe(-1);
    expect(segmentAt(TALK, -1)).toBe(-1);
    expect(segmentAt([], 3)).toBe(-1);
  });

  it("finds a word whatever its case, its accents or its vowel marks", () => {
    expect(found(TALK, "GLAZED")).toEqual([0]);
    expect(found(TALK, "maalem")).toEqual([1]);
    expect(found(TALK, "pieces cachee")).toEqual([1]);
    expect(found(TALK, "يفرش")).toEqual([2]);
    expect(found(TALK, "the")).toEqual([0]);
  });

  it("finds nothing for an empty search or a word nobody said", () => {
    expect(found(TALK, "  ")).toEqual([]);
    expect(found(TALK, "cedar")).toEqual([]);
  });

  it("reads the second to start from out of an address", () => {
    expect(startTime("83")).toBe(83);
    expect(startTime(["12.9", "40"])).toBe(12);
    for (const none of [undefined, "", "abc", "-5", "0", "99999999", "Infinity"]) expect(startTime(none)).toBe(0);
  });

  it("only builds a player address for something that looks like a YouTube id", () => {
    expect(youtubeEmbed("dQw4w9WgXcQ")).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0");
    expect(youtubeEmbed("dQw4w9WgXcQ", 75.8)).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&start=75");
    for (const bad of [null, undefined, "", "abc", "a b c d e f", "../../evil", 'x"onload=alert(1)', "a".repeat(30)])
      expect(youtubeEmbed(bad)).toBeNull();
  });
});

describe("the mentor's words", () => {
  it("cuts an answer at the marks that point to its sources", () => {
    expect(cited("Set them face down [2]. Then plaster [1][3].", 3)).toEqual([
      "Set them face down ",
      2,
      ". Then plaster ",
      1,
      3,
      ".",
    ]);
  });

  it("leaves a number in brackets alone when no source stands behind it", () => {
    expect(cited("A rail of [24] mm, see [1].", 1)).toEqual(["A rail of [24] mm, see ", 1, "."]);
    expect(cited("Nothing to cite [0].", 2)).toEqual(["Nothing to cite [0]."]);
    expect(cited("Plain words.", 0)).toEqual(["Plain words."]);
    expect(cited("", 3)).toEqual([]);
  });

  it("splits a lesson text into its paragraphs", () => {
    expect(paragraphs("One.\n\nTwo.\n \nThree.\n")).toEqual(["One.", "Two.", "Three."]);
    expect(paragraphs("  ")).toEqual([]);
  });

  it("knows a title that only repeats the words under it", () => {
    expect(repeats("I soak the reed for one…", "First, I soak the reed for one night in cold water.")).toBe(true);
    expect(repeats("Tremper le jonc", "D'abord,  tremper\nle JONC une nuit.")).toBe(true);
    expect(repeats("Soaking", "I leave the reed in water for one night.")).toBe(false);
  });
});

describe("webLink", () => {
  it("keeps a web address", () => {
    expect(webLink("https://en.wikipedia.org/wiki/Zellij")).toBe("https://en.wikipedia.org/wiki/Zellij");
    expect(webLink("  HTTP://example.org/a ")).toBe("HTTP://example.org/a");
  });

  it("refuses anything that is not one", () => {
    expect(webLink("javascript:alert(1)")).toBeNull();
    expect(webLink("data:text/html,<p>x</p>")).toBeNull();
    expect(webLink("//example.org")).toBeNull();
    expect(webLink("")).toBeNull();
    expect(webLink(null)).toBeNull();
  });
});

describe("where a course comes from", () => {
  it("names lessons written by the team", () => {
    expect(originOf({ origin: "editorial", is_sample: false })).toBe("editorial");
  });

  it("names a contributor's recording", () => {
    expect(originOf({ origin: "recording", is_sample: false })).toBe("recording");
  });

  it("never calls a sample a practitioner's recording", () => {
    expect(originOf({ origin: "recording", is_sample: true })).toBe("sample");
  });

  it("falls back to the modest name for an origin it does not know", () => {
    expect(originOf({ origin: "something-new" })).toBe("editorial");
  });
});

describe("words that are not in the language of the page", () => {
  it("leaves words in the reader's language alone", () => {
    expect(tongue("fr", "fr")).toEqual({});
  });

  it("names the language and lets the letters choose the direction", () => {
    expect(tongue("fr", "ar")).toEqual({ lang: "fr", dir: "auto" });
    expect(tongue("ary", "en")).toEqual({ lang: "ary", dir: "auto" });
  });

  it("says nothing when the language is not known", () => {
    expect(tongue(null, "en")).toEqual({});
    expect(tongue("", "en")).toEqual({});
  });
});

describe("a conversation with the mentor", () => {
  const turn = (id: string, role: "user" | "assistant"): MentorMessage => ({
    id,
    role,
    mode: "explain",
    content: id,
    citations: [],
    grounding: "",
    engine: "",
    payload: {},
    helpful: null,
    created_at: "2026-01-01T00:00:00Z",
  });

  it("pairs each question with its answer, the latest first", () => {
    const shown = exchanges([turn("q1", "user"), turn("a1", "assistant"), turn("q2", "user"), turn("a2", "assistant")]);
    expect(shown.map((item) => [item.asked?.id, item.answers.map((answer) => answer.id)])).toEqual([
      ["q2", ["a2"]],
      ["q1", ["a1"]],
    ]);
  });

  it("shows a question that is still waiting for its answer", () => {
    const shown = exchanges([turn("q1", "user"), turn("a1", "assistant"), turn("q2", "user")]);
    expect(shown[0]).toEqual({ id: "q2", asked: expect.objectContaining({ id: "q2" }), answers: [] });
  });

  it("keeps an answer that came without a question", () => {
    expect(exchanges([turn("a0", "assistant")])).toEqual([
      { id: "a0", asked: null, answers: [expect.objectContaining({ id: "a0" })] },
    ]);
  });

  it("is empty before anything was asked", () => {
    expect(exchanges([])).toEqual([]);
  });
});
