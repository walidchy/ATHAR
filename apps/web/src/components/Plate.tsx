import type { CSSProperties } from "react";
import { cx } from "@/lib/format";
import { plateDrawing, type Picture } from "@/lib/plates";

/**
 * A plate of a pattern book: the finished piece in the circle its compass drew.
 * `laid` is how many of its rings are glazed; the others are only drawn. Without a `label` the plate is an ornament
 * beside words that already name it. `lay` makes it once, ring after ring, when it appears.
 */
export function Plate({
  picture,
  laid,
  label,
  lay = false,
  className,
}: {
  picture: Picture;
  laid?: number;
  label?: string;
  lay?: boolean;
  className?: string;
}) {
  const { reach, layers } = plateDrawing(picture);
  const half = reach * 1.04;
  return (
    <svg
      viewBox={[-half, -half, 2 * half, 2 * half].map((n) => Math.round(n * 100) / 100).join(" ")}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cx("plate", lay && "plate-lay", className)}
    >
      <circle className="plate-compass" r={Math.round(reach * 100) / 100} />
      {layers.map(({ d, fill }, i) => (
        <path
          key={i}
          className="plate-ring"
          data-drawn={laid !== undefined && i >= laid ? "" : undefined}
          d={d}
          fill={fill}
          style={{ "--ring": i } as CSSProperties}
        />
      ))}
    </svg>
  );
}
