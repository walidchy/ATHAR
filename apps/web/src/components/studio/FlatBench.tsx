import { useMemo } from "react";
import { WoodDrawing } from "@/components/WoodDrawing";
import { cx } from "@/lib/format";
import {
  boxOf,
  closed,
  drawing,
  isFlat,
  LYING,
  seen,
  silhouette,
  STANDING,
  type Mm3,
  type Stock,
  type View,
} from "@/lib/joinery";
import { stocks, type Slot, type Work } from "@/lib/wood";

const line = (points: readonly (readonly [number, number])[]) =>
  points.map(([x, y], i) => `${i ? "L" : "M"}${Math.round(x)} ${Math.round(y)}`).join("");

/** An empty place: the outline of a block, and the three edges that meet at its nearest corner. */
function outline(view: View, slot: Slot): { around: string; edges: string } {
  const box = boxOf(slot);
  const [x0, y0, z0, x1, y1, z1] = box;
  const near = seen(view, [x1, y1, z1]);
  const next: Mm3[] = [
    [x0, y1, z1],
    [x1, y0, z1],
    [x1, y1, z0],
  ];
  return {
    around: `${line(silhouette(view, box))}z`,
    edges: next.map((to) => line([near, seen(view, to)])).join(""),
  };
}

/** The part a stroke belongs to, so that a press on any of its sides finds it. */
function pressed(target: EventTarget, parts: readonly Stock[]): string | undefined {
  const path = (target as Element).closest<SVGElement>("[data-part]");
  return path ? parts[Number(path.dataset.part)]?.id : undefined;
}

/**
 * One of the two benches as a drawing, for a screen without 3D: the parts that are there, and the empty places. The
 * places of the part in hand are drawn over the others, so that a press finds them first.
 */
export function FlatBench({
  work,
  name,
  chosen,
  here,
  filled,
  part,
  refused,
  blamed,
  inspect,
  onPlace,
  onInspect,
}: {
  work: Work;
  name: string;
  chosen: boolean;
  /** The places filled on this bench, and on both. */
  here: readonly string[];
  filled: readonly string[];
  /** The kind of part in hand. Without one, or while the engine is at work, nothing can be placed. */
  part: string | null;
  refused: string | null;
  blamed: readonly string[];
  inspect: string | null;
  onPlace: (slot: string) => void;
  onInspect: (slot: string | null) => void;
}) {
  const { view, frame, outlines } = useMemo(() => {
    const view = isFlat(work.slots) ? LYING : STANDING;
    const points = work.slots.flatMap((slot) => silhouette(view, boxOf(slot)));
    const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
    const [left, top] = [Math.min(...xs), Math.min(...ys)];
    const [width, height] = [Math.max(...xs) - left, Math.max(...ys) - top];
    const room = Math.max(width, height) * 0.04;
    const near = (slot: Slot) => boxOf(slot).reduce((sum, v) => sum + v, 0);
    return {
      view,
      frame: [left - room, top - room, width + 2 * room, height + 2 * room].map(Math.round).join(" "),
      outlines: [...work.slots].sort((a, b) => near(a) - near(b)).map((slot) => ({ slot, ...outline(view, slot) })),
    };
  }, [work]);
  const parts = useMemo(() => {
    const wood = stocks(work);
    return here.flatMap((id) => wood.get(id) ?? []);
  }, [work, here]);
  const strokes = useMemo(() => drawing(closed(parts), view).strokes, [parts, view]);
  const marked = [...blamed, ...(inspect ? [inspect] : [])];

  return (
    <figure className={cx("flex min-w-0 flex-1 flex-col border-2 bg-card p-2", chosen ? "border-env2" : "border-line")}>
      <figcaption className="mb-1 text-xs font-semibold">{name}</figcaption>
      <svg viewBox={frame} className="min-h-0 w-full flex-1" aria-hidden="true">
        <g
          className="cursor-pointer"
          onClick={(e) => {
            const id = pressed(e.target, parts);
            if (id) onInspect(id === inspect ? null : id);
          }}
        >
          <WoodDrawing strokes={strokes} />
        </g>
        {outlines
          .filter(({ slot }) => marked.includes(slot.id) && here.includes(slot.id))
          .map(({ slot, around }) => (
            <path
              key={slot.id}
              d={around}
              className="place pointer-events-none"
              fill="none"
              stroke={blamed.includes(slot.id) ? "var(--warn)" : "var(--env-accent2)"}
              strokeWidth={3}
            />
          ))}
        {outlines
          .filter(({ slot }) => !filled.includes(slot.id))
          .sort((a, b) => Number(a.slot.part === part) - Number(b.slot.part === part))
          .map(({ slot, around, edges }) => {
            const bad = refused === slot.id;
            const meant = slot.part === part;
            return (
              <g
                key={slot.id}
                className={part ? "cursor-pointer" : undefined}
                onClick={part ? () => onPlace(slot.id) : undefined}
                opacity={meant || bad ? 1 : 0.35}
              >
                <path
                  d={around}
                  className="place"
                  fill={bad ? "var(--warn)" : "var(--env-accent2)"}
                  fillOpacity={bad ? 0.3 : meant ? 0.12 : 0.04}
                  stroke={bad ? "var(--warn)" : "var(--env-accent2)"}
                  strokeWidth={1.4}
                />
                <path
                  d={edges}
                  className="place"
                  fill="none"
                  stroke={bad ? "var(--warn)" : "var(--env-accent2)"}
                  strokeWidth={0.8}
                />
              </g>
            );
          })}
      </svg>
    </figure>
  );
}
