import { describe, expect, it } from "vitest";
import { formatDate, formatMonth, ltr } from "@/lib/format";

describe("a day", () => {
  it("is written with its month in words, in the reader's language", () => {
    expect(formatDate("2026-12-27T10:00:00Z", "en")).toBe("27 Dec 2026");
    expect(formatDate("2026-12-27T10:00:00Z", "fr")).toBe("27 déc. 2026");
    expect(formatDate("2026-12-27T10:00:00Z", "ar")).toBe("27 دجنبر 2026");
  });

  it("is the same day on the server and in the browser, whatever their clocks", () => {
    const here = process.env.TZ;
    try {
      // late at night in UTC it is already tomorrow in Tokyo, and early in the morning still yesterday in Los Angeles
      for (const zone of ["Asia/Tokyo", "America/Los_Angeles", "UTC"]) {
        process.env.TZ = zone;
        expect(formatDate("2026-12-27T23:30:00Z", "en")).toBe("27 Dec 2026");
        expect(formatDate("2026-12-27T00:30:00Z", "en")).toBe("27 Dec 2026");
        expect(formatDate("2026-12-27T23:30:00Z", "en", true)).toBe("27 Dec 2026, 23:30");
      }
    } finally {
      if (here === undefined) delete process.env.TZ;
      else process.env.TZ = here;
    }
  });

  it("is nothing when there is no date to write", () => {
    expect(formatDate(null, "en")).toBe("");
    expect(formatDate("not a date", "fr")).toBe("");
  });
});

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

describe("a code inside a sentence", () => {
  it("is kept apart from the direction of the words around it", () => {
    expect(ltr("2026-12")).toBe("\u20662026-12\u2069");
    expect(ltr(40)).toBe("\u206640\u2069");
  });
});
