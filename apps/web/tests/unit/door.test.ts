import { describe, expect, it } from "vitest";
import { HOME, looksLikeEmail, safeNext, signInHref, tokenFromHash } from "@/lib/door";

describe("where signing in may lead", () => {
  it("follows a path on this site, with its query", () => {
    expect(safeNext("/workshops/zellige?challenge=swirl")).toBe("/workshops/zellige?challenge=swirl");
    expect(safeNext("/crafts/zellige-fes#lessons")).toBe("/crafts/zellige-fes#lessons");
    expect(safeNext("/")).toBe("/");
  });

  it.each([
    ["a full address", "https://elsewhere.example/"],
    ["a scheme-relative address", "//elsewhere.example/x"],
    ["a backslash some browsers read as a slash", "/\\elsewhere.example"],
    ["a backslash further in", "/a\\b"],
    ["a script address", "javascript:alert(1)"],
    ["a relative path", "crafts"],
    ["an empty value", ""],
    ["a line break", "/crafts\n/x"],
    ["a tab", "/\t/elsewhere.example"],
  ])("drops %s", (_, value) => {
    expect(safeNext(value)).toBe(HOME);
  });

  it("drops what is not one string", () => {
    expect(safeNext(undefined)).toBe(HOME);
    expect(safeNext(null)).toBe(HOME);
    expect(safeNext(["/a", "/b"])).toBe(HOME);
    expect(safeNext(42)).toBe(HOME);
  });

  it("drops an address too long to be one of ours", () => {
    expect(safeNext("/" + "a".repeat(600))).toBe(HOME);
  });

  it("never sends a visitor back to the door they just came through", () => {
    for (const page of ["/login", "/login?next=/crafts", "/register", "/forgot-password", "/reset-password#abc"])
      expect(safeNext(page)).toBe(HOME);
    // a page whose name only starts like one of the door's is an ordinary page
    expect(safeNext("/login-help")).toBe("/login-help");
    // confirming an address is where a signed-in visitor asks for a new link
    expect(safeNext("/verify-email")).toBe("/verify-email");
  });

  it("uses the fallback it is given", () => {
    expect(safeNext("//elsewhere.example", "/dashboard")).toBe("/dashboard");
  });
});

describe("the address that brings a visitor back", () => {
  it("carries the page to return to", () => {
    expect(signInHref("/workshops/zellige?challenge=swirl")).toBe(
      "/login?next=%2Fworkshops%2Fzellige%3Fchallenge%3Dswirl",
    );
    expect(signInHref("/crafts", "register")).toBe("/register?next=%2Fcrafts");
  });

  it("carries nothing it would not follow", () => {
    expect(signInHref("//elsewhere.example")).toBe("/login");
    expect(signInHref("/login")).toBe("/login");
  });

  it("round-trips through the address bar", () => {
    const href = signInHref("/workshops/loom?challenge=twill&x=1#bench");
    const next = new URL(href, "http://athar.test").searchParams.get("next");
    expect(safeNext(next)).toBe("/workshops/loom?challenge=twill&x=1#bench");
  });
});

describe("the token of a single-use link", () => {
  it("is read after the '#'", () => {
    const token = "QrsFSSjh-_ebkvRQbY8zbCwfOgoMfF6Uouignv4Xr4U";
    expect(tokenFromHash(`#${token}`)).toBe(token);
    expect(tokenFromHash(token)).toBe(token);
  });

  it.each([
    ["nothing", ""],
    ["a bare '#'", "#"],
    ["an anchor of the page", "#lessons"],
    ["something too short", "#abc123"],
    ["markup", "#<script>alert(1)</script>aaaaaaaaaaaaaaaaaaaa"],
    ["a path", "#/reset-password/aaaaaaaaaaaaaaaaaaaaaaaaaaaaa"],
    ["a query", "#token=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"],
    ["something far too long", "#" + "a".repeat(200)],
  ])("is not read from %s", (_, hash) => {
    expect(tokenFromHash(hash)).toBeNull();
  });
});

describe("a slip of the hand in an address", () => {
  it("lets ordinary addresses through", () => {
    for (const email of ["learner@athar.example", " fatima.zahra+atelier@example.ma ", "a@b.co"])
      expect(looksLikeEmail(email)).toBe(true);
  });

  it("catches what cannot be an address", () => {
    for (const email of [
      "",
      "learner",
      "learner@",
      "@athar.example",
      "learner@athar",
      "lear ner@athar.example",
      "learner@@athar.example",
    ])
      expect(looksLikeEmail(email)).toBe(false);
  });
});
