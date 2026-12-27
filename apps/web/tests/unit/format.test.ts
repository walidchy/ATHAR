import { describe, expect, it } from "vitest";
import { capital, dollars, fold, formatDate, formatMonth, listOf, ltr, share } from "@/lib/format";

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

describe("a list", () => {
  it("is joined as each language joins one", () => {
    expect(listOf(["Reviewer"], "en")).toBe("Reviewer");
    expect(listOf(["Administrator", "Reviewer", "Contributor"], "en")).toBe("Administrator, Reviewer and Contributor");
    expect(listOf(["Administrateur", "Relecteur"], "fr")).toBe("Administrateur et Relecteur");
    expect(listOf(["مسؤول", "مراجِع"], "ar")).toBe("مسؤول ومراجِع");
  });
});

describe("a word on its own", () => {
  it("starts with a capital where the script has them", () => {
    expect(capital("français")).toBe("Français");
    expect(capital("étriers")).toBe("Étriers");
    expect(capital("العربية")).toBe("العربية");
  });
});

describe("a share", () => {
  it("is a percentage with one decimal at most, written as the language writes it", () => {
    expect(share(0.818, "en")).toBe("81.8%");
    expect(share(1, "en")).toBe("100%");
    expect(share(0.0606, "fr").replace(/\s/g, " ")).toBe("6,1 %");
    expect(share(0, "ar")).toMatch(/^0/);
  });
});

describe("the letters a search compares", () => {
  it("have no case, no accents, no vowel marks and no hamzas", () => {
    expect(fold("Émail ÇA")).toBe("email ca");
    expect(fold("يُقطَع")).toBe("يقطع");
    expect(fold("الأطلس")).toBe(fold("الاطلس"));
  });
});

describe("an amount", () => {
  it("is written in dollars with Latin figures in every language", () => {
    expect(dollars(2, "en")).toBe("$2.00");
    expect(dollars(0.5, "fr").replace(/\s/g, " ")).toBe("0,50 $");
    expect(dollars(1.25, "ar")).toMatch(/1[.,]25/);
  });
});
