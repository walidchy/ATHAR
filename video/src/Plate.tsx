/** A dark plate with cut corners, for words over the picture. Its edge separates it from a page that is dark too. */
import type { CSSProperties, ReactNode } from "react";
import { cut, PAINT } from "./theme";

const EDGE = 3;

export const Plate = ({ corner, style, children }: { corner: number; style: CSSProperties; children: ReactNode }) => (
  <div
    style={{ clipPath: cut(corner), padding: EDGE, background: `color-mix(in srgb, ${PAINT.sand} 38%, ${PAINT.char})` }}
  >
    {/* the cut is measured along the side: this much shorter, and the edge is as wide across the corner */}
    <div style={{ clipPath: cut(corner - EDGE * 0.59), background: PAINT.char, color: PAINT.ivory, ...style }}>
      {children}
    </div>
  </div>
);
