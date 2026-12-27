import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PAGE, PAINT } from "@/lib/paint";

const css = readFileSync("src/app/globals.css", "utf8");

describe("design tokens", () => {
  it("inlines every colour that follows the theme or the craft", () => {
    // Declared without `inline`, such a token is resolved once, on the root: a craft's own colours never reach it.
    const plain = [...css.matchAll(/@theme\s*\{([^}]*)\}/g)].map((block) => block[1]).join("\n");
    expect(plain).toContain("--color-ivory");
    expect(plain.match(/--color-[\w-]+:\s*(var|color-mix)\(/g)).toBeNull();
  });

  it("paints a canvas with the colours of the page", () => {
    const declared = Object.fromEntries(
      [...css.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6});/g)].map((c) => [c[1], c[2]]),
    );
    expect(PAINT).toEqual(declared);
    expect([...css.matchAll(/--bg: (#[0-9a-f]{6});/g)].map((c) => c[1])).toEqual([PAGE.day, PAGE.night, PAGE.night]);
  });

  it("writes no colour of its own in a component", () => {
    // Light and shade laid over a drawing are written `white` and `black`.
    const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((file) => /\.tsx$/.test(file));
    const own = files.flatMap((file) =>
      [...readFileSync(join("src", file), "utf8").matchAll(/["'`]#[0-9a-f]{3,8}\b/gi)].map(
        (hex) => `${file}: ${hex[0]}`,
      ),
    );
    expect(own).toEqual([]);
  });
});
