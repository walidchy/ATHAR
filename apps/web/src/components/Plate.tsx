import type { CSSProperties, ReactNode } from "react";
import { cx } from "@/lib/format";
import { BED, clothLines, THREAD, warpLines } from "@/lib/loom";
import { isCloth, plateDrawing, type ClothPlate, type PanelPlate, type Picture } from "@/lib/plates";

const hundredths = (n: number) => Math.round(n * 100) / 100;

/**
 * A plate of a pattern book: the finished piece. A panel stands in the circle its compass drew; a cloth keeps the
 * fringe it leaves the loom with. `laid` is how many rings of a panel are glazed; the others are only drawn.
 * Without a `label` the plate is an ornament beside words that already name it. `lay` makes the piece once, ring after
 * ring or row after row, when it appears.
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
  const [half, drawing] = isCloth(picture) ? cloth(picture) : panel(picture, laid);
  return (
    <svg
      viewBox={[-half, -half, 2 * half, 2 * half].map(hundredths).join(" ")}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cx("plate", lay && "plate-lay", className)}
    >
      {drawing}
    </svg>
  );
}

/** Half of the square that holds the piece, and the piece around its middle. */
type Drawn = [half: number, drawing: ReactNode];

function panel(picture: PanelPlate, laid?: number): Drawn {
  const { reach, layers } = plateDrawing(picture);
  return [
    reach * 1.04,
    <>
      <circle className="plate-compass" r={hundredths(reach)} />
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
    </>,
  ];
}

function cloth({ rows, weft, warp }: ClothPlate): Drawn {
  const [threads, height] = [warp.length, rows.length];
  const fringe = Math.max(1.4, height / 18);
  const dye = (thread: number) => warp[thread];
  return [
    Math.max(threads, height + 2 * fringe) / 2,
    <g key="cloth" transform={`translate(${-threads / 2} ${-height / 2})`} fill="none">
      <g transform={`translate(0 ${-hundredths(fringe)})`} strokeWidth={0.34}>
        {warpLines(threads, hundredths(height + 2 * fringe), dye).map(({ d, stroke }) => (
          <path key={stroke} d={d} stroke={stroke} />
        ))}
      </g>
      <g className="plate-cloth" strokeWidth={THREAD} style={{ "--rows": height } as CSSProperties}>
        <rect width={threads} height={height} fill={BED} />
        {clothLines(rows, weft, dye).map(({ d, stroke }) => (
          <path key={stroke} d={d} stroke={stroke} />
        ))}
      </g>
    </g>,
  ];
}
