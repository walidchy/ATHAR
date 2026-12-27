import { describe, expect, it } from "vitest";
import { bound } from "@/i18n";
import { MESSAGES } from "@/i18n/messages";

type Node = readonly string[] | { readonly [key: string]: Node };

/** Every sentence of the dictionary with its path, whatever its depth. */
function sentences(node: Node, path = ""): [string, readonly string[]][] {
  if (Array.isArray(node)) return [[path, node as readonly string[]]];
  return Object.entries(node).flatMap(([key, child]) => sentences(child as Node, path ? `${path}.${key}` : key));
}

const all = sentences(MESSAGES as unknown as Node);
const blanks = (text: string) => [...new Set([...text.matchAll(/\{(\w+)\}/g)].map((found) => found[1]))].sort().join();
const PLURAL = /^(zero|one|two|few|many|other):/;

describe("the dictionary", () => {
  it("says every sentence in English, French and Arabic", () => {
    const missing = all.filter(([, forms]) => forms.length !== 3 || forms.some((form) => !form.trim()));
    expect(missing.map(([key]) => key)).toEqual([]);
  });

  it("leaves the same blanks to fill in each language", () => {
    const uneven = all.filter(([, [en, fr, ar]]) => blanks(en) !== blanks(fr) || blanks(en) !== blanks(ar));
    expect(uneven.map(([key]) => key)).toEqual([]);
  });

  it("has a sentence for any number wherever the sentence changes with it", () => {
    // Without "other" a number that fits none of the named forms would print the last form, whatever it says.
    const open = all.filter(([, forms]) =>
      forms.some((form) => PLURAL.test(form) && !form.split("|").some((part) => part.startsWith("other:"))),
    );
    expect(open.map(([key]) => key)).toEqual([]);
  });

  it("never lets a French line break before its punctuation", () => {
    expect(bound("Qui le sait ? « Personne » : 50 % !")).toBe(
      "Qui le sait\u00a0? «\u00a0Personne\u00a0»\u00a0: 50\u00a0%\u00a0!",
    );
    const loose = all.filter(([, [, fr]]) => / [?!:;»%]|« /.test(fr));
    expect(loose.map(([key]) => key)).toEqual([]);
  });

  it("has no Arabic sentence that is still the English one", () => {
    // A sentence made only of blanks ("{n}. {title}") is the same in every language.
    const same = all.filter(([, [en, , ar]]) => en === ar && /[a-z]{4,}/i.test(en.replace(/\{\w+\}/g, "")));
    expect(same.map(([key]) => key)).toEqual([]);
  });
});
