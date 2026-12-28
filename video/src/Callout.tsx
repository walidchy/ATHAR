/** The name of what is happening on screen, on a plate with the cut corners of ATHAR. */
import type { CSSProperties } from "react";
import { useCurrentFrame } from "remotion";
import { useFormat } from "./format";
import { useMirrored } from "./language";
import { arrive, between, mix } from "./motion";
import { Plate } from "./Plate";
import { DISPLAY, PAINT, points, star, TEXT } from "./theme";

const STAR = points(star(21, 24, 24));
/** Kufam sits high in its line: cut to its capitals, a name is in the middle of its plate. */
const TRIMMED = { textBox: "trim-both cap alphabetic" } as CSSProperties;

/**
 * On the tall film a long name takes two lines, as even as its words allow, on a plate no wider than they are. The
 * Arabic letters of Kufam are the wider ones, so fewer of them fit on one line.
 */
function lines(text: string, tall: boolean): string {
  const room = /[\u0621-\u064a]/.test(text) ? 22 : 26;
  if (!tall || text.length < room) return text;
  const off = (at: number) => Math.abs(at - text.length / 2);
  const spaces = [...text.matchAll(/ /g)].map(({ index }) => index);
  const middle = spaces.reduce((best, at) => (off(at) < off(best) ? at : best));
  return `${text.slice(0, middle)}\n${text.slice(middle + 1)}`;
}

export function Callout({ from, to, children, note }: { from: number; to: number; children: string; note?: string }) {
  const frame = useCurrentFrame();
  const { tall } = useFormat();
  const mirrored = useMirrored();
  if (frame < from || frame >= to) return null;
  const come = arrive(frame, from, 16);
  const leave = between(frame, to - 8, to);
  const size = tall ? 62 : 58;
  // it is written from the side a line starts on, and wiped away after the last word
  const [hidden, gone] = [mix(100, 0, come), mix(0, 100, leave)];
  return (
    <div
      style={{
        position: "absolute",
        insetInlineStart: tall ? 40 : 64,
        insetInlineEnd: tall ? 40 : undefined,
        top: tall ? 24 : 56,
        height: tall ? 190 : undefined,
        display: "flex",
        alignItems: "center",
        clipPath: mirrored ? `inset(0 ${gone}% 0 ${hidden}%)` : `inset(0 ${hidden}% 0 ${gone}%)`,
      }}
    >
      <Plate
        corner={18}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 22,
          padding: tall ? "28px 34px 28px 24px" : "25px 34px 25px 22px",
        }}
      >
        <svg
          viewBox="0 0 48 48"
          width={size * 0.95}
          height={size * 0.95}
          style={{ flexShrink: 0, rotate: `${mix(-90, 0, arrive(frame, from + 2, 26))}deg` }}
        >
          <polygon points={STAR} fill={PAINT.saffron} />
        </svg>
        <div>
          <div style={{ font: `600 ${size}px/1.12 ${DISPLAY}`, whiteSpace: "pre", ...TRIMMED }}>
            {lines(children, tall)}
          </div>
          {note && (
            <div style={{ marginTop: 20, font: `500 ${tall ? 35 : 32}px/1.2 ${TEXT}`, color: PAINT.sand, ...TRIMMED }}>
              {note}
            </div>
          )}
        </div>
      </Plate>
    </div>
  );
}
