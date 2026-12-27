import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { heldState, readDraft, takeUp, writeDraft, type Shop, type StudioChallenge } from "@/lib/studio";

const challenge = { id: "eight-points", start: [] } as unknown as StudioChallenge;
const bare = { tiles: [] };
const older = { tiles: ["one"] };
const newer = { tiles: ["one", "two"] };
const NOON = "2026-01-01T12:00:00.5+00:00";
const EVENING = "2026-01-01T19:00:00+00:00";
/** A zellige bench on which the server has held `state` since noon, or holds nothing. */
const shop = (state?: Record<string, unknown>) =>
  ({
    slug: "zellige",
    kind: "zellige",
    sessions: state
      ? { "eight-points": { state, best_score: 0, passed: false, attempts: 1, hints_used: 0, kept_at: NOON } }
      : ({} as Shop["sessions"]),
  }) as unknown as Shop;

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => void kept.set(key, value),
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

const draft = (state: Record<string, unknown>, by: string | null, sent: string | null = null) =>
  writeDraft("zellige", "eight-points", { state, by, sent });

describe("taking an exercise up", () => {
  it("starts on a bare bench when nobody has touched it", () => {
    expect(takeUp(shop(), challenge, null)).toEqual(bare);
    expect(takeUp(shop({}), challenge, "nour")).toEqual(bare);
    expect(heldState(shop({}), challenge, "nour")).toEqual(bare);
  });

  it("goes on from the account, wherever the work was done last", () => {
    draft(older, "nour", "2026-01-01T08:00:00+00:00");
    expect(takeUp(shop(newer), challenge, "nour")).toEqual(newer);
    expect(heldState(shop(newer), challenge, "nour")).toEqual(newer);
  });

  it("goes on from what this browser sent last when the page itself is older", () => {
    draft(newer, "nour", EVENING);
    for (const page of [shop(older), shop()]) {
      expect(takeUp(page, challenge, "nour")).toEqual(newer);
      expect(heldState(page, challenge, "nour")).toEqual(newer);
    }
    expect(heldState(shop(older), challenge, "sami")).toEqual(older);
  });

  it("goes on from this browser when the account never received the work", () => {
    draft(newer, "nour");
    expect(takeUp(shop(older), challenge, "nour")).toEqual(newer);
  });

  it("finds a visitor's draft again, also after signing in", () => {
    draft(newer, null);
    expect(takeUp(shop(), challenge, null)).toEqual(newer);
    expect(takeUp(shop(), challenge, "nour")).toEqual(newer);
  });

  it("does not lay a visitor's draft over the work an account holds", () => {
    draft(newer, null);
    expect(takeUp(shop(older), challenge, "nour")).toEqual(older);
  });

  it("never shows one person the draft of another", () => {
    draft(newer, "nour");
    expect(takeUp(shop(), challenge, "sami")).toEqual(bare);
    expect(takeUp(shop(older), challenge, "sami")).toEqual(older);
    expect(takeUp(shop(), challenge, null)).toEqual(bare);
  });
});

describe("a draft in this browser", () => {
  it("is ignored when it cannot be read", () => {
    window.localStorage.setItem("athar:bench:zellige:eight-points", "{half a line");
    expect(readDraft("zellige", "eight-points")).toBeNull();
    window.localStorage.setItem("athar:bench:zellige:eight-points", JSON.stringify({ tiles: [] }));
    expect(readDraft("zellige", "eight-points")).toBeNull();
  });

  it("costs only itself in a browser that keeps nothing", () => {
    const closed = () => {
      throw new Error("closed");
    };
    vi.stubGlobal("window", { localStorage: { getItem: closed, setItem: closed } });
    expect(() => draft(newer, null)).not.toThrow();
    expect(takeUp(shop(), challenge, null)).toEqual(bare);
  });
});
