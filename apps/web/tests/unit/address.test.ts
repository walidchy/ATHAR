import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { keepInAddress, queryOf, writeAddress } from "@/lib/address";

/** A window showing one page, with the entry of the history it stands on. */
const replaceState = vi.fn();
const at = (pathname: string, search = "", hash = "") => vi.stubGlobal("location", { pathname, search, hash });

beforeEach(() => {
  vi.useFakeTimers();
  replaceState.mockReset();
  vi.stubGlobal("history", { replaceState });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("a query", () => {
  it("leaves out what is empty", () => {
    expect(queryOf({ q: "zellige", level: "", project: null })).toBe("?q=zellige");
    expect(queryOf({ q: "  ", project: null })).toBe("");
  });

  it("writes what an address may not hold as it is", () => {
    expect(queryOf({ q: "bois & زليج" })).toBe("?q=bois+%26+%D8%B2%D9%84%D9%8A%D8%AC");
  });
});

describe("the address of the page on screen", () => {
  it("is written once the page is mounted, not while it mounts: the router is not listening before that", () => {
    at("/workshops/zellige");
    writeAddress("/workshops/zellige?challenge=almond-ring");
    expect(replaceState).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(replaceState).toHaveBeenCalledExactlyOnceWith(null, "", "/workshops/zellige?challenge=almond-ring");
  });

  it("is left alone when it already says what is shown, with the place it names", () => {
    at("/crafts", "?q=zel", "#list");
    keepInAddress("/crafts", "?q=zel");
    vi.runAllTimers();
    expect(replaceState).not.toHaveBeenCalled();
  });

  it("loses its query with the last filter", () => {
    at("/crafts", "?q=zel", "#list");
    keepInAddress("/crafts", "");
    vi.runAllTimers();
    expect(replaceState).toHaveBeenCalledExactlyOnceWith(null, "", "/crafts");
  });

  it("is not written when it was called off", () => {
    at("/crafts");
    keepInAddress("/crafts", "?q=zel")();
    vi.runAllTimers();
    expect(replaceState).not.toHaveBeenCalled();
  });

  it("is not given to the page somebody has gone back to meanwhile", () => {
    at("/films");
    const written = vi.fn();
    keepInAddress("/films", "", written);
    at("/workshops/loom", "?challenge=twill");
    vi.runAllTimers();
    expect(replaceState).not.toHaveBeenCalled();
    expect(written).not.toHaveBeenCalled();
  });
});
