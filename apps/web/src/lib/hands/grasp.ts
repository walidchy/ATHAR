/** What a hand does at a bench: it points, takes a piece between thumb and index, turns it, and lets go. */
import { middleOf, type Hand, type Spot } from "@/lib/hands/hand";

const THUMB = 4;
const INDEX = 8;
/** The wrist and the roots of the fingers. They keep their shape, and so they show how far the hand has turned. */
const FRAME = [0, 5, 9, 13, 17] as const;

/** Between the two tips, in palms. A hand at rest keeps them about 0.4 apart: closer is meant, and so is further. */
const SHUT = 0.3;
const OPEN = 0.5;
/** Pictures are misread now and then. A piece is let go after so many of them, or after this long on a slow device. */
const AGREE = 3;
const SURE = 250;
/** Fingers take no longer than this to close or to open. The place between them moves by itself meanwhile. */
const CLOSES = 300;
/** What is kept in mind of the looks before. */
const MOVING = 600;
/** From one picture to the next, fingers that close or open change their gap by more than this. Less is a tremble. */
const SAME = 0.1;
/** A hand leans this much without meaning it. */
const REST = (14 * Math.PI) / 180;
/** Past that, a piece turns by an eighth of a turn for this much of the hand: no wrist turns as far as a piece has to. */
const STEP = (20 * Math.PI) / 180;
/** How far past one step the hand has to go for the next, so that a piece does not tremble between the two. */
const PAST = 0.65;
/** A hand that leans where it is stays within this, in palms. Further than that, it is on its way somewhere. */
const PLACE = 1;
/** Slower than this it has arrived, in palms a second. */
const RESTS = 0.8;

export interface Look {
  at: number;
  hand: Hand;
  spot: Spot;
  gap: number;
  /** how far it has turned its piece, in eighths of a turn, clockwise */
  turned: number;
  /** the turn it has kept for longer than fingers take to open: what it loses as they open was not taken back */
  settled: number;
}

export interface Grasp {
  /** the look at which it took hold, and null as long as the hand is open */
  took: Look | null;
  /** the one from which its turning is measured */
  since: Look | null;
  /** a hand that comes in closed holds nothing: it has to be open first */
  ready: boolean;
  /** what was seen in the last moments, the latest last */
  looks: readonly Look[];
}

/** `spot` is the place between the two tips, or, once they hold something, the place where they have it. */
export type Deed =
  | { name: "points"; spot: Spot }
  /** `aimed` is how it pointed before the fingers began to close */
  | { name: "takes"; spot: Spot; aimed: Look }
  /** while the fingers may be opening, it is where it was before they began to */
  | { name: "carries"; spot: Spot; turned: number }
  /** `laid` is how it was before the fingers began to open */
  | { name: "leaves"; spot: Spot; laid: Look };

export const EMPTY: Grasp = { took: null, since: null, ready: false, looks: [] };

const apart = ([ax, ay]: Spot, [bx, by]: Spot) => Math.sqrt((ax - bx) ** 2 + (ay - by) ** 2);

/** The place between the two tips: where a piece is held. */
export const between = ({ spots }: Hand): Spot => [
  (spots[THUMB][0] + spots[INDEX][0]) / 2,
  (spots[THUMB][1] + spots[INDEX][1]) / 2,
];

/** How far a hand has turned from one moment to another, clockwise as it is seen, in radians. */
function turnOf(from: Hand, to: Hand): number {
  const around = ({ spots }: Hand) => {
    const frame = FRAME.map((i) => spots[i]);
    const [mx, my] = [0, 1].map((axis) => frame.reduce((sum, spot) => sum + spot[axis], 0) / frame.length);
    return frame.map(([x, y]) => [x - mx, y - my]);
  };
  const [before, after] = [around(from), around(to)];
  let [across, along] = [0, 0];
  before.forEach(([x, y], i) => {
    across += x * after[i][1] - y * after[i][0];
    along += x * after[i][0] + y * after[i][1];
  });
  return Math.atan2(across, along);
}

/**
 * Where a hand has what it took. The palm carries it: the tips are read less well once they touch, and they move by
 * themselves when they close and open.
 */
function heldAt({ hand: from, spot }: Look, to: Hand): Spot {
  const [[ax, ay], [bx, by], turn, grown] = [middleOf(from), middleOf(to), turnOf(from, to), to.palm / from.palm];
  const [x, y, cos, sin] = [spot[0] - ax, spot[1] - ay, Math.cos(turn) * grown, Math.sin(turn) * grown];
  return [bx + x * cos - y * sin, by + x * sin + y * cos];
}

/** How far a hand has gone, in palms. */
const gone = (from: Hand, to: Hand) => apart(middleOf(from), middleOf(to)) / to.palm;

/**
 * How far the hand has turned its piece. It turns it by leaning where it is. On its way from one place to another a hand
 * leans by itself, with the arm that carries it: that is not meant, and nothing is counted until it has arrived.
 */
