/** What someone may give to the wall, what the API says about it afterwards, and what it must hold before it is sent. */

import { clock } from "@/lib/format";

export const STAGES = [
  "check_rights",
  "inspect_media",
  "make_playback",
  "find_scenes",
  "transcribe",
  "find_steps",
  "draft_lesson",
] as const;
export type Stage = (typeof STAGES)[number];

export interface JobStage {
  stage: string;
  status: "pending" | "running" | "completed" | "skipped" | "failed";
  message: string;
  seconds: number | null;
}

export interface Job {
  id: string;
  status: "queued" | "running" | "completed" | "failed" | "cancelled";
  progress: number;
  stage: string;
  attempts: number;
  error_code: string;
  error: string;
  cancel_requested: boolean;
  version: string;
  created_at: string;
  finished_at: string | null;
  stages: JobStage[];
}

/** A text the API keeps once per language it was written in. */
export type Words = string | Record<string, string> | null | undefined;

export interface RecordingSummary {
  id: string;
  title: string;
  creator: string;
  kind: "video" | "audio" | "transcript";
  language: string;
  duration_seconds: number;
  rights_status: string;
  review_status: string;
  processing_status: string;
  created_at: string;
  /** sent by a demonstration account: shown as a sample wherever it appears */
  is_sample: boolean;
  poster: string | null;
  course: { slug: string; status: string; version: number } | null;
  job: Job | null;
}

export interface Segment {
  start: number;
  end: number;
  text: string;
  /** what the machine first heard, kept beside every correction */
  heard: string;
  confidence: number;
}

export interface Step {
  id: string;
  title: string;
  detail: string;
  start_seconds: number;
  end_seconds: number;
  tools: string[];
  materials: string[];
  cautions: string[];
  origin: "draft" | "human";
  keyframe: string | null;
}

export interface DraftQuestion {
  id: string;
  type: string;
  prompt: Words;
  /** `match` is the other half of a pair, in a question that asks to match two lists */
  options: { key: string; label: Words; match?: Words }[];
  answer: unknown;
  unit: string | null;
  origin: string;
  evidence_seconds: number | null;
}

export interface Rights {
  holder_name: string;
  holder_is_declarant: boolean;
  people_consented: boolean;
  allow_processing: boolean;
  allow_publication: boolean;
  allow_training: boolean;
  license: string;
  declared_at: string;
  withdrawn_at: string | null;
  /** the reader made this statement: they alone may allow more */
  is_yours: boolean;
}

/** What a holder can still allow after sending. The use for training is stated once, when sending. */
export type Allowable = "processing" | "publication";

export interface Recording extends RecordingSummary {
  description: string;
  craft: { slug: string; name: Words; is_published: boolean } | null;
  playback: { src: string; mime: string } | null;
  captions: string | null;
  rights: Rights | null;
  transcript: {
    language: string;
    origin: string;
    engine: string;
    is_verified: boolean;
    segments: Segment[];
  } | null;
  steps: Step[];
  questions: DraftQuestion[];
  readiness: { id: string; ok: boolean; detail: string }[];
  /** the last reviewer's decision and notes, when someone has read it */
  review: { decision: "approved" | "changes_requested" | "rejected"; notes: string; at: string } | null;
  editable: boolean;
}

/** What this install accepts: `GET /contributions/form`. */
export interface FormInfo {
  statement_version: string;
  license: string;
  max_mb: number;
  max_minutes: number;
  /** this server can write down what is said in a film */
  speech: boolean;
  families: string[];
  terms: { id: string; kind: "tool" | "material" | string; names: Record<string, string> }[];
}

/** The text in the reader's language, else in any language it exists in. */
export function said(words: Words, locale: string): string {
  if (!words) return "";
  if (typeof words === "string") return words;
  return words[locale] ?? words.fr ?? words.en ?? Object.values(words)[0] ?? "";
}

/**
 * Where a recording stands, as its author needs to know it:
 * - working: the server is preparing it · failed: a step stopped, with a reason · stopped: cancelled by its author
 * - held: kept, and nothing is done with it because processing was not allowed
 * - draft: the author's turn · sent: with a reviewer · back: a reviewer asked for changes
 * - published · closed: refused or archived · withdrawn: taken back by its author
 */
