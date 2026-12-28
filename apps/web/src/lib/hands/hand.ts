/**
 * A hand as the learner sees it: as in a mirror, and measured in heights of the picture, so that a length is the same
 * across and down. The reader finds twenty-one points, always in the same order: the wrist, then four for each finger,
 * from its root to its tip, thumb first.
 */
import type { Point } from "@/lib/gesture";

export type Spot = readonly [x: number, y: number];

export interface Hand {
  spots: readonly Spot[];
  /** how long the palm would look if it faced the camera: the unit a gesture is measured in */
  palm: number;
}

/** A point as the reader gives it: a part of the picture, or metres around the middle of the hand. */
export interface Mark {
  x: number;
  y: number;
  z: number;
}

const WRIST = 0;
export const FINGERS = [
  [1, 2, 3, 4],
  [5, 6, 7, 8],
  [9, 10, 11, 12],
  [13, 14, 15, 16],
  [17, 18, 19, 20],
] as const;
/** The root of each finger but the thumb. With the wrist, they hold the palm: it does not bend between them. */
const KNUCKLES = [5, 9, 13, 17] as const;

const apart = (a: readonly number[], b: readonly number[]) =>
  Math.sqrt(a.reduce((sum, v, i) => sum + (v - b[i]) ** 2, 0));

/**
 * The palm, whatever way it is turned. Seen from the side it looks shorter than it is, and the same gesture would then
 * measure longer. The reader also guesses the hand in metres: what these metres have become in the picture gives the
 * scale, and the scale gives the palm.
 */
function palmOf(spots: readonly Spot[], metres: readonly Mark[]): number {
  let seen = 0;
  let real = 0;
  const held = [WRIST, ...KNUCKLES];
  for (const a of held)
    for (const b of held) {
      if (b <= a) continue;
      seen += apart(spots[a], spots[b]);
      real += apart([metres[a].x, metres[a].y], [metres[b].x, metres[b].y]);
    }
  const [wrist, middle] = [metres[WRIST], metres[9]];
  const whole = apart([wrist.x, wrist.y, wrist.z], [middle.x, middle.y, middle.z]);
  return real > 0 && whole > 0 ? (seen / real) * whole : apart(spots[WRIST], spots[9]);
}

/** What the reader found in a picture `ratio` times as wide as it is high. */
export function handOf(marks: readonly Mark[], metres: readonly Mark[], ratio: number): Hand {
  const spots = marks.map(({ x, y }): Spot => [(1 - x) * ratio, y]);
  return { spots, palm: palmOf(spots, metres) };
}

/** The point that is followed: the middle of the palm moves less by itself than a finger or the wrist. */
export function middleOf({ spots }: Hand): Spot {
  const held = [WRIST, ...KNUCKLES].map((i) => spots[i]);
  const mean = (axis: 0 | 1) => held.reduce((sum, spot) => sum + spot[axis], 0) / held.length;
  return [mean(0), mean(1)];
}

const short = (value: number) => Math.round(value * 1e4) / 1e4;

/** What is written down of a hand: a moment, where it was, and its palm. */
export function pointOf(hand: Hand, at: number): Point {
  const [x, y] = middleOf(hand);
  return [Math.round(at), short(x), short(y), short(Math.max(0.01, hand.palm))];
}
