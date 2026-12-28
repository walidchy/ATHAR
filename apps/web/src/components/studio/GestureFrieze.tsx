"use client";

import { useT } from "@/i18n/client";
import { median, type Asked, type Stroke } from "@/lib/gesture";

const HIGH = 64;
const POINT = 7;

/** The stretch of time each stroke stands for: from one turn to the next, or half way to the blows around it. */
function spans(strokes: readonly Stroke[], blows: boolean): [from: number, to: number][] {
  if (!blows) return strokes.map((s) => [s.from, s.to]);
  const half = (a: Stroke, b: Stroke) => (a.at + b.at) / 2;
  return strokes.map((s, i) => {
    const before = i ? half(strokes[i - 1], s) : null;
    const after = i < strokes.length - 1 ? half(s, strokes[i + 1]) : null;
    return [before ?? 2 * s.at - (after ?? s.at + 400), after ?? 2 * s.at - (before ?? s.at - 400)];
  });
}

/**
 * What the hand did, laid as tiles on a line of time: a tile is as wide as the time it took and as high as it was long.
 * The places still to fill are drawn in pencil, one usual tile apart.
 */
export function GestureFrieze({ strokes, asked }: { strokes: readonly Stroke[]; asked: Asked }) {
  const { t } = useT();
  const blows = asked.counts === "blow";
  const times = spans(strokes, blows);
  const usual = strokes.length ? median(times.map(([from, to]) => to - from)) : 1;
  const long = strokes.length ? median(strokes.map((s) => s.length)) : 1;
  const left = Math.max(0, asked.count - strokes.length);
  const begin = times[0]?.[0] ?? 0;
  const laid = (times[times.length - 1]?.[1] ?? 0) - begin;
  const wide = 1000 / (laid + left * usual);
  /** The usual stroke takes five eighths of the height, so that a longer one has somewhere to go. */
  const height = (stroke: Stroke) => Math.min(HIGH - 2, (stroke.length / long) * HIGH * 0.625);
  const tile = (x0: number, x1: number, high: number) => {
    const [a, b] = [x0 + 1, Math.max(x0 + 2, x1 - 1)];
    const cut = Math.min(POINT, (b - a) / 2);
    const [top, low, mid] = [(HIGH - high) / 2, (HIGH + high) / 2, HIGH / 2];
    return `M${a} ${mid}L${a + cut} ${top}H${b - cut}L${b} ${mid}L${b - cut} ${low}H${a + cut}Z`;
  };
  return (
    <svg
      viewBox={`0 0 1000 ${HIGH}`}
      preserveAspectRatio="none"
      className="block h-16 w-full"
      role="img"
      aria-label={t("studio.gesture.of", { n: strokes.length, of: asked.count })}
    >
      {strokes.map((stroke, i) => (
        <path
          key={i}
          d={tile((times[i][0] - begin) * wide, (times[i][1] - begin) * wide, height(stroke))}
          fill={(blows ? i % 2 : stroke.way < 0) ? "var(--env-accent2)" : "var(--env-accent)"}
          stroke="var(--color-joint)"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
        />
      ))}
      {Array.from({ length: left }, (_, i) => (
        <path
          key={`left-${i}`}
          d={tile((laid + i * usual) * wide, (laid + (i + 1) * usual) * wide, HIGH * 0.625)}
          fill="none"
          stroke="var(--muted)"
          strokeWidth="1"
          strokeDasharray="4 4"
          vectorEffect="non-scaling-stroke"
        />
      ))}
      {strokes.length > 1 &&
        [-1, 1].map((side) => (
          <path
            key={side}
            d={`M0 ${HIGH / 2 + side * HIGH * 0.3125}H${laid * wide}`}
            stroke="var(--fg)"
            strokeWidth="1"
            strokeDasharray="2 3"
            opacity="0.55"
            vectorEffect="non-scaling-stroke"
          />
        ))}
    </svg>
  );
}
