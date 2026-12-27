import { describe, expect, it } from "vitest";
import {
  checkNomination,
  checkRecording,
  checkSteps,
  emptyLines,
  expectedAnswer,
  isUnsure,
  linesBody,
  newStep,
  recordingBody,
  said,
  secondsOf,
  standingOf,
  stepDraft,
  stepsBehindWords,
  stepsBody,
  swapSteps,
  wantsWords,
  type DraftQuestion,
  type Job,
  type NominationDraft,
  type RecordingDraft,
  type RecordingSummary,
  type Step,
} from "@/lib/contribute";

const job = (status: Job["status"]): Job => ({
  id: "j",
  status,
  progress: 0,
  stage: "",
  attempts: 1,
  error_code: "",
  error: "",
  cancel_requested: false,
  version: "1",
  created_at: "2026-12-26T10:00:00Z",
  finished_at: null,
  stages: [],
});

const recording = (changes: Partial<RecordingSummary> = {}): RecordingSummary => ({
  id: "r",
  title: "Tracer une étoile",
  creator: "Atelier",
  kind: "video",
  language: "fr",
  duration_seconds: 40,
  rights_status: "AUTHORIZED_PROCESSING",
  review_status: "pending",
  processing_status: "drafted",
  created_at: "2026-12-26T10:00:00Z",
  is_sample: false,
  poster: null,
  course: null,
  job: null,
  ...changes,
});
const course = (status: string) => ({ slug: "recording-1", status, version: 0 });

describe("where a recording stands", () => {
  it.each([
    ["queued", "working"],
    ["running", "working"],
    ["failed", "failed"],
    ["cancelled", "stopped"],
  ] as const)("a %s job with no draft yet is %s", (status, standing) => {
    expect(standingOf(recording({ job: job(status) }))).toBe(standing);
  });

  it.each([
    ["draft", "draft"],
    ["review_required", "sent"],
    ["changes_requested", "back"],
    ["published", "published"],
    ["approved", "published"],
    ["archived", "closed"],
  ] as const)("a finished job with a lesson that is %s is %s", (status, standing) => {
    expect(standingOf(recording({ job: job("completed"), course: course(status) }))).toBe(standing);
  });

  it("is held when processing was never allowed: no job, no lesson", () => {
    expect(standingOf(recording({ rights_status: "REVIEW_REQUIRED", processing_status: "unprocessed" }))).toBe("held");
  });

  it("says a failure before the draft an earlier run left behind", () => {
    expect(standingOf(recording({ job: job("failed"), course: course("draft") }))).toBe("failed");
  });

  it("is working again while new steps are sought for an existing draft", () => {
    expect(standingOf(recording({ job: job("running"), course: course("draft") }))).toBe("working");
  });

  it("is withdrawn whatever else is left of it", () => {
    const left = recording({ review_status: "withdrawn", job: job("completed"), course: course("archived") });
    expect(standingOf(left)).toBe("withdrawn");
  });
});

describe("a time typed by hand", () => {
  it.each([
    ["42", 42],
    ["1:05", 65],
    ["01:05", 65],
    ["1:02:05", 3725],
    [" 0:07.5 ", 7.5],
  ])("%s is %d seconds", (text, seconds) => {
    expect(secondsOf(text)).toBe(seconds);
  });

  it.each(["", "abc", "1:75", "1:2:3:4", "-5", "1:", "1::5"])("%s is not a time", (text) => {
    expect(secondsOf(text)).toBeNull();
  });
});

describe("a text kept once per language", () => {
  it("is read in the reader's language, else in one it exists in", () => {
    expect(said({ fr: "Poterie du Rif", ar: "فخار الريف" }, "ar")).toBe("فخار الريف");
    expect(said({ fr: "Poterie du Rif" }, "en")).toBe("Poterie du Rif");
    expect(said({ ar: "فخار الريف" }, "en")).toBe("فخار الريف");
    expect(said("Rif pottery", "fr")).toBe("Rif pottery");
    expect(said(null, "en")).toBe("");
    expect(said({}, "en")).toBe("");
  });
});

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

