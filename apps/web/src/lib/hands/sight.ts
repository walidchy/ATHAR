/**
 * What was seen of the hand between two pictures. A reader that stalls has not seen the hand leave, and has not seen
 * what it did either: the two are counted apart, so that neither is held against the learner.
 */
export interface Sight {
  /** when a picture was last read */
  read: number;
  /** for how long the hand has been missing from the pictures that were read */
  away: number;
  /** the longest time during which nothing was read */
  blind: number;
}

/** Between two pictures this far apart, nobody knows any more where the hand was. */
const GLANCE = 500;

export const opened = (at: number): Sight => ({ read: at, away: 0, blind: 0 });

/** One more picture, read at the moment `at`, with the hand in it or not. */
export function looked(before: Sight, at: number, there: boolean): Sight {
  const gap = Math.max(0, at - before.read);
  return {
    read: at,
    away: there ? 0 : before.away + Math.min(gap, GLANCE),
    blind: Math.max(before.blind, gap),
  };
}