export type Standing =
  "working" | "failed" | "stopped" | "held" | "draft" | "sent" | "back" | "published" | "closed" | "withdrawn";

export function standingOf(recording: RecordingSummary): Standing {
  if (recording.review_status === "withdrawn") return "withdrawn";
  const job = recording.job?.status;
  if (job === "queued" || job === "running") return "working";
  // a step that failed is said first, even when an earlier run left a draft behind
  if (job === "failed") return "failed";
  switch (recording.course?.status) {
    case "draft":
      return "draft";
    case "review_required":
      return "sent";
    case "changes_requested":
      return "back";
    case "approved":
    case "published":
      return "published";
    case "archived":
      return "closed";
  }
  if (job === "cancelled") return "stopped";
  return "held";
}

/** The reasons a preparation stops that only words written by hand put right. */
const WANTS_WORDS = ["no_words", "no_speech", "speech_failed", "speech_model_missing"];

/**
 * Whether trying again would only stop at the same place: the machine found no words and none
 * were written since. The way forward is the box for the words, not the same request once more.
 */
export const wantsWords = (recording: Pick<Recording, "job" | "transcript">): boolean =>
  recording.job?.status === "failed" && WANTS_WORDS.includes(recording.job.error_code) && !recording.transcript;

/** The standings in which the page asks the server again on its own. */
export const isMoving = (standing: Standing): boolean => standing === "working";

/** "1:05" → 65, "1:02:05" → 3725, "42" → 42. `null` for anything that is not a time. */
export function secondsOf(text: string): number | null {
  const parts = text.trim().split(":");
  if (parts.length === 0 || parts.length > 3 || parts.some((part) => !/^\d{1,3}(\.\d+)?$/.test(part))) return null;
  if (parts.slice(1).some((part) => Number(part) >= 60)) return null;
  return parts.reduce((total, part) => total * 60 + Number(part), 0);
}

/** Under this, the speech model was guessing. A line a person rewrote carries no doubt. */
export const UNSURE = 0.5;
export const isUnsure = (line: Pick<Segment, "confidence">): boolean => line.confidence < UNSURE;

/** The lines that cannot be saved: a line with no words is removed, not kept empty. */
export function emptyLines(lines: { text: string }[]): number[] {
  return lines.flatMap((line, i) => (line.text.trim() ? [] : [i]));
}

/**
 * The body `PUT …/transcript` expects. The times go back exactly as they came:
 * the server finds what it first heard, and its doubt, by them.
 */
export function linesBody(lines: Pick<Segment, "start" | "end" | "text">[], verified: boolean) {
  return { segments: lines.map(({ start, end, text }) => ({ start, end, text: text.trim() })), verified };
}

/**
 * The machine makes the text of a step from the lines it covers, as they are at that moment.
 * Once a line it misheard is corrected, the step still carries the old words until the steps are
 * cut again: a drafted step is behind when something in it is no longer among the lines.
 */
export function stepsBehindWords(recording: Pick<Recording, "transcript" | "steps">): boolean {
  const lines = recording.transcript?.segments ?? [];
  if (!lines.some((line) => line.heard && line.heard !== line.text)) return false;
  // the longest first, so a short line is not taken out of the middle of a longer one
  const texts = lines.map((line) => line.text.trim()).filter(Boolean);
  texts.sort((a, b) => b.length - a.length);
  return recording.steps.some(
    (step) =>
      step.origin === "draft" && texts.reduce((rest, text) => rest.split(text).join(""), step.detail).trim() !== "",
  );
}

/** What the API accepts for a step. */
export const STEP = {
  title: 2,
  titleMax: 200,
  detailMax: 4000,
  cautions: 6,
  cautionMax: 400,
  terms: 12,
  most: 60,
  longest: 36_000,
} as const;

/** A step as it is being corrected. */
export interface StepDraft {
  /** names the step for as long as the list is open, whatever its place in it */
  key: string;
  title: string;
  detail: string;
  /** the times as they are typed, like "1:20" */
  from: string;
  to: string;
  /** the times the server holds: kept to the fraction when the person leaves them as shown */
  start_seconds: number;
  end_seconds: number;
  /** `null` on a step nobody chose them for: the server reads them from its words */
  tools: string[] | null;
  materials: string[] | null;
  cautions: string[];
  origin: "draft" | "human" | "new";
  keyframe: string | null;
}

