import type { ReactNode } from "react";
import { paintOf, type Paint } from "@/components/BenchDrawing";
import { STAR_POINTS } from "@/components/Logo";
import { StarMark } from "@/components/space/StarMark";
import { LevelStar } from "@/components/ui";
import { cx } from "@/lib/format";
import { HOUSE } from "@/lib/learn";
import { rowsOf } from "@/lib/rows";
import type { Level } from "@/lib/types";

/** A phone held up to a gesture: what it sees, and the light that says it is recording. */
const Filmed = ({ ink, one, two, deep }: Paint) => (
  <>
    <rect x="26" y="7" width="44" height="82" rx="4" fill={one} stroke={ink} strokeWidth="1.8" />
    <rect x="30.5" y="14" width="35" height="59" fill={deep} />
    <polygon
      points={STAR_POINTS}
      transform="translate(34.8 30.3) scale(0.55)"
      fill="none"
      stroke={ink}
      strokeWidth="3"
    />
    <path d="M35 26v-6h6M61 26v-6h-6M35 61v6h6M61 61v6h-6" fill="none" stroke={ink} strokeWidth="1.4" />
    <circle cx="48" cy="81" r="3.6" fill={two} />
  </>
);

const VOICE = [3, 7, 13, 9, 4, 6, 15, 18, 11, 5, 4, 10, 14, 8, 3];
const LINES = [22, 17, 20, 11];

/** A voice, the words it said written under it, and the cuts between one gesture and the next. */
const Drafted = ({ ink, two }: Paint) => (
  <g fill="none" strokeLinecap="round">
    <path d={VOICE.map((h, i) => `M${8.8 + i * 5.6} ${28 - h}v${2 * h}`).join("")} stroke={two} strokeWidth="2.6" />
    <path
      d={[0, 1, 2]
        .flatMap((part) => LINES.map((_, i) => `M${8 + part * 29} ${59 + i * 8.5}h${LINES[(i + part) % LINES.length]}`))
        .join("")}
      stroke={ink}
      strokeWidth="2.6"
    />
    <path d="M33.4 6V90M62.4 6V90" stroke={ink} strokeWidth="1.4" strokeDasharray="0.1 4" />
  </g>
);

/** A reed pen over the words: one is struck out and written again. */
const Corrected = ({ ink, one, two }: Paint) => (
  <g fill="none" strokeLinecap="round">
    <path d="M10 22H62M10 34H48M10 70H78M10 82H56" stroke={ink} strokeWidth="2.6" />
    <path d="M10 54H30" stroke={ink} strokeWidth="2.6" strokeOpacity="0.6" />
    <path d="M8 58L32 50" stroke={two} strokeWidth="1.8" />
    <path d="M38 54H56" stroke={two} strokeWidth="3.4" />
    <g transform="translate(58 54) rotate(-50)" stroke={ink} strokeWidth="1.5" strokeLinejoin="round">
      <path d="M0 0L10 -4.4H50V4.4H10Z" fill={one} />
      <path d="M0 0H9" />
    </g>
  </g>
);

const PLACE = 58;

/** One star of the wall takes its glaze among those that still wait. */
const Decided = ({ ink, one, two }: Paint) => (
  <g color={ink}>
    {[-1, 0, 1].flatMap((row) =>
      [-1, 0, 1].map((column) => (
        <g key={`${row} ${column}`} transform={`translate(${19 + column * PLACE} ${19 + row * PLACE})`}>
          <StarMark state={row || column ? "pencil" : "laid"} accent={one} accent2={two} size={PLACE} />
        </g>
      )),
    )}
  </g>
);

const DRAWINGS: ((paint: Paint) => ReactNode)[] = [Filmed, Drafted, Corrected, Decided];

/** A stage of the road, and the star a craft wears once that stage is behind it. */
export interface Stage {
  level: Level;
  title: string;
  body: string;
}

/** From a recording to a lesson: the four stages side by side, each drawn on the dark ground of the house. */
export function Road({ stages, className }: { stages: Stage[]; className?: string }) {
  return (
    <ol className={cx("frieze frieze-told", className)} style={rowsOf(stages.length)}>
      {stages.map(({ level, title, body }, i) => {
        const Drawing = DRAWINGS[i];
        return (
          <li key={title}>
            <svg viewBox="0 0 96 96" aria-hidden="true" className="frieze-drawing" style={{ background: HOUSE.deep }}>
              <Drawing {...paintOf(HOUSE)} />
            </svg>
            <div className="frieze-name">
              <LevelStar level={level} size={28} />
              <div className="min-w-0">
                <h3 className="text-xl">{title}</h3>
                <p className="mt-1.5 text-muted">{body}</p>
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
