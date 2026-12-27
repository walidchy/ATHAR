import { ownWall } from "@/lib/wall/own";
import { PITCH } from "@/lib/wall/pattern";

const STAR = ownWall(1).stars[0];
const HALF = PITCH / 2;

/**
 * One star of the wall, small, beside a line of text. The same three states everywhere:
 * `pencil` (only drawn), `begun` (its heart is set), `laid` (the whole star is glazed).
 * The state is a shape, so it never depends on telling colours apart; the words beside it say it too.
 */
export function StarMark({
  state,
  accent = "var(--env-accent)",
  accent2 = "var(--env-accent2)",
  size = 20,
  className,
}: {
  state: "pencil" | "begun" | "laid";
  accent?: string;
  accent2?: string;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox={`${-HALF} ${-HALF} ${PITCH} ${PITCH}`}
      aria-hidden="true"
      className={className}
      style={{ flex: "none" }}
    >
      {state === "laid" && (
        <g stroke="var(--color-joint)" strokeWidth="0.09" strokeLinejoin="round">
          <path d={STAR.points} fill="var(--color-bone)" />
          <path d={STAR.almonds} fill={accent2} />
          <path d={STAR.heart} fill={accent} />
        </g>
      )}
      {state === "begun" && (
        <>
          <path
            d={STAR.ring}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
            vectorEffect="non-scaling-stroke"
            strokeDasharray="2.5 2"
            opacity="0.7"
          />
          <path d={STAR.heart} fill={accent} stroke="var(--color-joint)" strokeWidth="0.09" strokeLinejoin="round" />
        </>
      )}
      {state === "pencil" && (
        <path
          d={STAR.ring}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
          vectorEffect="non-scaling-stroke"
          strokeDasharray="2.5 2"
          opacity="0.7"
        />
      )}
    </svg>
  );
}
