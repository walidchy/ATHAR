import type { CSSProperties } from "react";
import type { Asked } from "@/lib/gesture";
import { drawnHand, pathOf, stagesOf } from "@/lib/hands/demo";
import type { Spot } from "@/lib/hands/hand";
import { starAt, tilesOf } from "@/lib/hands/tiles";
import type { Environment } from "@/lib/types";

const RATIO = 4 / 3;
const HIGH = 300;
/** Larger than on the bench, where there must be room for the learner's own. */
const PALM = 0.2;
const MARGIN = 6;

const line = (points: readonly Spot[], close = true) =>
  `M${points.map(([x, y]) => `${Math.round(x * HIGH)} ${Math.round(y * HIGH)}`).join("L")}${close ? "Z" : ""}`;

/**
 * A gesture on paper: the hand is drawn where it was at a few even moments, and laid in tiles where the stroke ends.
 * An ornament beside the name of the exercise. Under the pointer the moments follow one another again.
 */
export function HandPlate({ asked, env, className }: { asked: Asked; env: Environment; className?: string }) {
  const stages = stagesOf(asked, RATIO).map((place) => tilesOf(drawnHand(place, PALM)));
  const last = stages.length - 1;
  const fills = { one: "var(--env-accent)", two: "var(--env-accent2)", bone: "var(--color-bone)" };
  const path = pathOf(asked, RATIO);
  const spots = [...path, ...stages.flatMap((tiles) => tiles.flatMap((tile) => tile.points))];
  const [xs, ys] = [spots.map(([x]) => x * HIGH), spots.map(([, y]) => y * HIGH)];
  const [left, top, right, low] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  // the exercise that keeps a given pace shows its four beats beside the hand
  const beats = asked.tempo ? [0, 1, 2, 3].map((i): Spot => [right / HIGH + 0.09, top / HIGH + 0.12 + i * 0.11]) : [];
  const box = [
    left - MARGIN,
    top - MARGIN,
    right - left + 2 * MARGIN + (beats.length ? 34 : 0),
    low - top + 2 * MARGIN,
  ];
  return (
    <svg
      viewBox={box.map(Math.round).join(" ")}
      aria-hidden="true"
      className={className}
      stroke={env.surface}
      strokeLinejoin="round"
    >
      <path d={line(path, false)} fill="none" strokeWidth="1.4" strokeDasharray="5 5" strokeOpacity="0.6" />
      {stages.map((tiles, i) => (
        <g key={i} className="hand-stage" style={{ "--stage": i } as CSSProperties}>
          {i < last ? (
            <path
              d={tiles.map((tile) => line(tile.points)).join("")}
              fill={env.deep}
              fillOpacity="0.8"
              strokeWidth="1.3"
              strokeOpacity={0.3 + (0.45 * i) / last}
            />
          ) : (
            tiles.map((tile, k) => (
              <path
                key={k}
                d={line(tile.points)}
                fill={fills[tile.glaze]}
                stroke="var(--color-joint)"
                strokeWidth="2.4"
              />
            ))
          )}
        </g>
      ))}
      {beats.map((beat, i) => (
        <path key={i} d={line(starAt(beat, 0.026, 2, 1))} fill={env.surface} stroke="none" />
      ))}
    </svg>
  );
}