export const stepDraft = (step: Step): StepDraft => ({
  key: step.id,
  title: step.title,
  detail: step.detail,
  from: clock(step.start_seconds),
  to: clock(step.end_seconds),
  start_seconds: step.start_seconds,
  end_seconds: step.end_seconds,
  tools: step.tools,
  materials: step.materials,
  cautions: step.cautions,
  origin: step.origin,
  keyframe: step.keyframe,
});

/** An empty step that starts where the last one ends. */
export function newStep(last: StepDraft | undefined, key: string): StepDraft {
  const start = last ? (timeOf(last.to, last.end_seconds) ?? last.end_seconds) : 0;
  return {
    key,
    title: "",
    detail: "",
    from: clock(start),
    to: clock(start + 10),
    start_seconds: start,
    end_seconds: start + 10,
    tools: null,
    materials: null,
    cautions: [],
    origin: "new",
    keyframe: null,
  };
}

/** The seconds a field stands for: what the server holds while the field still shows it, else what was typed. */
function timeOf(text: string, kept: number): number | null {
  if (text.trim() === clock(kept)) return kept;
  const typed = secondsOf(text);
  return typed === null || typed > STEP.longest ? null : typed;
}

export interface StepProblem {
  index: number;
  field: "title" | "from" | "to" | "order";
}

/** What stops the steps from being saved, in the order of the list. */
export function checkSteps(drafts: StepDraft[]): StepProblem[] {
  const problems: StepProblem[] = [];
  drafts.forEach((draft, index) => {
    if (draft.title.trim().length < STEP.title) problems.push({ index, field: "title" });
    const start = timeOf(draft.from, draft.start_seconds);
    const end = timeOf(draft.to, draft.end_seconds);
    if (start === null) problems.push({ index, field: "from" });
    if (end === null) problems.push({ index, field: "to" });
    if (start !== null && end !== null && end < start) problems.push({ index, field: "order" });
  });
  return problems;
}

/** The body `PUT …/steps` expects. Call it once `checkSteps` finds nothing. */
export function stepsBody(drafts: StepDraft[]) {
  return {
    steps: drafts.map((draft) => ({
      title: draft.title.trim(),
      detail: draft.detail.trim(),
      start_seconds: timeOf(draft.from, draft.start_seconds) ?? draft.start_seconds,
      end_seconds: timeOf(draft.to, draft.end_seconds) ?? draft.end_seconds,
      tools: draft.tools,
      materials: draft.materials,
      cautions: draft.cautions.map((caution) => caution.trim()).filter(Boolean),
    })),
  };
}

/**
 * A written account has no film to fix the order of its steps, so two of them may change places.
 * Each takes the other's place in time, which is all the server orders them by.
 */
export function swapSteps(drafts: StepDraft[], i: number, j: number): StepDraft[] {
  if (i === j || !drafts[i] || !drafts[j]) return drafts;
  const place = ({ from, to, start_seconds, end_seconds }: StepDraft) => ({ from, to, start_seconds, end_seconds });
  const next = [...drafts];
  next[i] = { ...drafts[j], ...place(drafts[i]) };
  next[j] = { ...drafts[i], ...place(drafts[j]) };
  return next;
}

/** The answer a drafted question expects, in words its author can check: never an identifier. */
export type Expected =
  | { kind: "order"; items: string[] }
  /** several right answers, in no order */
  | { kind: "set"; items: string[] }
  /** each thing with the one it goes with */
  | { kind: "pairs"; items: [string, string][] }
  | { kind: "truth"; value: boolean }
  | { kind: "text"; text: string };

