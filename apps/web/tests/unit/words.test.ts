import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { bound, measured } from "@/i18n";
import { BASE, MESSAGES } from "@/i18n/messages";

type Node = readonly string[] | { readonly [key: string]: Node };

/** Every sentence of the dictionary with its path, whatever its depth. */
function sentences(node: Node, path = ""): [string, readonly string[]][] {
  if (Array.isArray(node)) return [[path, node as readonly string[]]];
  return Object.entries(node).flatMap(([key, child]) => sentences(child as Node, path ? `${path}.${key}` : key));
}

const all = sentences(MESSAGES as unknown as Node);
const blanks = (text: string) => [...new Set([...text.matchAll(/\{(\w+)\}/g)].map((found) => found[1]))].sort().join();
const PLURAL = /^(zero|one|two|few|many|other):/;

/** Everything written in the app, except the dictionary itself. */
const SRC = join(__dirname, "../../src");
const source = readdirSync(SRC, { recursive: true, encoding: "utf8" })
  .filter((file) => /\.tsx?$/.test(file) && !/[\\/]messages[\\/]/.test(file))
  .map((file) => readFileSync(join(SRC, file), "utf8"))
  .join("\n");

const found = (pattern: RegExp) => [...new Set([...source.matchAll(pattern)].map((match) => match[1]))];
/** Keys written whole: t("nav.atlas"). */
const whole = new Set(found(/["'`]([a-z]\w*(?:\.\w+)+)["'`]/gi));
/** Keys built on the spot, up to where they change: t(`difficulty.${level}`), and branches read in one go: messages.tongue. */
const starts = [
  ...found(/`([a-z]\w*\.[\w.]*)\$\{/gi),
  ...found(/\bmessages\.(\w+(?:\.\w+)*)/g).map((key) => `${key}.`),
];
const used = (key: string) => whole.has(key) || starts.some((start) => key.startsWith(start));

describe("the dictionary", () => {
  it("keeps no sentence that no page says", () => {
    expect(all.map(([key]) => key).filter((key) => !used(key))).toEqual([]);
  });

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

  it("is never asked for a sentence with blanks without what fills them", () => {
    // weave() is what puts links in the blanks of a sentence, so it takes the sentence as it is
    const bare = new Set(found(/(?<!weave\()\bt\(\s*"([a-z]\w*(?:\.\w+)+)"\s*,?\s*\)/gi));
    const open = all.filter(([key, forms]) => bare.has(key) && (blanks(forms[0]) || PLURAL.test(forms[0])));
    expect(open.map(([key]) => key)).toEqual([]);
  });

  it("never lets a French line break before its punctuation", () => {
    expect(bound("Qui le sait ? « Personne » : 50 % !")).toBe(
      "Qui le sait\u00a0? «\u00a0Personne\u00a0»\u00a0: 50\u00a0%\u00a0!",
    );
    const loose = all.filter(([, [, fr]]) => / [?!:;»%]|« /.test(fr));
    expect(loose.map(([key]) => key)).toEqual([]);
  });

  it("never lets a line break between a number and its unit", () => {
    expect(measured("{n} mm, 5 min")).toBe("{n}\u00a0mm, 5\u00a0min");
    expect(measured("{n} مم")).toBe("{n}\u00a0مم");
    // a word that only begins like a unit is not one
    expect(measured("{n} mines, {n} دروس")).toBe("{n} mines, {n} دروس");
  });

  it("has no Arabic sentence that is still the English one", () => {
    // A sentence made only of blanks ("{n}. {title}") is the same in every language.
    const same = all.filter(([, [en, , ar]]) => en === ar && /[a-z]{4,}/i.test(en.replace(/\{\w+\}/g, "")));
    expect(same.map(([key]) => key)).toEqual([]);
  });
});

interface Part {
  /** The files it brings with it. What it only names as a type is not there when the page runs. */
  brings: string[];
  /** The branches of the dictionary it speaks from, if it speaks in the browser. */
  says: string[];
}

function read(file: string): Part {
  const text = readFileSync(file, "utf8");
  const names = [
    ...text.matchAll(/^(?:import|export)\s+(type\s)?[^;]*?from\s+"([^"]+)"/gm),
    ...text.matchAll(/import\(()"([^"]+)"\)/g),
  ]
    .filter(([, type]) => !type)
    .map(([, , name]) => name);
  const brings = names
    .filter((name) => /^(@\/|\.)/.test(name))
    .map((name) => (name.startsWith("@/") ? join(SRC, name.slice(2)) : join(dirname(file), name)))
    .flatMap((path) =>
      [`${path}.tsx`, `${path}.ts`, join(path, "index.tsx"), join(path, "index.ts")].filter(existsSync).slice(0, 1),
    );
  const said = /\buseT\(\)/.test(text)
    ? [...text.matchAll(/["'`]([a-z]\w*)\.[\w.]+(?=["'`]|\$\{)/gi)].map(([, name]) => name)
    : [];
  return { brings, says: [...new Set(said)].filter((name) => name in MESSAGES) };
}

/** Pages share most of their parts: each file is read once for all of them. */
const known = new Map<string, Part>();
function part(file: string): Part {
  const it = known.get(file) ?? read(file);
  known.set(file, it);
  return it;
}

function reached(file: string, seen = new Set<string>()): Set<string> {
  if (!seen.has(file)) {
    seen.add(file);
    part(file).brings.forEach((next) => reached(next, seen));
  }
  return seen;
}

describe("the words a page sends to the browser", () => {
  const pages = readdirSync(join(SRC, "app"), { recursive: true, encoding: "utf8" })
    .filter((file) => /(^|[\\/])page\.tsx$/.test(file))
    .map((file) => join(SRC, "app", file));

  it("are all those its parts say there", () => {
    const silent = pages.flatMap((page) => {
      const sent = new Set<string>(BASE);
      for (const [, names] of readFileSync(page, "utf8").matchAll(/<Words of=\{\[([^\]]*)\]\}/g))
        for (const [, name] of names.matchAll(/"(\w+)"/g)) sent.add(name);
      return [...reached(page)].flatMap((file) =>
        part(file)
          .says.filter((name) => !sent.has(name))
          .map((name) => `${page.slice(SRC.length + 5)} lacks "${name}" for ${file.slice(SRC.length + 1)}`),
      );
    });
    expect(silent).toEqual([]);
  });
});
