import { describe, expect, it } from "vitest";
import {
  blockers,
  checkDecision,
  decisionBody,
  isWebAddress,
  NOTE_MIN,
  refusal,
  shownAddress,
  type Check,
} from "@/lib/review";

const POINTS = ["accuracy", "safety", "sources", "respect"];
const ALL = Object.fromEntries(POINTS.map((point) => [point, true]));
const pass = (...ids: string[]): Check[] => ids.map((id) => ({ id, ok: true, detail: "" }));
const ready = { checks: pass("has_lessons", "cites_sources", "transcript_verified"), craft_published: true };

describe("what stops a lesson from being published", () => {
  it("is nothing when every check passes and the craft is in the atlas", () => {
    expect(blockers(ready)).toEqual([]);
  });

  it("names the checks that fail, in the order the server gave them", () => {
    const checks = [...pass("has_lessons"), { id: "cites_sources", ok: false, detail: "recording" }, ...pass("x")];
    expect(blockers({ checks, craft_published: true })).toEqual(["cites_sources"]);
  });

  it("adds the craft the atlas does not show yet", () => {
    expect(blockers({ ...ready, craft_published: false })).toEqual(["craft_not_in_atlas"]);
  });
});

describe("a decision before it leaves", () => {
  it("publishes only once every point is ticked by hand", () => {
    expect(checkDecision("approved", ready, POINTS, ALL, "")).toEqual([]);
    expect(checkDecision("approved", ready, POINTS, { ...ALL, respect: false }, "")).toEqual(["unchecked"]);
    expect(checkDecision("approved", ready, POINTS, {}, "A long enough note.")).toEqual(["unchecked"]);
  });

  it("does not publish what a program found wrong, even with every point ticked", () => {
    const lesson = { ...ready, craft_published: false };
    expect(checkDecision("approved", lesson, POINTS, ALL, "")).toEqual(["blocked"]);
    expect(checkDecision("approved", lesson, POINTS, {}, "")).toEqual(["blocked", "unchecked"]);
  });

  it("asks for a note the author can act on when the answer is not yes", () => {
    expect(checkDecision("changes_requested", ready, POINTS, {}, "")).toEqual(["notes"]);
    expect(checkDecision("changes_requested", ready, POINTS, {}, "   ok   ")).toEqual(["notes"]);
    expect(checkDecision("rejected", ready, POINTS, ALL, "x".repeat(NOTE_MIN - 1))).toEqual(["notes"]);
    expect(checkDecision("rejected", ready, POINTS, {}, "x".repeat(NOTE_MIN))).toEqual([]);
  });

  it("can be sent back whatever the checks say: that is what sending back is for", () => {
    const lesson = { checks: [{ id: "has_assessment", ok: false, detail: "" }], craft_published: false };
    expect(checkDecision("changes_requested", lesson, POINTS, {}, "Name the clay you use.")).toEqual([]);
  });
});

describe("what is sent with a decision", () => {
  it("keeps which points the reviewer was satisfied with, and nothing the server did not ask about", () => {
    expect(decisionBody("changes_requested", POINTS, { accuracy: true, made_up: true }, "  Name the clay.  ")).toEqual({
      decision: "changes_requested",
      notes: "Name the clay.",
      checklist: { accuracy: true, safety: false, sources: false, respect: false },
    });
  });
});

describe("the server's refusal to publish", () => {
  it("is read into the checks that fail and the points left unticked", () => {
    expect(refusal({ message: "no", failed: ["craft_not_in_atlas"], unchecked: ["respect"] })).toEqual({
      failed: ["craft_not_in_atlas"],
      unchecked: ["respect"],
    });
    expect(refusal({ message: "no", unchecked: ["sources", 4] })).toEqual({ failed: [], unchecked: ["sources"] });
  });

  it("is not found in an answer of another shape", () => {
    expect(refusal("This lesson is not waiting for a review.")).toBeNull();
    expect(refusal(null)).toBeNull();
    expect(refusal({ message: "no" })).toBeNull();
  });
});

describe("the address a visitor gave", () => {
  it("is shown as the place it leads to", () => {
    expect(shownAddress("https://www.example.org/tadelakt/")).toBe("example.org/tadelakt");
    expect(shownAddress("http://example.org/?q=tadelakt")).toBe("example.org/?q=tadelakt");
    expect(shownAddress("https://example.org/" + "a".repeat(80))).toHaveLength(60);
  });

  it("is left as written when it is not an address", () => {
    expect(shownAddress("see the museum")).toBe("see the museum");
  });

  it("becomes a link only when it is an address of the web", () => {
    expect(isWebAddress("https://example.org")).toBe(true);
    expect(isWebAddress(" HTTP://example.org")).toBe(true);
    expect(isWebAddress("javascript:alert(1)")).toBe(false);
    expect(isWebAddress("data:text/html,x")).toBe(false);
    expect(isWebAddress("example.org")).toBe(false);
  });
});
