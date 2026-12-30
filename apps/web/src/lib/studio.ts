/** The contract between a studio and its bench: what the API sends, and what a bench is given. */
import type { Asked, Stroke } from "@/lib/gesture";
import type { Picture } from "@/lib/plates";
import type { CraftCard, WorkshopCard } from "@/lib/types";

/** The gesture a practitioner gave, behind the exercise made from it. */
export interface Given {
  /** the name they chose to show; empty when they would rather not be named */
  maker: string;
  /** their own words about it, in the language they wrote them in */
  note: string;
  language: string;
  /** given from a demonstration account, to show how this works: no practitioner made it */
  sample: boolean;
  strokes: Stroke[];
  /** milliseconds from one movement to the next */
  beat: number;
  /** how far the hand went, in palms */
  length: number;
}

export interface StudioChallenge {
  id: string;
  level: string;
  minutes?: number;
  title?: string;
  story?: string;
  learn?: string;
  hints?: string[];
  rubric: Record<string, number>;
  mustPass: string[];
  passScore: number;
  goal?: Record<string, unknown>;
  /** What is asked of the hand itself, for an exercise done in front of a camera. It has a bench of its own. */
  gesture?: Asked;
  /** Whose gesture it follows, when the exercise was made from one a practitioner gave. */
  given?: Given;
  /** What this exercise cannot teach, when that is not what its bench says for all of them. */
  limitation?: string;
  [key: string]: unknown;
}

/** A model of the pattern book: an exercise that comes with the picture of the finished piece. */
export interface Model extends StudioChallenge {
  title: string;
  family: string;
  pieces: number;
  picture: Picture;
  /** what each ring of a panel is made of, from the centre outwards */
  steps?: string[];
}

export interface Criterion {
  id: string;
  weight: number;
  earned: number;
  ok: boolean;
  data: Record<string, unknown>;
}

/** What an engine measured. Nothing in the studio decides a result by itself. */
export interface Verdict {
  challengeId: string;
  score: number;
  passed: boolean;
  passScore: number;
  hintPenalty: number;
  criteria: Criterion[];
  report: Record<string, unknown>;
  engine: string;
}

/** One line of a verdict, put into words by the coach. */
export interface Finding {
  criterion: string | null;
  label: string;
  required: boolean;
  lost: number;
  key: string;
  text: string;
  fix?: string;
  move?: number;
}

export interface Coaching {
  summary: string;
  findings: Finding[];
  labels: Record<string, string>;
  lesson: { title: string; href: string } | null;
  learn: string;
}

export type Reading = Coaching & { verdict: Verdict };
export type Checked = Verdict & {
  saved: boolean;
  best_score?: number;
  attempts?: number;
  kept_at?: string;
  earned: string[];
  coach: Coaching;
};

export interface Session {
  state: Record<string, unknown> | null;
  best_score: number;
  passed: boolean;
  attempts: number;
  hints_used: number;
  /** when the account received this, by the server's clock */
  kept_at: string;
}

export interface ProjectBrief {
  slug: string;
  challenge: string;
  difficulty: string;
  minutes: number;
  title: string;
  brief: string;
  objectives: string[];
  materials: string[];
  steps: { criterion: string; title: string; body: string }[];
  result: string;
}

export interface Shop extends WorkshopCard {
  definition: {
    version: string;
    challenges: StudioChallenge[];
    /** what a camera cannot see, for the exercises done with the hand */
    gesture_limitation?: string;
    [key: string]: unknown;
  };
  /** the model of the pattern book its address asked for, with the ones before and after it */
  model: Model | null;
  neighbours: { previous: { id: string; title: string } | null; next: { id: string; title: string } | null } | null;
  book: { models: number; made: number };
  sessions: Record<string, Session>;
  challenge_skills: Record<string, string[]>;
  labels: Record<string, string>;
  projects: ProjectBrief[];
  craft: CraftCard | null;
  lessons: Record<string, { title: string; href: string }>;
  source_id: string | null;
}

