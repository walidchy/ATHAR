/** A practitioner's own gesture: where one can be given, what the server read in it, and where each one stands. */
import type { Stroke, Way } from "@/lib/gesture";
import type { Environment } from "@/lib/types";

export type Counts = "blow" | "pass" | "turn";
export const COUNTS: readonly Counts[] = ["blow", "pass", "turn"];
/** The line each kind of movement is read along. The server keeps the same table, and decides. */
export const WAY: Record<Counts, Way> = { blow: "down", pass: "own", turn: "round" };
/** How many times a gesture may be asked for, within what the server takes. */
export const TIMES = [8, 10, 12, 16, 20] as const;

export interface GiveForm {
  workshops: { slug: string; title: string; environment: Environment | null }[];
  /** fewer movements than this do not show how one is repeated */
  fewest: number;
  /** a learner is not asked for more than this */
  most: number;
}

/** Why nobody could follow a gesture yet. */
export type Lack = "drawn" | "few" | "sight" | "pace";

/** What the engine read in a gesture. */
export interface Found {
  count: number;
  /** milliseconds from one movement to the next */
  beat: number | null;
  /** in palms */
  length: number | null;
  seen: number;
  strokes: Stroke[];
  problem?: Lack | null;
}

export type GestureStatus = "submitted" | "approved" | "declined" | "withdrawn";

export interface GivenGesture extends Found {
  id: string;
  workshop: string;
  workshop_title: string;
  title: string;
  note: string;
  language: string;
  /** the name shown beside it; empty when its maker would rather not be named */
  maker: string;
  counts: Counts;
  status: GestureStatus;
  /** given from a demonstration account: never shown as a practitioner's */
  is_sample: boolean;
  review_note: string;
  created_at: string;
  decided_at: string | null;
  /** the exercise learners find at the bench, for as long as it is shown */
  exercise: string | null;
}

/** One that waits for a reviewer. */
export interface WaitingGesture extends GivenGesture {
  /** the name of the account it came from */
  contributor: string;
  /** the line the hand followed, thinned out */
  path: [number, number][];
  /** the reviewer gave it: someone else has to decide */
  own: boolean;
}

export const TITLE = { min: 2, max: 120 };
export const NOTE_MAX = 600;
export const MAKER_MAX = 160;

/** Where learners find a gesture that is shown. */
export const benchHref = (gesture: Pick<GivenGesture, "workshop" | "exercise">) =>
  `/workshops/${gesture.workshop}?challenge=${encodeURIComponent(gesture.exercise ?? "")}`;