export function expectedAnswer(question: DraftQuestion, locale: string): Expected {
  const named = (key: unknown) => {
    const option = question.options.find((one) => one.key === key);
    return option ? said(option.label, locale) : String(key ?? "");
  };
  const { answer } = question;
  if (question.type === "match" && answer && typeof answer === "object" && !Array.isArray(answer)) {
    const wanted = answer as Record<string, unknown>;
    return {
      kind: "pairs",
      items: question.options.map((option) => [
        said(option.label, locale),
        option.match ? said(option.match, locale) : String(wanted[option.key] ?? ""),
      ]),
    };
  }
  if (Array.isArray(answer)) return { kind: question.type === "multiple" ? "set" : "order", items: answer.map(named) };
  if (typeof answer === "boolean") return { kind: "truth", value: answer };
  // a degree sign touches its figure, a unit written in letters does not
  if (typeof answer === "number")
    return { kind: "text", text: `${answer}${question.unit === "°" ? "°" : question.unit ? ` ${question.unit}` : ""}` };
  return { kind: "text", text: named(answer) };
}

/** What a nomination must hold before it is sent. The server has the last word. */
export const NOMINATION = { name: 2, description: 20, descriptionMax: 3000 } as const;

export interface NominationDraft {
  name: string;
  place: string;
  description: string;
  relation: "practitioner" | "family" | "witness" | "research";
  evidence_url: string;
}

export type NominationProblem = "name" | "description" | "evidence_url";

export function checkNomination(draft: NominationDraft): NominationProblem[] {
  const problems: NominationProblem[] = [];
  if (draft.name.trim().length < NOMINATION.name) problems.push("name");
  if (draft.description.trim().length < NOMINATION.description) problems.push("description");
  const link = draft.evidence_url.trim();
  if (link && !/^https?:\/\/[^\s/]+\.[^\s/]+/i.test(link)) problems.push("evidence_url");
  return problems;
}

/** What a new recording must hold before it is sent. */
export const RECORDING = { title: 2, creator: 2, holder: 2, words: 40, wordsMax: 60000 } as const;

export interface RecordingDraft {
  /** a craft of the atlas, or "" when the craft is named below */
  craft_slug: string;
  new_name: string;
  new_place: string;
  new_family: string;
  title: string;
  creator: string;
  description: string;
  language: "en" | "fr" | "ar";
  /** a file was chosen and has finished uploading */
  uploaded: boolean;
  /** a file was chosen, whatever its state */
  file: boolean;
  transcript_text: string;
  holder_is_declarant: boolean;
  holder_name: string;
  people_consented: boolean;
  allow_processing: boolean;
  allow_publication: boolean;
  allow_training: boolean;
}

export type RecordingProblem =
  | "craft"
  | "new_name"
  | "new_family"
  | "title"
  | "creator"
  | "material"
  | "uploading"
  | "holder_name"
  | "people_consented";

/** What stops a recording from being sent, in the order of the form. */
export function checkRecording(draft: RecordingDraft): RecordingProblem[] {
  const problems: RecordingProblem[] = [];
  if (!draft.craft_slug) {
    if (draft.new_name.trim().length < RECORDING.title) problems.push(draft.new_name.trim() ? "new_name" : "craft");
    else if (!draft.new_family) problems.push("new_family");
  }
  const words = draft.transcript_text.trim().length >= RECORDING.words;
  if (draft.file && !draft.uploaded) problems.push("uploading");
  else if (!draft.file && !words) problems.push("material");
  if (draft.title.trim().length < RECORDING.title) problems.push("title");
  if (draft.creator.trim().length < RECORDING.creator) problems.push("creator");
  if (draft.holder_name.trim().length < RECORDING.holder) problems.push("holder_name");
  if (!draft.people_consented) problems.push("people_consented");
  return problems;
}

/** The body `POST /contributions` expects, from the form as it stands. */
export function recordingBody(draft: RecordingDraft, uploadId: string | null) {
  return {
    ...(draft.craft_slug
      ? { craft_slug: draft.craft_slug }
      : { new_craft: { name: draft.new_name.trim(), place: draft.new_place.trim(), family: draft.new_family } }),
    title: draft.title.trim(),
    creator: draft.creator.trim(),
    description: draft.description.trim(),
    language: draft.language,
    ...(uploadId ? { upload_id: uploadId } : {}),
    transcript_text: draft.transcript_text.trim(),
    holder_is_declarant: draft.holder_is_declarant,
    holder_name: draft.holder_name.trim(),
    people_consented: draft.people_consented,
    allow_processing: draft.allow_processing,
    allow_publication: draft.allow_processing && draft.allow_publication,
    allow_training: draft.allow_processing && draft.allow_training,
  };
}
