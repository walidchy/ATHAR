import { describe, expect, it } from "vitest";
import { formatMonth } from "@/lib/format";

describe("a month", () => {
  it("is written in words, in the reader's language", () => {
    expect(formatMonth("2026-06", "en")).toBe("June 2026");
    expect(formatMonth("2026-06", "fr")).toBe("juin 2026");
    expect(formatMonth("2026-06", "ar")).toBe("يونيو 2026");
  });

  it("leaves alone what is not a year and a month", () => {
    expect(formatMonth("2025", "en")).toBe("2025");
    expect(formatMonth("June 2026", "fr")).toBe("June 2026");
    expect(formatMonth("", "ar")).toBe("");
  });
});
