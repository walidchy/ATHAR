import { describe, expect, it } from "vitest";
import { contactHref, letterBody, mailto, reasonFor } from "@/lib/letter";

const asks = { open_questions: ["What are the 38 names?"] };
const settled = { open_questions: [] };

describe("why someone writes", () => {
  it("is the craft's open question when it has one", () => {
    expect(reasonFor(undefined, asks)).toBe("answer");
    expect(reasonFor(undefined, settled)).toBe("fact");
  });

  it("is what the address says, when the craft allows it", () => {
    expect(reasonFor("fact", asks)).toBe("fact");
    expect(reasonFor("film", asks)).toBe("film");
    expect(reasonFor("answer", settled)).toBe("fact");
    expect(reasonFor(["film", "fact"], settled)).toBe("fact");
  });

  it("needs no craft for a film, and is nothing in particular without either", () => {
    expect(reasonFor("film", null)).toBe("film");
    expect(reasonFor("fact", null)).toBeNull();
    expect(reasonFor(undefined, null)).toBeNull();
  });

  it("is carried by the address of the page", () => {
    expect(contactHref()).toBe("/contact");
    expect(contactHref("stirrups")).toBe("/contact?about=stirrups");
    expect(contactHref("stirrups", "film")).toBe("/contact?about=stirrups&for=film");
    expect(contactHref(undefined, "film")).toBe("/contact?for=film");
  });
});

describe("the letter it begins", () => {
  it("leaves room under each thing it asks", () => {
    expect(letterBody(["Craft: Stirrups"], ["My answer:", "How I know it:"])).toBe(
      "Craft: Stirrups\n\nMy answer:\n\n\nHow I know it:\n\n",
    );
    expect(letterBody([], ["Address of the film:"])).toBe("Address of the film:\n\n");
  });

  it("travels whole in an address, whatever it holds", () => {
    const address = mailto("someone@example.org", "أثر، بخصوص الركابات", "Why 38 & not 40?\nمن أين أعرفه:");
    const query = new URLSearchParams(address.slice(address.indexOf("?")));
    expect(address.startsWith("mailto:someone@example.org?")).toBe(true);
    expect(query.get("subject")).toBe("أثر، بخصوص الركابات");
    expect(query.get("body")).toBe("Why 38 & not 40?\r\nمن أين أعرفه:");
    expect(mailto("someone@example.org", "ATHAR")).toBe("mailto:someone@example.org?subject=ATHAR");
  });
});
