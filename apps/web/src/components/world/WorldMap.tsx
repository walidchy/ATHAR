"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, Check, Hammer, Package } from "lucide-react";
import { useT } from "@/i18n/client";
import { cx } from "@/lib/format";
import type { World } from "@/lib/types";

interface Node {
  id: string;
  title: string;
  href: string;
  done: boolean;
}
interface Edge {
  from: string;
  to: string;
}

/** What leads to what in this world: built only from the links the lessons, exercises and projects declare. */
function graph(world: World) {
  const lessons = new Map<string, Node>();
  const lesson = (title: string, href: string, done = false) => {
    const known = lessons.get(href);
    if (known) known.done ||= done;
    else lessons.set(href, { id: href, title, href, done });
  };
  const exercises: Node[] = [];
  const edges: Edge[] = [];
  for (const path of world.paths)
    for (const item of path.items) if (item.type === "lesson") lesson(item.title, item.href, item.done);
  for (const shop of world.workshops) {
    for (const ch of shop.challenges) {
      const id = `${shop.slug}:${ch.id}`;
      exercises.push({ id, title: ch.title, href: `/workshops/${shop.slug}?challenge=${ch.id}`, done: ch.passed });
      if (ch.lesson) {
        lesson(ch.lesson.title, ch.lesson.href);
        edges.push({ from: ch.lesson.href, to: id });
      }
    }
  }
  const projects: Node[] = world.projects.map((p) => {
    for (const need of p.prerequisites) {
      if (need.type === "lesson") {
        lesson(need.title, need.href, need.done);
        edges.push({ from: need.href, to: p.slug });
      } else edges.push({ from: `${need.workshop}:${need.challenge}`, to: p.slug });
    }
    return { id: p.slug, title: p.title, href: p.href, done: p.passed };
  });
  return { lessons: [...lessons.values()], exercises, projects, edges };
}

export function WorldMap({
  world,
  title,
  body,
  labels,
}: {
  world: World;
  title: string;
  body: string;
  labels: { lessons: string; exercises: string; projects: string };
}) {
  const { dir } = useT();
  const { lessons, exercises, projects, edges } = useMemo(() => graph(world), [world]);
  const box = useRef<HTMLDivElement>(null);
  const [lines, setLines] = useState<{ d: string; from: string; to: string }[]>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [focus, setFocus] = useState<string | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const draw = () => {
      const frame = el.getBoundingClientRect();
      const at = new Map<string, DOMRect>();
      el.querySelectorAll<HTMLElement>("[data-node]").forEach((n) =>
        at.set(n.dataset.node!, n.getBoundingClientRect()),
      );
      const rtl = dir === "rtl";
      setSize({ w: frame.width, h: frame.height });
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

  if (edges.length === 0) return null;
  const linked = (id: string) =>
    focus === null ||
    focus === id ||
    edges.some((e) => (e.from === focus && e.to === id) || (e.to === focus && e.from === id));

  const column = (heading: string, nodes: Node[], Icon: typeof BookOpen) => (
    <div>
      <h3 className="eyebrow mb-3 flex items-center gap-1.5">
        <Icon size={13} aria-hidden="true" />
        {heading}
      </h3>
      <ul className="space-y-2">
        {nodes.map((node) => (
          <li key={node.id}>
            <Link
              href={node.href}
              data-node={node.id}
              onMouseEnter={() => setFocus(node.id)}
              onMouseLeave={() => setFocus(null)}
              onFocus={() => setFocus(node.id)}
              onBlur={() => setFocus(null)}
              className={cx(
                "relative z-[1] flex items-center gap-2 border bg-card px-3 py-2 text-sm font-medium leading-snug transition-[opacity,border-color]",
                focus === node.id ? "border-[var(--env-accent)]" : "border-line",
                !linked(node.id) && "opacity-35",
              )}
            >
              {node.done && <Check size={14} aria-hidden="true" className="shrink-0 text-[var(--env-accent)]" />}
              {node.title}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <section className="hidden scroll-mt-24 border-t border-line pt-8 md:block" aria-labelledby="world-map-title">
      <h2 id="world-map-title" className="text-2xl">
        {title}
      </h2>
      <p className="mt-2 max-w-[62ch] text-muted">{body}</p>
      <div ref={box} className="relative mt-6 grid grid-cols-3 items-center gap-x-16">
        <svg className="pointer-events-none absolute inset-0" width={size.w} height={size.h} aria-hidden="true">
          {lines.map((line) => {
            const on = focus !== null && (line.from === focus || line.to === focus);
            return (
              <path
                key={`${line.from}>${line.to}`}
                d={line.d}
                fill="none"
                stroke={on ? "var(--env-accent)" : "var(--muted)"}
                strokeWidth={on ? 2 : 1.25}
                strokeOpacity={focus === null ? 0.45 : on ? 1 : 0.12}
              />
            );
          })}
        </svg>
        {column(labels.lessons, lessons, BookOpen)}
        {column(labels.exercises, exercises, Hammer)}
        {column(labels.projects, projects, Package)}
      </div>
    </section>
  );
}