function turnedSince({ hand: from, turned }: Look, to: Hand, last: number): number {
  if (gone(from, to) > PLACE) return last;
  const lean = Math.sign(turned) * (REST + Math.abs(turned) * STEP) + turnOf(from, to);
  const steps = (Math.sign(lean) * Math.max(0, Math.abs(lean) - REST)) / STEP;
  return Math.abs(steps - last) > PAST ? Math.round(steps) || 0 : last;
}

/** One more picture with the hand in it. */
export function grasped(before: Grasp, hand: Hand, at: number): { now: Grasp; deed: Deed } {
  const { took, since } = before;
  const spot = took ? heldAt(took, hand) : between(hand);
  const last = before.looks.at(-1);
  const gap = apart(hand.spots[THUMB], hand.spots[INDEX]) / hand.palm;
  // a hand comes upright as its fingers open: nothing is counted then
  const turned = since && last ? (gap > OPEN ? last.turned : turnedSince(since, hand, last.turned)) : 0;
  // and it begins to before they are seen to move, so a turn counts as meant once it has lasted
  const longAgo = before.looks.findLastIndex((one) => at - one.at > CLOSES);
  const lasted = before.looks.slice(Math.max(0, longAgo)).every((one) => one.turned === turned);
  const settled = last && (gap > OPEN || !lasted) ? last.settled : turned;
  const look: Look = { at, hand, spot, gap, turned, settled };
  // the one before is always kept: a slow device may have no other from the last moments
  const looks = [...before.looks.filter((one) => one === last || at - one.at <= MOVING), look];
  /**
   * The look before the fingers began to move towards the one at `end`, closing or opening. The pictures before that
   * one count for as long as the gap changes the same way by more than a tremble, and no longer than fingers take.
   */
  const began = (end: number, way: 1 | -1) => {
    let i = Math.max(0, end - 1);
    const moves = () => way * (looks[i].gap - looks[i - 1].gap) > SAME && looks[end].at - looks[i - 1].at <= CLOSES;
    while (i > 0 && moves()) i--;
    return looks[i];
  };

  if (!took || !since) {
    // a picture may be misread: two of them have to agree, unless the tips touch
    const shut = gap < SHUT && (gap < SHUT / 2 || (last !== undefined && last.gap < SHUT));
    if (shut && before.ready) {
      const aimed = began(looks.findLastIndex((one) => one.gap >= SHUT) + 1, -1);
      return { now: { took: look, since: look, ready: false, looks }, deed: { name: "takes", spot, aimed } };
    }
    return { now: { ...before, ready: before.ready || gap >= SHUT, looks }, deed: { name: "points", spot } };
  }
  const first = looks.findLastIndex((one) => one.gap <= OPEN) + 1;
  const wide = looks.length - first;
  if (wide) {
    const moved = began(first, 1);
    // the piece lies as it was turned before the hand began to come upright
    const laid = Math.abs(settled) > Math.abs(moved.turned) ? { ...moved, turned: settled } : moved;
    if (wide >= AGREE || (wide > 1 && at - looks[first].at >= SURE)) {
      const open = { ...look, spot: between(hand), turned: 0 };
      return { now: { ...EMPTY, ready: true, looks: [open] }, deed: { name: "leaves", spot: open.spot, laid } };
    }
    // it may be a picture misread, and it may be the fingers opening: the piece stays where it was until that is known
    return { now: { ...before, looks }, deed: { name: "carries", spot: laid.spot, turned: laid.turned } };
  }
  // where it has arrived, its leaning is measured anew
  const lately = looks.find((one) => at - one.at <= MOVING / 2 || one === last)!;
  const arrived = gone(since.hand, hand) > PLACE && gone(lately.hand, hand) * 1000 < RESTS * (at - lately.at);
  return { now: { ...before, since: arrived ? look : since, looks }, deed: { name: "carries", spot, turned } };
}

/**
 * The part of the picture that stands for the bench, in heights of the picture. It is smaller than the picture, because
 * a hand has to stay whole in it: the wrist below the fingers, and the other fingers above them.
 */
export const boxOf = (ratio: number) => ({ x: 0.17 * ratio, y: 0.14, width: 0.66 * ratio, height: 0.56 });

const within = (value: number) => Math.min(1, Math.max(0, value));

/** Where a place of the picture lies on the bench, from 0 to 1 each way. */
export function onBench([x, y]: Spot, ratio: number): Spot {
  const box = boxOf(ratio);
  return [within((x - box.x) / box.width), within((y - box.y) / box.height)];
}

/** Within this many pixels, what moves is the trembling of the hand and of its reader. */
const NEAR = 60;
const SLOW = 140;
const FAST = 35;

/**
 * Follows a place, `ms` after the last time. What is near is approached slowly, which takes the trembling away; what is
 * far is reached at once. It also fills the time between two pictures, of which there are only a dozen a second.
 */
export function followed(from: Spot, to: Spot, ms: number): Spot {
  const far = Math.min(1, apart(from, to) / NEAR);
  const part = 1 - Math.exp(-ms / (SLOW + (FAST - SLOW) * far));
  return [from[0] + (to[0] - from[0]) * part, from[1] + (to[1] - from[1]) * part];
}
