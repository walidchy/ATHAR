import { useId } from "react";

/** The mark: one khatam, half raw clay and half glazed. What ATHAR does to a craft. */
const STAR = (() => {
  const points: string[] = [];
  for (let k = 0; k < 16; k++) {
    const radius = k % 2 === 0 ? 21 : 21 * 0.76536686;
    const a = (k * Math.PI) / 8 - Math.PI / 2;
    points.push(`${(24 + radius * Math.cos(a)).toFixed(2)},${(24 + radius * Math.sin(a)).toFixed(2)}`);
  }
  return points.join(" ");
})();

export function Mark({ size = 28, className }: { size?: number; className?: string }) {
  // the mark is drawn several times on a page (header, menu, footer): each copy names its own clips
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" className={className}>
      <defs>
        <clipPath id={`${id}-raw`}>
          <path d="M0 0H48L0 48Z" />
        </clipPath>
        <clipPath id={`${id}-glazed`}>
          <path d="M48 0V48H0Z" />
        </clipPath>
      </defs>
      <polygon points={STAR} fill="var(--color-terra)" clipPath={`url(#${id}-raw)`} />
      <polygon points={STAR} fill="var(--color-emerald)" clipPath={`url(#${id}-glazed)`} />
      <path d="M41.5 6.5 6.5 41.5" stroke="var(--bg)" strokeWidth="2.2" />
      <circle cx="24" cy="24" r="3.4" fill="var(--color-saffron)" />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <Mark size={30} />
      {/* Kufam sits high in its line: trimmed to its capitals, the name is centred on the star and the menu */}
      <span className="flex items-baseline gap-2 [&>span]:[text-box:trim-both_cap_alphabetic]">
        <span className="display text-xl" lang="en" dir="ltr">
          ATHAR
        </span>
        {!compact && (
          <span className="display text-xl text-muted" lang="ar" dir="rtl">
            أثر
          </span>
        )}
      </span>
    </span>
  );
}

/** A single eight-point star, the unit of every wall in ATHAR. */
export function Star({
  size = 16,
  className,
  style,
}: {
  size?: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" className={className} style={style}>
      <polygon points={STAR} fill="currentColor" />
    </svg>
  );
}

export const STAR_POINTS = STAR;