describe("a recording about to be sent", () => {
  const words = "D'abord on trace deux carrés, puis on tourne le second d'un huitième de tour.";
  const draft = (changes: Partial<RecordingDraft> = {}): RecordingDraft => ({
    craft_slug: "zellige-fes",
    new_name: "",
    new_place: "",
    new_family: "",
    title: "Tracer une étoile à huit pointes",
    creator: "Maâlem Driss",
    description: "",
    language: "fr",
    uploaded: true,
    file: true,
    transcript_text: "",
    holder_is_declarant: true,
    holder_name: "Driss El Fassi",
    people_consented: true,
    allow_processing: true,
    allow_publication: true,
    allow_training: false,
    ...changes,
  });

  it("can be sent with a film, or with words alone", () => {
    expect(checkRecording(draft())).toEqual([]);
    expect(checkRecording(draft({ file: false, uploaded: false, transcript_text: words }))).toEqual([]);
  });

  it("waits for a film that is still on its way, even when words were typed", () => {
    expect(checkRecording(draft({ uploaded: false, transcript_text: words }))).toEqual(["uploading"]);
  });

  it("asks for a film or for words when there is neither", () => {
    expect(checkRecording(draft({ file: false, uploaded: false, transcript_text: "trop court" }))).toEqual([
      "material",
    ]);
  });

  it("asks which craft, then its name, then its family", () => {
    expect(checkRecording(draft({ craft_slug: "" }))).toEqual(["craft"]);
    expect(checkRecording(draft({ craft_slug: "", new_name: "T" }))).toEqual(["new_name"]);
    expect(checkRecording(draft({ craft_slug: "", new_name: "Tannage" }))).toEqual(["new_family"]);
    expect(checkRecording(draft({ craft_slug: "", new_name: "Tannage", new_family: "leather" }))).toEqual([]);
  });

  it("is never sent without the agreement of the people in it", () => {
    expect(checkRecording(draft({ people_consented: false, holder_name: "" }))).toEqual([
      "holder_name",
      "people_consented",
    ]);
  });

  it("sends a craft of the atlas by its address, and a new one by its name", () => {
    expect(recordingBody(draft(), "u1")).toMatchObject({ craft_slug: "zellige-fes", upload_id: "u1" });
    const fresh = recordingBody(draft({ craft_slug: "", new_name: " Tannage ", new_family: "leather" }), null);
    expect(fresh).toMatchObject({ new_craft: { name: "Tannage", place: "", family: "leather" } });
    expect(fresh).not.toHaveProperty("craft_slug");
    expect(fresh).not.toHaveProperty("upload_id");
  });

  it("never asks for publication or training when processing is refused", () => {
    const body = recordingBody(draft({ allow_processing: false, allow_publication: true, allow_training: true }), "u1");
    expect(body).toMatchObject({ allow_processing: false, allow_publication: false, allow_training: false });
  });
});

describe("the words of a recording", () => {
  it("marks only the lines the machine guessed", () => {
    expect(isUnsure({ confidence: 0.31 })).toBe(true);
    expect(isUnsure({ confidence: 0.5 })).toBe(false);
    // a line a person rewrote comes back from the server with no doubt on it
    expect(isUnsure({ confidence: 1 })).toBe(false);
  });

  it("finds the lines left with no words", () => {
    expect(emptyLines([{ text: "On trace." }, { text: "  " }, { text: "" }, { text: "Fin." }])).toEqual([1, 2]);
  });

  it("sends the times back exactly as they came", () => {
    const lines = [
      { start: 0, end: 2.48, text: " On trace deux carrés. ", heard: "On trasse", confidence: 0.3 },
      { start: 2.48, end: 5.0600000001, text: "On tourne.", heard: "On tourne.", confidence: 0.9 },
    ];
    expect(linesBody(lines, true)).toEqual({
      segments: [
        { start: 0, end: 2.48, text: "On trace deux carrés." },
        { start: 2.48, end: 5.0600000001, text: "On tourne." },
      ],
      verified: true,
    });
  });
});

describe("a preparation that stopped for want of words", () => {
  const typed = { language: "fr", origin: "manual", engine: "", is_verified: false, segments: [] };
  const stoppedOn = (error_code: string) => ({ ...job("failed"), error_code });

  it.each(["no_speech", "speech_failed", "speech_model_missing", "no_words"])(
    "asks for the words after %s, since trying again would stop at the same place",
    (code) => {
      expect(wantsWords({ job: stoppedOn(code), transcript: null })).toBe(true);
    },
  );

  it("offers to try again once the words are written", () => {
    expect(wantsWords({ job: stoppedOn("no_speech"), transcript: typed })).toBe(false);
  });

  it("leaves the other reasons to another try", () => {
    for (const code of ["transcode_failed", "internal", "too_long"])
      expect(wantsWords({ job: stoppedOn(code), transcript: null })).toBe(false);
    expect(wantsWords({ job: { ...job("completed"), error_code: "no_speech" }, transcript: null })).toBe(false);
    expect(wantsWords({ job: null, transcript: null })).toBe(false);
  });
});

