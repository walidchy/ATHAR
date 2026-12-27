import { ARRIVE, TRAVEL } from "./theme";

export type V3 = readonly [number, number, number];

/** How far something has come between two frames, 0 to 1. */
export const between = (frame: number, from: number, to: number, easing = TRAVEL) =>
  easing(Math.max(0, Math.min(1, (frame - from) / (to - from))));
export const arrive = (frame: number, from: number, frames = 18) => between(frame, from, from + frames, ARRIVE);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const mix3 = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/**
 * A smooth way through points given at certain frames. It passes through every one of them without stopping (a cubic
 * of Hermite whose slopes never overshoot), and rests at both ends.
 */
export function path<K extends string>(keys: readonly ({ at: number } & Record<K, number>)[], frame: number) {
  const names = Object.keys(keys[0]).filter((name) => name !== "at") as K[];
  const last = keys.length - 1;
  const i = Math.max(
    0,
    Math.min(
      last - 1,
      keys.findLastIndex((key) => key.at <= frame),
    ),
  );
  const [a, b] = [keys[i], keys[Math.min(i + 1, last)]];
  const span = Math.max(1e-6, b.at - a.at);
  const t = Math.max(0, Math.min(1, (frame - a.at) / span));
  const slope = (n: number, name: K) => {
    if (n <= 0 || n >= last) return 0;
    const before = (keys[n][name] - keys[n - 1][name]) / (keys[n].at - keys[n - 1].at);
    const after = (keys[n + 1][name] - keys[n][name]) / (keys[n + 1].at - keys[n].at);
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  };
  const [t2, t3] = [t * t, t * t * t];
  return Object.fromEntries(
    names.map((name) => [
      name,
      (2 * t3 - 3 * t2 + 1) * a[name] +
        (t3 - 2 * t2 + t) * span * slope(i, name) +
        (-2 * t3 + 3 * t2) * b[name] +
        (t3 - t2) * span * slope(i + 1, name),
    ]),
  ) as Record<K, number>;
}

/** Film time to footage time. The speed changes smoothly from one stretch to the next and never turns back. */
export function pace(keys: readonly (readonly [number, number])[], frame: number): number {
  const last = keys.length - 1;
  const speed = (n: number) => (keys[n + 1][1] - keys[n][1]) / (keys[n + 1][0] - keys[n][0]);
  if (frame <= keys[0][0]) return keys[0][1];
  if (frame >= keys[last][0]) return keys[last][1];
  const i = keys.findLastIndex(([at]) => at <= frame);
  const slope = (n: number) => {
    if (n === 0) return speed(0);
    if (n === last) return speed(last - 1);
    const [a, b] = [speed(n - 1), speed(n)];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  const [[from, start], [to, end]] = [keys[i], keys[i + 1]];
  const span = to - from;
  const t = (frame - from) / span;
  const [t2, t3] = [t * t, t * t * t];
  return (
    (2 * t3 - 3 * t2 + 1) * start +
    (t3 - 2 * t2 + t) * span * slope(i) +
    (-2 * t3 + 3 * t2) * end +
    (t3 - t2) * span * slope(i + 1)
  );
}
