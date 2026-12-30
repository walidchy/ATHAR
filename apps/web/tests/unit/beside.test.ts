import { describe, expect, it } from "vitest";
import {
  amountOf,
  checkAsk,
  checkPayment,
  checkPlace,
  erasable,
  numbersIn,
  payDays,
  placesOf,
  refusalOf,
  tellsReach,
  threads,
  together,
  type Entry,
  type PlaceDraft,
} from "@/lib/beside";

const place = (changes: Partial<PlaceDraft> = {}): PlaceDraft => ({
  craft: "zellige",
  maker: "Atelier des potiers",
  city: "Fès",
  languages: ["ary", "fr"],
  teaches: "Tailler les pièces au marteau, puis les poser à l'envers sur le dessin.",
  asks: "",
  rhythm: "Trois matinées par semaine",
  places: "2",
  pay: "none",
  pay_note: "",
  contact: "Passer à l'atelier le matin",
  own: true,
  agreed: true,
  ...changes,
});

const entry = (changes: Partial<Entry> = {}): Entry => ({
  id: "e",
  kind: "note",
  by: "learner",
  mine: true,
  text: "Une ligne",
  parent: null,
  piece: null,
  amount: null,
  currency: null,
  paid_on: null,
  payer: null,
  confirmed_at: null,
  created_at: "2026-12-29T10:00:00Z",
  ...changes,
});

describe("a place before it is sent", () => {
  it("is sent when everything is there", () => {
    expect(checkPlace(place(), 5)).toEqual({});
  });

  it("names every field that is missing or too short", () => {
    const faults = checkPlace(
      place({ craft: "", maker: " ", city: "F", languages: [], teaches: "Trop court.", rhythm: "", contact: "" }),
      5,
    );
    expect(faults).toEqual({
      craft: "missing",
      maker: "missing",
      city: "short",
      languages: "missing",
      teaches: "short",
      rhythm: "missing",
      contact: "missing",
    });
  });

  it("does not ask for what may be left empty", () => {
    expect(checkPlace(place({ asks: "", pay_note: "" }), 5)).toEqual({});
  });

  it("wants both statements of the person who opens it", () => {
    expect(checkPlace(place({ own: false, agreed: false }), 5)).toEqual({ own: "missing", agreed: "missing" });
  });

  it("takes a whole number of learners, within what the server takes", () => {
    expect([placesOf("1", 5), placesOf(" 5 ", 5)]).toEqual([1, 5]);
    for (const text of ["0", "6", "2.5", "deux", "", "-1"]) expect(placesOf(text, 5), text).toBeNull();
    expect(checkPlace(place({ places: "6" }), 5)).toEqual({ places: "missing" });
  });

  it.each([
    ["0600000000", true],
    ["06 00 00 00 00", true],
    ["+212 6-00-00-00-00", true],
    ["06.00.00.00.00", true],
    ["0600-00-0000", true],
    ["Dès le 01/03/2027, 0600000000", true],
    ["atelier@example.org", true],
    ["https://example.org", true],
    ["www.example.org", true],
    ["Trois matinées par semaine, de 9 h à 13 h", false],
    ["Depuis 1987, au numéro 12 de la rue", false],
    ["2 apprenants, 3 mois, 1500 dirhams", false],
    ["Du 01/03/2027 au 30/06/2027", false],
    ["À partir du 2027-03-01, 12 semaines", false],
  ])("finds a way to reach somebody in %j: %s", (text, found) => {
    expect(tellsReach(text)).toBe(found);
  });

  it.each([
    ["0600 000 000، في الصباح", ["", "0600 000 000", "، في الصباح"]],
    [
      "le matin au 06.00.00.00.00, ou au +212 6 00 00 00 00",
      ["le matin au ", "06.00.00.00.00", ", ou au ", "+212 6 00 00 00 00", ""],
    ],
    ["(0500) 00 00 00.", ["", "(0500) 00 00 00", "."]],
    ["atelier@example.org, après 9 h", ["atelier@example.org, après 9 h"]],
  ])("cuts %j at its numbers, each to be read left to right", (text, parts) => {
    expect(numbersIn(text)).toEqual(parts);
    expect(numbersIn(text).join("")).toBe(text);
  });

  it("keeps a way to reach the practitioner out of what everybody reads", () => {
    const faults = checkPlace(
      place({ teaches: `${place().teaches} Appelez le 06 00 00 00 00.`, rhythm: "Écrire à atelier@example.org" }),
      5,
    );
    expect(faults).toEqual({ teaches: "reach", rhythm: "reach" });
    // and takes it where it belongs: only the learners who were told yes read it
    expect(checkPlace(place({ contact: "06 00 00 00 00" }), 5)).toEqual({});
  });
});

