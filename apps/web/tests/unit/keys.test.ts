import { describe, expect, it } from "vitest";
import { keyOf, KEYS } from "@/lib/keys";

const typed = (key: string, code: string) => keyOf({ key, code });

describe("the key a shortcut is written with", () => {
  it("is the letter a Latin keyboard types, wherever its key is", () => {
    expect(typed("r", "KeyR")).toBe("r");
    expect(typed("R", "KeyR")).toBe("r");
    // on a French keyboard A sits where the American one has Q, and Z where it has W
    expect(typed("a", "KeyQ")).toBe("a");
    expect(typed("z", "KeyW")).toBe("z");
  });

  it("is a digit without Shift on a French keyboard", () => {
    expect(["&", "é", '"', "'", "(", "-", "è"].map((key, i) => typed(key, `Digit${i + 1}`))).toEqual([..."1234567"]);
    expect(typed("1", "Digit1")).toBe("1");
    expect(typed("4", "Numpad4")).toBe("4");
  });

  it("is the place of the key where the keyboard types Arabic", () => {
    expect([typed("ق", "KeyR"), typed("ش", "KeyA"), typed("ئ", "KeyZ")]).toEqual(["r", "a", "z"]);
    expect(typed("٣", "Digit3")).toBe("3");
  });

  it("leaves everything else as the browser says it", () => {
    for (const key of ["Escape", "ArrowLeft", " ", "?", "/"]) expect(typed(key, "Slash")).toBe(key);
    // a sign typed on a letter key is that sign, not the letter
    expect(typed(";", "KeyM")).toBe(";");
    expect(typed("é", "KeyE")).toBe("é");
  });

  it("answers every letter and digit the lists of shortcuts name", () => {
    for (const rows of Object.values(KEYS))
      for (const [keys] of rows)
        for (const key of keys)
          if (/^[A-Z]$/.test(key)) expect(typed(key, `Key${key}`)).toBe(key.toLowerCase());
          else if (/^\d$/.test(key)) expect(typed(key, `Digit${key}`)).toBe(key);
  });
});