describe("the steps of a recording", () => {
  const step = (changes: Partial<Step> = {}): Step => ({
    id: "s1",
    title: "Tracer deux carrés",
    detail: "On trace deux carrés égaux.",
    start_seconds: 12.34,
    end_seconds: 75.9,
    tools: ["compass"],
    materials: [],
    cautions: [],
    origin: "draft",
    keyframe: null,
    ...changes,
  });

  it("shows the times the way a person writes them", () => {
    expect(stepDraft(step())).toMatchObject({ key: "s1", from: "0:12", to: "1:15" });
  });

  it("keeps a time to the fraction for as long as nobody retypes it", () => {
    const untouched = stepsBody([stepDraft(step())]).steps[0];
    expect([untouched.start_seconds, untouched.end_seconds]).toEqual([12.34, 75.9]);
    const moved = stepsBody([{ ...stepDraft(step()), from: "0:14" }]).steps[0];
    expect([moved.start_seconds, moved.end_seconds]).toEqual([14, 75.9]);
  });

  it("stops a step with no name, a time that is not one, or an end before its start", () => {
    const good = stepDraft(step());
    expect(checkSteps([good])).toEqual([]);
    expect(checkSteps([{ ...good, title: " " }])).toEqual([{ index: 0, field: "title" }]);
    expect(checkSteps([good, { ...good, from: "soon" }])).toEqual([{ index: 1, field: "from" }]);
    expect(checkSteps([{ ...good, to: "1:75" }])).toEqual([{ index: 0, field: "to" }]);
    expect(checkSteps([{ ...good, from: "2:00", to: "1:00" }])).toEqual([{ index: 0, field: "order" }]);
    // the API takes no moment past ten hours
    expect(checkSteps([{ ...good, to: "11:00:00" }])).toEqual([{ index: 0, field: "to" }]);
  });

  it("trims what is typed and drops the cautions left empty", () => {
    const body = stepsBody([
      {
        ...stepDraft(step()),
        title: "  Tracer  ",
        detail: " Avec le compas. ",
        cautions: [" Lame vers le bas ", "  "],
      },
    ]);
    expect(body.steps[0]).toMatchObject({ title: "Tracer", detail: "Avec le compas.", cautions: ["Lame vers le bas"] });
  });

  it("starts a new step where the last one ends, and lets the server read its tools from its words", () => {
    const last = { ...stepDraft(step()), to: "2:00" };
    const fresh = newStep(last, "n1");
    expect(fresh).toMatchObject({ key: "n1", from: "2:00", to: "2:10", origin: "new", tools: null, materials: null });
    expect(newStep(undefined, "n2")).toMatchObject({ from: "0:00", to: "0:10" });
    expect(stepsBody([{ ...fresh, title: "Tourner" }]).steps[0]).toMatchObject({
      start_seconds: 120,
      end_seconds: 130,
      tools: null,
    });
  });

  describe("cut from words that were corrected since", () => {
    const heard = "On trace deux carrés avec le compat.";
    const next = { start: 4, end: 7, text: "Ensuite, on tourne.", heard: "Ensuite, on tourne.", confidence: 0.9 };
    const words = (text: string) => ({
      language: "fr",
      origin: "speech",
      engine: "",
      is_verified: false,
      segments: [{ start: 0, end: 4, text, heard, confidence: 0.6 }, next],
    });
    const drafted = step({ detail: `${heard} ${next.text}` });

    it("are up to date while nothing was corrected", () => {
      expect(stepsBehindWords({ transcript: words(heard), steps: [drafted] })).toBe(false);
      expect(stepsBehindWords({ transcript: null, steps: [drafted] })).toBe(false);
    });

    it.each([
      ["a word put right", "On trace deux carrés avec le compas."],
      ["words added at the end", `${heard} Puis on vérifie.`],
      ["words taken away", "On trace deux carrés."],
    ])("are behind after %s", (_what, text) => {
      expect(stepsBehindWords({ transcript: words(text), steps: [drafted] })).toBe(true);
    });

    it("are up to date again once they were cut from the corrected words", () => {
      for (const text of [
        "On trace deux carrés avec le compas.",
        `${heard} Puis on vérifie.`,
        "On trace deux carrés.",
      ]) {
        const again = step({ detail: `${text} ${next.text}` });
        expect(stepsBehindWords({ transcript: words(text), steps: [again] })).toBe(false);
      }
    });

    it("leave alone a step a person wrote: nothing offers to replace it", () => {
      const fixed = words("On trace deux carrés avec le compas.");
      expect(stepsBehindWords({ transcript: fixed, steps: [{ ...drafted, origin: "human" }] })).toBe(false);
    });
  });

  it("lets two steps of a written account change places, each taking the other's place in time", () => {
    const first = stepDraft(step({ id: "a", title: "Tracer", start_seconds: 0, end_seconds: 10 }));
    const second = stepDraft(step({ id: "b", title: "Tourner", start_seconds: 10, end_seconds: 25 }));
    const swapped = swapSteps([first, second], 0, 1);
    expect(swapped.map((draft) => [draft.key, draft.start_seconds, draft.end_seconds])).toEqual([
      ["b", 0, 10],
      ["a", 10, 25],
    ]);
    expect(swapSteps([first, second], 0, 0)).toEqual([first, second]);
    expect(swapSteps([first, second], 1, 2)).toEqual([first, second]);
  });
});