/** Every bench receives exactly this. A new craft adds a bench, never a new studio. */
export interface BenchProps<S = Record<string, unknown>> {
  shop: Shop;
  challenge: StudioChallenge;
  state: S;
  /**
   * Replaces the work. `quiet` keeps the change out of the undo history; changes that share a
   * `group` name and follow each other closely (a slider, repeated arrow keys) undo as one.
   */
  set: (next: S, options?: { quiet?: boolean; group?: string }) => void;
  /** The latest reading of this work by the engine, if one was asked for. */
  reading: Reading | null;
  /**
   * Asks the engine about a state without recording an attempt. A bench that only needs the engine's
   * report to draw itself asks with `quiet`: the answer comes back, and the coach's panel stays as it was.
   */
  ask: (state: S, options?: { quiet?: boolean }) => Promise<Reading | null>;
  /** Checks a state as the studio's own button would, for a bench the learner stands away from. */
  check: (state: S) => void;
  busy: boolean;
}

/** The state a challenge starts from, for each kind of bench. */
export function startState(kind: Shop["kind"], challenge: StudioChallenge): Record<string, unknown> {
  if (challenge.gesture) return { trace: [] };
  const start = (challenge.start ?? null) as Record<string, unknown> | unknown[] | null;
  if (kind === "zellige") return { tiles: Array.isArray(start) ? start : [] };
  if (kind === "loom") {
    const picks = !Array.isArray(start) && start && Array.isArray(start.picks) ? start.picks : [];
    return challenge.editable ? { picks, threading: challenge.threading, tieup: challenge.tieup } : { picks };
  }
  if (kind === "woodworking") {
    const goal = challenge.goal ?? {};
    if (challenge.id === "mark-tenon") return { near: 3, far: 19 };
    if (challenge.id === "square-frame") return { lean: goal.startLean ?? 0, diagonal: null };
    if (challenge.id === "panel-movement") return { cut: null, gap: 0 };
    return { ops: [] };
  }
  return challenge.id === "tools" ? { tools: {} } : { order: [] };
}

/** The work on an exercise as this browser keeps it. */
export interface Draft {
  state: Record<string, unknown>;
  /** the account it was made in; null for a visitor */
  by: string | null;
  /** when that account received it, by the server's clock; null while it has not */
  sent: string | null;
}

const key = (shop: string, challenge: string) => `athar:bench:${shop}:${challenge}`;

export function readDraft(shop: string, challenge: string): Draft | null {
  try {
    const kept = JSON.parse(window.localStorage.getItem(key(shop, challenge)) ?? "null") as Draft | null;
    return kept?.state ? kept : null;
  } catch {
    return null;
  }
}

export function writeDraft(shop: string, challenge: string, draft: Draft) {
  try {
    window.localStorage.setItem(key(shop, challenge), JSON.stringify(draft));
  } catch {
    /* a full or closed storage only costs the draft */
  }
}

/**
 * What the account holds of an exercise, or null when it holds nothing. This browser may know better than the page:
 * the back button brings a page back as it was first read, and the work may have been sent since.
 */
function inAccount(shop: Shop, challenge: StudioChallenge, account: string | null): Record<string, unknown> | null {
  const session = shop.sessions[challenge.id];
  const draft = readDraft(shop.slug, challenge.id);
  if (account && draft?.sent && draft.by === account)
    if (!session || Date.parse(draft.sent) > Date.parse(session.kept_at)) return draft.state;
  return session?.state && Object.keys(session.state).length ? session.state : null;
}

/** What the server holds of an exercise: the learner's work, or the bench as it is found the first time. */
export const heldState = (shop: Shop, challenge: StudioChallenge, account: string | null): Record<string, unknown> =>
  inAccount(shop, challenge, account) ?? startState(shop.kind, challenge);

/**
 * Where an exercise is taken up. The account comes first, because the work may have gone on from
 * another device; except when this browser holds something the account never received, which is then
 * the latest there is. A visitor's draft waits for whoever signs in next, and only on a bench of
 * their own that is still bare; the draft of another account is never shown.
 */
export function takeUp(shop: Shop, challenge: StudioChallenge, account: string | null): Record<string, unknown> {
  const draft = readDraft(shop.slug, challenge.id);
  const mine = draft !== null && draft.by === account;
  if (draft && mine && account && !draft.sent) return draft.state;
  const held = inAccount(shop, challenge, account);
  if (held) return held;
  return draft && (mine || draft.by === null) ? draft.state : startState(shop.kind, challenge);
}
