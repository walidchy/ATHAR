import { describe, expect, it } from "vitest";
import { rowsOf } from "@/lib/rows";

describe("things cut into even rows", () => {
  it("never leaves one alone under a full row", () => {
    expect(rowsOf(6)).toEqual({ "--n": 6, "--half": 3, "--third": 2 });
    expect(rowsOf(7)).toEqual({ "--n": 7, "--half": 4, "--third": 3 });
    expect(rowsOf(1)).toEqual({ "--n": 1, "--half": 1, "--third": 1 });
  });
});
