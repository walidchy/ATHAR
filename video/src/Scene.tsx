/** One scene after another. A scene comes in over the one before it, which plays on underneath until it is covered. */
import type { ReactNode } from "react";
import { AbsoluteFill, Sequence, useCurrentFrame } from "remotion";
import { useFormat } from "./format";
import { useMirrored } from "./language";
import { between } from "./motion";
import { PAINT, points, star } from "./theme";

/** How long a scene stays under the next one. */
export const OVERLAP = 26;

type Way =
  /** at once, on the beat */
  | { by: "cut" }
  /** along the edge of a square laid on its corner */
  | { by: "edge"; paint?: keyof typeof PAINT }
  /** through an eight-pointed star that opens around a place of the picture */
  | { by: "star"; x: number; y: number; radius: number };

function Way({ way, children }: { way: Way; children: ReactNode }) {
  const frame = useCurrentFrame();
  const { width, height } = useFormat();
  const mirrored = useMirrored();
  if (way.by === "edge") {
    const gone = between(frame, 0, 18);
    if (gone >= 1) return <AbsoluteFill>{children}</AbsoluteFill>;
    const band = height * 0.05;
    const reach = gone * (width + height + band);
    const corner = (far: number) =>
      mirrored ? `polygon(100% 0, calc(100% - ${far}px) 0, 100% ${far}px)` : `polygon(0 0, ${far}px 0, 0 ${far}px)`;
    return (
      <>
        <AbsoluteFill style={{ background: PAINT[way.paint ?? "saffron"], clipPath: corner(reach) }} />
        <AbsoluteFill style={{ clipPath: corner(Math.max(0, reach - band)) }}>{children}</AbsoluteFill>
      </>
    );
  }
  if (way.by === "star") {
    const open = between(frame, 0, OVERLAP);
    if (open >= 1) return <AbsoluteFill>{children}</AbsoluteFill>;
    // what is far from its middle must be uncovered too: the notches of the star reach less far than its points
    const all = Math.hypot(Math.max(way.x, width - way.x), Math.max(way.y, height - way.y)) / 0.76;
    const radius = way.radius * (all / way.radius) ** open;
    const shape = points(star(radius, way.x, way.y, -90 + 45 * open))
      .replaceAll(",", "px ")
      .replaceAll(/(\d) (-?\d)/g, "$1px, $2");
    return (
      <AbsoluteFill style={{ clipPath: `polygon(${shape}px)`, opacity: Math.min(1, frame / 4) }}>
        {children}
      </AbsoluteFill>
    );
  }
  return <AbsoluteFill>{children}</AbsoluteFill>;
}

export function Scene({
  from,
  to,
  way = { by: "cut" },
  children,
}: {
  from: number;
  to: number;
  way?: Way;
  children: ReactNode;
}) {
  return (
    <Sequence from={from} durationInFrames={to - from + OVERLAP}>
      <Way way={way}>{children}</Way>
    </Sequence>
  );
}
