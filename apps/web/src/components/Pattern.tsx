import { useId } from "react";
import type { PatternId } from "@/lib/types";

/**
 * The surface of a workshop, drawn rather than photographed: turning lines for clay,
 * grain for wood, a weave for cloth. One small tile each, repeated by the browser.
 * Lines use the current colour, so the parent decides ink and strength.
 */
const TILES: Record<PatternId, { size: [number, number]; draw: React.ReactNode }> = {
  khatam: {
    size: [68, 68],
    draw: (
      <g fill="none" stroke="currentColor" strokeWidth="1.1">
        <rect x="14" y="14" width="40" height="40" />
        <rect x="14" y="14" width="40" height="40" transform="rotate(45 34 34)" />
        <path d="M0 34h5.7M62.3 34H68M34 0v5.7M34 62.3V68" />
        <path d="M0 0l14 14M68 0 54 14M0 68l14-14M68 68 54 54" strokeDasharray="2 3" />
      </g>
    ),
  },
  rings: {
    size: [80, 80],
    draw: (
      <g fill="none" stroke="currentColor" strokeWidth="1">
        {[6, 13, 21, 30, 40].map((r) => (
          <circle key={r} cx="40" cy="40" r={r} />
        ))}
        {[8, 18].map((r) => (
          <g key={r}>
            <circle cx="0" cy="0" r={r} />
            <circle cx="80" cy="0" r={r} />
            <circle cx="0" cy="80" r={r} />
            <circle cx="80" cy="80" r={r} />
          </g>
        ))}
      </g>
    ),
  },
  grain: {
    size: [120, 60],
    draw: (
      <g fill="none" stroke="currentColor" strokeWidth="1">
        <path d="M0 6c30-5 50 5 80 0s30-3 40 0" />
        <path d="M0 16c20-4 34 8 60 2s40-6 60-2" />
        <path d="M0 27c18 0 26-6 44-6 12 0 14 9 0 9-18 0-26-3-44-3" />
        <path d="M52 26c20-8 46 2 68 1" />
        <path d="M0 38c40 6 70-6 120 0" />
        <path d="M0 49c30-4 60 6 90 1s20-2 30-1" />
        <path d="M0 58c50 2 80-4 120 0" />
      </g>
    ),
  },
  weave: {
    size: [32, 32],
    draw: (
      <g fill="none" stroke="currentColor" strokeWidth="1">
        <path d="M0 4h12M20 4h12M0 12h12M20 12h12" />
        <path d="M4 16v16M12 16v16" />
        <path d="M16 20h16M16 28h16" />
        <path d="M20 0v16M28 0v16" />
      </g>
    ),
  },
  stitch: {
    size: [44, 44],
    draw: (
      <g fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
        <path d="M2 11h40M2 33h40" strokeDasharray="7 4" />
        <path d="M11 0v44" strokeDasharray="1 5" strokeWidth="1.6" />
        <circle cx="33" cy="22" r="1.4" fill="currentColor" stroke="none" />
      </g>
    ),
  },
  hammer: {
    size: [48, 42],
    draw: (
      <g fill="none" stroke="currentColor" strokeWidth="1">
        <path d="M5 12a8 8 0 0 1 14 0M29 12a8 8 0 0 1 14 0" />
        <path d="M-7 33a8 8 0 0 1 14 0M17 33a8 8 0 0 1 14 0M41 33a8 8 0 0 1 14 0" />
        <path d="M8 16a5 5 0 0 0 8 0M32 16a5 5 0 0 0 8 0M20 37a5 5 0 0 0 8 0" opacity=".55" />
      </g>
    ),
  },
  courses: {
    size: [72, 40],
    draw: (
      <g fill="none" stroke="currentColor" strokeWidth="1">
        <path d="M0 0h72M0 20h72" />
        <path d="M18 0v20M54 0v20M0 20v20M36 20v20" />
      </g>
    ),
  },
  plait: {
    size: [36, 24],
    draw: (
      <g fill="none" stroke="currentColor" strokeWidth="1">
        <path d="M0 12 9 0l9 12 9-12 9 12" />
        <path d="M0 24 9 12l9 12 9-12 9 12" />
        <path d="M9 0v4M27 0v4M9 12v4M27 12v4" opacity=".6" />
      </g>
    ),
  },
  arc: {
    size: [48, 28],
    draw: (
      <g fill="none" stroke="currentColor" strokeWidth="1.1">
        <path d="M0 14a12 12 0 0 1 24 0a12 12 0 0 1 24 0" />
        <path d="M-12 28a12 12 0 0 1 24 0a12 12 0 0 1 24 0a12 12 0 0 1 24 0" />
        <path d="M6 14a6 6 0 0 1 12 0M30 14a6 6 0 0 1 12 0" opacity=".55" />
      </g>
    ),
  },
  pages: {
    size: [64, 48],
    draw: (
      <g fill="none" stroke="currentColor" strokeWidth="1">
        <path d="M0 6h64M0 9h64M0 12h64" />
        <path d="M0 30h64M0 33h64M0 36h64" />
        <path d="M20 12v18M44 36v12M44 0v6" strokeDasharray="2 3" />
      </g>
    ),
  },
  strings: {
    size: [56, 72],
    draw: (
      <g fill="none" stroke="currentColor">
        <path d="M8 0v72" strokeWidth="1.8" />
        <path d="M22 0v72" strokeWidth="1.4" />
        <path d="M36 0v72" strokeWidth="1" />
        <path d="M50 0v72" strokeWidth=".7" />
        <path d="M0 18h56M0 54h56" strokeWidth=".8" opacity=".6" />
      </g>
    ),
  },
  spiral: {
    size: [64, 64],
    draw: (
      <g fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round">
        <path d="M32 32a4 4 0 1 1 4 4a8 8 0 1 1-8-8a12 12 0 1 1 12 12a16 16 0 0 1-16-16" />
        <path d="M0 0c8 0 12 4 12 12M64 64c-8 0-12-4-12-12M64 0c0 8-4 12-12 12M0 64c0-8 4-12 12-12" />
      </g>
    ),
  },
};

export function Pattern({ id, className, scale = 1 }: { id: PatternId; className?: string; scale?: number }) {
  const tile = TILES[id] ?? TILES.khatam;
  const ref = `pattern-${id}-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <svg className={className} aria-hidden="true" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
      <defs>
        <pattern
          id={ref}
          width={tile.size[0]}
          height={tile.size[1]}
          patternUnits="userSpaceOnUse"
          patternTransform={`scale(${scale})`}
        >
          {tile.draw}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${ref})`} />
    </svg>
  );
}
