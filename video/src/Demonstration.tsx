/**
 * A recording made for the film, so that the road from a recording to a lesson can be shown without borrowing anyone's
 * voice or hands. It says on every frame that it is a demonstration.
 */
import { AbsoluteFill, Audio, interpolate, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { type Language, Spoken, useLanguage, useWords } from "./language";
import { DISPLAY, FPS, PAINT, PLASTER, points, star, TEXT, TRAVEL } from "./theme";

/** Seconds for each gesture: it is said, then done, the way it goes in a workshop. The same words last longer in Arabic. */
const SHOTS: Record<Language, number[]> = { ar: [7, 13, 11], en: [7, 11, 9] };
export const demonstrationFrames = (language: Language) => SHOTS[language].reduce((sum, one) => sum + one, 0) * FPS;
const R = 236;
const at = { x: 640, y: 385 };

const square = (turn: number) =>
  Array.from({ length: 4 }, (_, k) => {
    const a = ((45 + turn + 90 * k) * Math.PI) / 180;
    return [at.x + R * Math.cos(a), at.y + R * Math.sin(a)] as const;
  });

const PEN = { fill: "none", strokeWidth: 9, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const passed = (frame: number, from: number, to: number) =>
  interpolate(frame, [from, to], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: TRAVEL });

function Shot({ n }: { n: 0 | 1 | 2 }) {
  const frame = useCurrentFrame();
  const { durationInFrames: length } = useVideoConfig();
  const { notice, parts } = useWords().demonstration;
  const drawn = (share: number) => ({ pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 - share });
  return (
    <AbsoluteFill style={{ background: [PLASTER.day, PAINT.ivory, "#e7dcc6"][n] }}>
      <svg viewBox="0 0 1280 720">
        <circle
          cx={at.x}
          cy={at.y}
          r={R}
          fill="none"
          stroke={PAINT.char}
          strokeOpacity={0.3}
          strokeWidth={2}
          strokeDasharray="3 9"
        />
        {n === 0 && (
          <polygon points={points(square(0))} {...PEN} stroke={PAINT.emerald} {...drawn(passed(frame, 10, 84))} />
        )}
        {n === 1 && (
          <>
            <polygon points={points(square(0))} {...PEN} stroke={PAINT.emerald} />
            <polygon
              points={points(square(45 * passed(frame, 0.3 * length, 0.58 * length)))}
              {...PEN}
              stroke={PAINT.saffron}
            />
          </>
        )}
        {n === 2 && (
          <>
            <polygon points={points(square(0))} {...PEN} strokeWidth={3} stroke={PAINT.emerald} strokeOpacity={0.4} />
            <polygon points={points(square(45))} {...PEN} strokeWidth={3} stroke={PAINT.saffron} strokeOpacity={0.5} />
            <polygon
              points={points(star(R, at.x, at.y))}
              {...PEN}
              stroke={PAINT.terra}
              {...drawn(passed(frame, 8, 110))}
            />
          </>
        )}
      </svg>
      <div
        style={{
          position: "absolute",
          inset: "0 0 auto",
          padding: "18px 28px",
          background: PAINT.char,
          color: PAINT.ivory,
          font: `500 24px ${TEXT}`,
        }}
      >
        {notice}
      </div>
      {/* at the top: the bottom of the picture belongs to the captions of the player */}
      <div
        style={{ position: "absolute", insetInlineStart: 28, top: 92, color: PAINT.char, font: `600 40px ${DISPLAY}` }}
      >
        {parts[n]}
      </div>
    </AbsoluteFill>
  );
}

function Shots() {
  const language = useLanguage();
  let from = 0;
  return (
    <AbsoluteFill>
      {([0, 1, 2] as const).map((n) => {
        const start = from;
        const length = SHOTS[language][n] * FPS;
        from += length;
        return (
          <Sequence key={n} from={start} durationInFrames={length}>
            <Shot n={n} />
            <Sequence from={12}>
              <Audio src={staticFile(`sound/voice/${language}/recording-${n + 1}.mp3`)} />
            </Sequence>
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
}

export const Demonstration = ({ language }: { language: Language }) => (
  <Spoken language={language}>
    <Shots />
  </Spoken>
);
