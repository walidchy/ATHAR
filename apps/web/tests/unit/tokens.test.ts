import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/app/globals.css", "utf8");

describe("design tokens", () => {
  it("inlines every colour that follows the theme or the craft", () => {
    // Declared without `inline`, such a token is resolved once, on the root: a craft's own colours never reach it.
    const plain = [...css.matchAll(/@theme\s*\{([^}]*)\}/g)].map((block) => block[1]).join("\n");
    expect(plain).toContain("--color-ivory");
    expect(plain.match(/--color-[\w-]+:\s*var\(/g)).toBeNull();
  });
});
