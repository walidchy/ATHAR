/** The gesture an exercise asks for, as a drawing: the path of the hand, and a hand that goes along it. */
import type { Asked } from "@/lib/gesture";
import type { Hand, Spot } from "@/lib/hands/hand";

/** How long the palm of the drawn hand is, in heights of the picture. */
export const DRAWN = 0.15;

/** A right hand held up with its palm to the glass, in palms, around the middle of the palm. */
const OPEN: readonly Spot[] = [
  [0, 0.62],
  [-0.27, 0.42],
  [-0.49, 0.15],
  [-0.65, -0.09],
  [-0.77, -0.29],
  [-0.25, -0.31],
  [-0.31, -0.73],
  [-0.34, -0.99],
  [-0.36, -1.21],
  [0, -0.37],
  [-0.01, -0.85],
  [-0.01, -1.14],
  [-0.01, -1.38],
  [0.21, -0.31],
  [0.26, -0.75],
  [0.28, -1.02],
  [0.3, -1.25],
  [0.4, -0.17],
  [0.5, -0.47],
  [0.55, -0.67],
  [0.6, -0.85],
];

/** The same hand holding a small thing between thumb and index. The wrist and the roots of the fingers stay. */
const HOLDING: readonly Spot[] = [
  [0, 0.62],
  [-0.27, 0.42],
  [-0.47, 0.14],
  [-0.59, -0.16],
  [-0.55, -0.45],
  [-0.25, -0.31],
  [-0.37, -0.73],
  [-0.54, -0.76],
  [-0.6, -0.55],
  [0, -0.37],
  [0, -0.79],
  [0, -1.01],
  [-0.01, -1.18],
  [0.21, -0.31],
  [0.25, -0.7],
  [0.26, -0.9],
  [0.27, -1.05],
  [0.4, -0.17],
  [0.48, -0.44],
  [0.52, -0.6],
  [0.56, -0.73],
];

export interface Place {
  x: number;
  y: number;
  /** in radians */
  tilt: number;
}

/** `pinch` goes from 0, an open hand, to 1, when thumb and index meet. */
export function drawnHand({ x, y, tilt }: Place, palm = DRAWN, pinch = 0): Hand {
  const [cos, sin] = [Math.cos(tilt) * palm, Math.sin(tilt) * palm];
  const spots = OPEN.map(([a, b], i): Spot => {
    const [u, v] = [a + (HOLDING[i][0] - a) * pinch, b + (HOLDING[i][1] - b) * pinch];
    return [x + u * cos - v * sin, y + u * sin + v * cos];
  });
  return { spots, palm };
}

const TOP = 0.36;
const FALL = 0.32;
const RADIUS = 0.19;
/** Along the grain, a little uphill: the plank is where the learner imagines it. */
const SLOPE = -0.14;

/** Half of the way across, in heights of the picture: a long stroke needs all the room there is. */
const half = (asked: Asked, ratio: number) => Math.min(asked.least ? 0.36 * ratio : 0.28 * ratio, 0.48);

/** The line the hand is asked to follow. A circle comes back to where it began. */
export function pathOf(asked: Asked, ratio: number): Spot[] {
  const middle = ratio / 2;
  if (asked.way === "down")
    return [
      [middle, TOP],
      [middle, TOP + FALL],
    ];
  if (asked.way === "round")
    return Array.from({ length: 49 }, (_, i): Spot => {
      const angle = (i / 24) * Math.PI - Math.PI / 2;
      return [middle + RADIUS * Math.cos(angle), 0.55 + RADIUS * Math.sin(angle)];
    });
  const across = half(asked, ratio);
  const slope = asked.way === "own" ? SLOPE : 0;
  return [
    [middle - across, 0.55 - across * slope],
    [middle + across, 0.55 + across * slope],
  ];
}

/** Slow at both ends, as a hand is. */
const eased = (part: number) => (1 - Math.cos(Math.PI * part)) / 2;

/** How long one blow, one pass or one turn of the demonstration lasts. */
export const paceOf = (asked: Asked) => asked.tempo ?? { blow: 900, pass: 750, turn: 1300 }[asked.counts];

/** How much of the time of one blow goes to its far end: a hammer falls, a plane is pushed. */
const goes = (asked: Asked) => (asked.way === "down" ? 0.3 : 0.55);

/**
 * One stroke in a few pictures taken at even moments, as the first films of a movement were: where the hand goes
 * faster, they stand further apart.
 */
export function stagesOf(asked: Asked, ratio: number): Place[] {
  const [part, shots] = { blow: [goes(asked), 4], pass: [1, 5], turn: [0.78, 6] }[asked.counts];
  return Array.from({ length: shots }, (_, i) => placeAt(asked, ratio, (paceOf(asked) * part * i) / (shots - 1)));
}

/** Where the drawn hand is after `ms`. It moves at an even pace, for as long as it is looked at. */
export function placeAt(asked: Asked, ratio: number, ms: number): Place {
  const path = pathOf(asked, ratio);
  const pace = paceOf(asked);
  const [a, b] = path;
  if (asked.counts === "turn") {
    const angle = (2 * Math.PI * ms) / pace - Math.PI / 2;
    return { x: ratio / 2 + RADIUS * Math.cos(angle), y: 0.55 + RADIUS * Math.sin(angle), tilt: 0 };
  }
  if (asked.counts === "blow") {
    const part = (ms % pace) / pace;
    const there = goes(asked);
    // a hammer falls faster and faster, lies still for a moment and is lifted; a plane is pushed and brought back
    const falls = asked.way === "down";
    const rests = falls ? 0.42 : there;
    const on =
      part <= there
        ? falls
          ? (part / there) ** 2
          : eased(part / there)
        : part < rests
          ? 1
          : 1 - eased((part - rests) / (1 - rests));
    return { x: a[0] + (b[0] - a[0]) * on, y: a[1] + (b[1] - a[1]) * on, tilt: falls ? 0.55 * on - 0.3 : SLOPE };
  }
  const turn = Math.floor(ms / pace);
  const part = eased((ms % pace) / pace);
  const on = turn % 2 ? 1 - part : part;
  return { x: a[0] + (b[0] - a[0]) * on, y: a[1] + (b[1] - a[1]) * on, tilt: asked.way === "own" ? SLOPE : 0 };
}