describe("the answer a drafted question expects", () => {
  const question = (changes: Partial<DraftQuestion>): DraftQuestion => ({
    id: "q",
    type: "single",
    prompt: { fr: "Quel outil ?" },
    options: [],
    answer: null,
    unit: null,
    origin: "draft",
    evidence_seconds: 0,
    ...changes,
  });

  it("is the steps in their order, by name", () => {
    const options = [
      { key: "s2", label: { fr: "Tourner" } },
      { key: "s1", label: { fr: "Tracer" } },
    ];
    expect(expectedAnswer(question({ type: "order", options, answer: ["s1", "s2"] }), "fr")).toEqual({
      kind: "order",
      items: ["Tracer", "Tourner"],
    });
  });

  it("is the name of the tool in the reader's language, not its identifier", () => {
    const options = [{ key: "compass", label: { en: "compass", fr: "compas", ar: "بركار" } }];
    expect(expectedAnswer(question({ options, answer: "compass" }), "ar")).toEqual({ kind: "text", text: "بركار" });
  });

  it("is a figure with its unit", () => {
    expect(expectedAnswer(question({ type: "number", answer: 45, unit: "°" }), "en")).toEqual({
      kind: "text",
      text: "45°",
    });
    expect(expectedAnswer(question({ type: "number", answer: 2.8, unit: "mm" }), "en")).toEqual({
      kind: "text",
      text: "2.8 mm",
    });
    expect(expectedAnswer(question({ type: "number", answer: 8 }), "en")).toEqual({ kind: "text", text: "8" });
  });

  it("is every right choice by name when several are right, with no order claimed", () => {
    const options = [
      { key: "a", label: "90 + 90 + 90 + 90" },
      { key: "b", label: "135 + 135 + 45" },
      { key: "c", label: "135 + 135 + 90" },
    ];
    expect(expectedAnswer(question({ type: "multiple", options, answer: ["a", "c"] }), "en")).toEqual({
      kind: "set",
      items: ["90 + 90 + 90 + 90", "135 + 135 + 90"],
    });
  });

  it("is each thing beside the one it goes with, never the identifier that joins them", () => {
    const options = [
      { key: "shed", label: { fr: "Foule" }, match: { fr: "le passage qui s'ouvre" } },
      { key: "comb", label: { fr: "Peigne" }, match: { fr: "tasse le fil" } },
    ];
    expect(expectedAnswer(question({ type: "match", options, answer: { shed: "gap", comb: "beat" } }), "fr")).toEqual({
      kind: "pairs",
      items: [
        ["Foule", "le passage qui s'ouvre"],
        ["Peigne", "tasse le fil"],
      ],
    });
    // a server that does not send the other half still gives something to read, not "[object Object]"
    const bare = [{ key: "shed", label: "Shed" }];
    expect(expectedAnswer(question({ type: "match", options: bare, answer: { shed: "gap" } }), "en")).toEqual({
      kind: "pairs",
      items: [["Shed", "gap"]],
    });
  });

  it("is true or false, left for the page to say in words", () => {
    expect(expectedAnswer(question({ type: "boolean", answer: false }), "en")).toEqual({ kind: "truth", value: false });
  });
});
