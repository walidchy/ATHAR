import type { PlaceReport, WaitingPlace } from "@/lib/beside";
import type { DraftQuestion, Recording } from "@/lib/contribute";
import type { WaitingGesture } from "@/lib/give";
import type { Block } from "@/lib/learn";

/** What a reviewer can answer. Publishing is the only one the server checks before it obeys. */
export type Decision = "approved" | "changes_requested" | "rejected";
export const DECISIONS: readonly Decision[] = ["approved", "changes_requested", "rejected"];

export type LessonStatus = "draft" | "review_required" | "changes_requested" | "published" | "archived";

/** Something a program verified by itself before a person decides. */
export interface Check {
  id: string;
  ok: boolean;
  detail: string;
}

export interface LessonCard {
  id: string;
  slug: string;
  title: string;
  status: LessonStatus;
  origin: string;
  version: number | null;
  updated_at: string;
  craft: string;
  craft_slug: string | null;
  craft_published: boolean;
  source_id: string | null;
  kind: "video" | "audio" | "transcript" | null;
  contributor: string | null;
  checks: Check[];
}

export interface DecidedLesson extends LessonCard {
  decision: Decision;
  decided_at: string;
}

export interface Nomination {
  id: string;
  name: string;
  place: string;
  description: string;
  relation: string;
  evidence_url: string;
  language: string;
  has_recording: boolean;
  created_at: string;
}

export interface Queue {
  courses: LessonCard[];
  nominations: Nomination[];
  /** what practitioners gave to a bench, and nobody has decided on yet */
  gestures: WaitingGesture[];
  /** the places nobody has read yet, then those taken off the list after a report */
  openings: WaitingPlace[];
  /** what readers told the reviewers about a place */
  reports: PlaceReport[];
  decided: DecidedLesson[];
  checklist: string[];
  families: string[];
}

export interface PastDecision {
  decision: Decision;
  notes: string;
  checklist: Record<string, boolean>;
  at: string;
}

export interface ReviewLesson extends LessonCard {
  description: string;
  languages: string[];
  unpublished_changes: boolean;
  is_yours: boolean;
  /** it was published, then taken offline, and nothing forbids showing it again */
  can_restore: boolean;
  checklist: string[];
  lessons: { id: string; slug: string; title: string; blocks: Block[] }[];
  questions: DraftQuestion[];
  recording: Recording | null;
  history: PastDecision[];
}

/** What stops a lesson from being published whatever the reviewer thinks of it. */
export function blockers(lesson: Pick<LessonCard, "checks" | "craft_published">): string[] {
  const failed = lesson.checks.filter((check) => !check.ok).map((check) => check.id);
  // a lesson is published under its craft: the craft has to be in the atlas first
  return lesson.craft_published ? failed : [...failed, "craft_not_in_atlas"];
}

/** A request for changes nobody can act on helps no one: it says at least this much. */
export const NOTE_MIN = 10;
export const NOTE_MAX = 3000;

export type DecisionProblem = "blocked" | "unchecked" | "notes";

/** What is missing before a decision can leave, in the order the page shows it. */
export function checkDecision(
  decision: Decision,
  lesson: Pick<LessonCard, "checks" | "craft_published">,
  points: readonly string[],
  ticked: Record<string, boolean>,
  notes: string,
): DecisionProblem[] {
  if (decision !== "approved") return notes.trim().length < NOTE_MIN ? ["notes"] : [];
  const problems: DecisionProblem[] = [];
  if (blockers(lesson).length > 0) problems.push("blocked");
  if (points.some((point) => !ticked[point])) problems.push("unchecked");
  return problems;
}

/** The record keeps which points the reviewer was satisfied with, whatever they decided. */
export function decisionBody(
  decision: Decision,
  points: readonly string[],
  ticked: Record<string, boolean>,
  notes: string,
) {
  return {
    decision,
    notes: notes.trim(),
    checklist: Object.fromEntries(points.map((point) => [point, Boolean(ticked[point])])),
  };
}

/** Why the server would not publish: the checks that fail and the points left unticked. */
export function refusal(detail: unknown): { failed: string[]; unchecked: string[] } | null {
  if (!detail || typeof detail !== "object") return null;
  const { failed, unchecked } = detail as { failed?: unknown; unchecked?: unknown };
  if (!Array.isArray(failed) && !Array.isArray(unchecked)) return null;
  const strings = (list: unknown) => (Array.isArray(list) ? list.filter((one) => typeof one === "string") : []);
  return { failed: strings(failed), unchecked: strings(unchecked) };
}

/** A public address shown as the place it leads to, without its scheme or a trailing slash. */
export function shownAddress(url: string): string {
  try {
    const { host, pathname, search } = new URL(url);
    const rest = `${pathname}${search}`.replace(/\/$/, "");
    const text = `${host.replace(/^www\./, "")}${rest}`;
    return text.length > 60 ? `${text.slice(0, 59)}…` : text;
  } catch {
    return url;
  }
}

/** Only an address of the web is ever made into a link: what a visitor typed is not trusted further. */
export const isWebAddress = (url: string): boolean => /^https?:\/\//i.test(url.trim());