describe("a request for a place", () => {
  const message = "Je tisse depuis deux ans sur un petit métier et je voudrais apprendre le point noué.";

  it("is sent with a word, a way to be reached and the statement of age", () => {
    expect(checkAsk({ message, reach: "06 00 00 00 00", adult: true })).toEqual({});
  });

  it("says what is missing", () => {
    expect(checkAsk({ message: "Bonjour", reach: "", adult: false })).toEqual({
      message: "short",
      reach: "missing",
      adult: "missing",
    });
  });
});

describe("a payment written in a notebook", () => {
  it.each([
    ["1200", 1200],
    ["1 200,50", 1200.5],
    ["1200.5", 1200.5],
    [" 0,5 ", 0.5],
    ["1 000 000", 1_000_000],
  ])("reads %j as a sum", (text, amount) => {
    expect(amountOf(text)).toBe(amount);
  });

  it.each(["", "0", "-5", "12,345", "1.200,50", "douze", "1000001", "1e3"])("does not read %j as one", (text) => {
    expect(amountOf(text)).toBeNull();
  });

  it("is dated within three years, and no later than tomorrow", () => {
    expect(payDays("2026-12-29")).toEqual({ first: "2023-12-27", last: "2026-12-30" });
    expect(checkPayment({ amount: "500", paid_on: "2026-12-29" }, "2026-12-29")).toEqual([]);
    expect(checkPayment({ amount: "500", paid_on: "2026-12-30" }, "2026-12-29")).toEqual([]);
    expect(checkPayment({ amount: "500", paid_on: "2026-12-31" }, "2026-12-29")).toEqual(["day"]);
    expect(checkPayment({ amount: "500", paid_on: "2020-01-01" }, "2026-12-29")).toEqual(["day"]);
    expect(checkPayment({ amount: "", paid_on: "29/12/2026" }, "2026-12-29")).toEqual(["amount", "day"]);
  });
});

describe("the lines of a notebook", () => {
  const piece = entry({ id: "p", kind: "piece", by: "learner", mine: true });
  const remark = entry({ id: "r", kind: "remark", by: "practitioner", mine: false, parent: "p" });
  const note = entry({ id: "n" });

  it("puts each remark under the piece it is about, in the order they were written", () => {
    const later = entry({ id: "r2", kind: "remark", parent: "p" });
    expect(threads([note, piece, remark, later])).toEqual([
      { entry: note, remarks: [] },
      { entry: piece, remarks: [remark, later] },
    ]);
  });

  it("leaves out a remark whose piece is no longer there", () => {
    expect(threads([note, remark])).toEqual([{ entry: note, remarks: [] }]);
  });

  it("lets its writer take a line out until the other has built on it", () => {
    expect(erasable(note, [])).toBe(true);
    expect(erasable(entry({ mine: false }), [])).toBe(false);
    expect(erasable(piece, [remark])).toBe(false);
    expect(erasable(piece, [entry({ kind: "remark", parent: "p", mine: true })])).toBe(true);
    expect(erasable(entry({ kind: "payment", confirmed_at: "2026-12-29T12:00:00Z" }), [])).toBe(false);
  });

  it("is written in from the yes until one of the two ends it, and read after", () => {
    expect((["sent", "accepted", "declined", "withdrawn", "ended"] as const).map(together)).toEqual([
      false,
      true,
      false,
      false,
      true,
    ]);
  });
});

describe("a refusal of the server", () => {
  it("is read when it names its reason", () => {
    expect(refusalOf({ problem: "reach", field: "teaches" })).toEqual({ problem: "reach", field: "teaches" });
    expect(refusalOf({ problem: "full" })).toEqual({ problem: "full" });
  });

  it("is nothing when it does not", () => {
    for (const detail of [null, undefined, "Not found", 404, { field: "teaches" }, { problem: 3 }])
      expect(refusalOf(detail)).toBeNull();
  });
});
