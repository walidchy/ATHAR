"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { StarMark } from "@/components/space/StarMark";
import { useT } from "@/i18n/client";
import { cx } from "@/lib/format";
import type { CraftMap, MapEdge, MapNode } from "@/lib/world";

/**
 * What leads to what in a craft, as stars joined by lines: from the lesson to the exercise it prepares, and on to the
 * project. Pointing at one leaves only what it is tied to. A phone has no room for it, and nothing in it is only here.
 */
export function WorldMap({
  map: { lessons, exercises, projects, edges },
  labels,
}: {
  map: CraftMap;
  labels: { lessons: string; exercises: string; projects: string; done: string };
}) {
  const { dir } = useT();
  const box = useRef<HTMLDivElement>(null);
  const [lines, setLines] = useState<(MapEdge & { d: string })[]>([]);
  const [focus, setFocus] = useState<string | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const draw = () => {
      const frame = el.getBoundingClientRect();
      const at = new Map<string, DOMRect>();
      el.querySelectorAll<HTMLElement>("[data-node]").forEach((node) =>
        at.set(node.dataset.node!, node.getBoundingClientRect()),
      );
      const rtl = dir === "rtl";
      setLines(
        edges.flatMap((edge) => {
          const a = at.get(edge.from);
          const b = at.get(edge.to);
          if (!a || !b) return [];
          const x1 = (rtl ? a.left : a.right) - frame.left;
          const x2 = (rtl ? b.right : b.left) - frame.left;
          const y1 = a.top + a.height / 2 - frame.top;
          const y2 = b.top + b.height / 2 - frame.top;
          const bend = (x2 - x1) * 0.5;
          return [{ d: `M${x1},${y1} C${x1 + bend},${y1} ${x2 - bend},${y2} ${x2},${y2}`, ...edge }];
        }),
      );
    };
    draw();
    const watcher = new ResizeObserver(draw);
    watcher.observe(el);
    return () => watcher.disconnect();
  }, [edges, dir]);

  const tied = (id: string) =>
    focus === null ||
    focus === id ||
    edges.some((edge) => (edge.from === focus && edge.to === id) || (edge.to === focus && edge.from === id));

  const column = (heading: string, nodes: MapNode[]) => (
    <div className="flex flex-col">
      <h3 className="text-lg">{heading}</h3>
      <ul className="my-auto space-y-1 pt-3">
        {nodes.map((node) => (
          <li key={node.id}>
            {/* it stands on the ground of the page, so that a line on its way further passes behind the words */}
            <Link
              href={node.href}
              data-node={node.id}
              onMouseEnter={() => setFocus(node.id)}
              onMouseLeave={() => setFocus(null)}
              onFocus={() => setFocus(node.id)}
              onBlur={() => setFocus(null)}
              className={cx(
                "link-name relative z-[1] inline-flex items-center gap-2.5 bg-bg py-1.5 pe-3 font-semibold leading-snug transition-opacity",
                !tied(node.id) && "opacity-35",
              )}
            >
              <StarMark state={node.done ? "laid" : node.begun ? "begun" : "pencil"} size={24} />
              <span>
                {node.title}
                {node.done && <span className="sr-only"> ({labels.done})</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <div ref={box} className="relative mt-7 grid grid-cols-[repeat(3,auto)] justify-between gap-x-12 lg:gap-x-20">
      <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
        {lines.map((line) => {
          const on = focus !== null && (line.from === focus || line.to === focus);
          // it would run through the exercises on its way: it is drawn when one of its ends is pointed at
          if (line.far && !on) return null;
          return (
            <path
              key={`${line.from}>${line.to}`}
              d={line.d}
              fill="none"
              stroke={on ? "var(--env-accent)" : "var(--muted)"}
              strokeWidth={on ? 2.5 : 1.5}
              strokeOpacity={focus === null ? 0.5 : on ? 1 : 0.12}
            />
          );
        })}
      </svg>
      {column(labels.lessons, lessons)}
      {column(labels.exercises, exercises)}
      {column(labels.projects, projects)}
    </div>
  );
}
