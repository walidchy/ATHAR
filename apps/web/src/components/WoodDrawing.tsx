import type { CSSProperties } from "react";
import type { Drawing } from "@/lib/joinery";
import { TIMBER } from "@/lib/timber";

/**
 * Cut wood on paper: each side in its own shade, and a line where the wood turns. The sides of one part are painted one
 * beside the other, so each has a hair of its own colour around it: without that the paper shows between them.
 */
export function WoodDrawing({ strokes }: { strokes: Drawing["strokes"] }) {
  return strokes.map(({ part, d, fill }, i) => (
    <path
      key={i}
      className="wood"
      d={d}
      fill={fill ?? "none"}
      stroke={fill ?? TIMBER.edge}
      style={{ "--part": part } as CSSProperties}
    />
  ));
}
