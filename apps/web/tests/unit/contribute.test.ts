import { describe, expect, it } from "vitest";
import { checkNomination, type NominationDraft } from "@/lib/contribute";

describe("a craft someone names", () => {
  const draft = (changes: Partial<NominationDraft> = {}): NominationDraft => ({
    name: "Tannage au tan de Taroudant",
    place: "Taroudant",
    description: "Les peaux sont tannées dans des fosses avec l'écorce de mimosa.",
    relation: "witness",
    evidence_url: "",
    ...changes,
  });

  it("can be sent with a name and a few words about it", () => {
    expect(checkNomination(draft())).toEqual([]);
    expect(checkNomination(draft({ evidence_url: "https://example.org/tannage" }))).toEqual([]);
  });

  it("names every field that stops it, in the order of the form", () => {
    expect(checkNomination(draft({ name: " a ", description: "trop court", evidence_url: "pas un lien" }))).toEqual([
      "name",
      "description",
      "evidence_url",
    ]);
    expect(checkNomination(draft({ evidence_url: "ftp://example.org/x" }))).toEqual(["evidence_url"]);
  });
});
