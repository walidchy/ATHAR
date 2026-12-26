"use client";

import { Check, TriangleAlert } from "lucide-react";
import { useId, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { cx } from "@/lib/format";
import type { Point } from "@/lib/figures";

/** The inks of a figure. They follow the craft the lesson belongs to, and the theme. */
export const INK = {
  fg: "var(--fg)",
  muted: "var(--muted)",
  line: "var(--line)",
  a: "var(--env-accent)",
  b: "var(--env-accent2)",
  text: "var(--env-text)",
  ok: "var(--ok)",
  warn: "var(--warn)",
  paper: "var(--raise)",
};
export const tint = (ink: string, percent: number) => `color-mix(in srgb, ${ink} ${percent}%, transparent)`;

/**
 * A length as it is written into the drawing. The server and the browser do not agree on the last
 * digit of a sine, so nothing finer than a hundredth of a unit is ever written.
 */
export const px = (value: number) => Math.round(value * 100) / 100;

/**
 * A number with its sign or its unit, kept in one piece and read left to right wherever it is set
 * down. Inside an Arabic sentence a bare "+6.3" or "45°" would otherwise be taken apart.
 */
export const ltr = (text: string | number) => `\u2066${text}\u2069`;

/** "x,y x,y …" for a polygon. Figures are worked out with y going up; the screen has it going down. */
export const path = (points: readonly Point[], flip = true) =>
  points.map(([x, y]) => `${x.toFixed(2)},${(flip ? -y : y).toFixed(2)}`).join(" ");

/** Where a pointer is, in the units of the drawing. */
export function at(svg: SVGSVGElement | null, event: { clientX: number; clientY: number }): Point {
  const matrix = svg?.getScreenCTM();
  if (!svg || !matrix) return [0, 0];
  const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  return [point.x, point.y];
}

/** Follows a finger or a mouse across a drawing, from press to release. */
export function drag(move: (event: ReactPointerEvent<SVGElement>) => void) {
  return {
    onPointerDown: (event: ReactPointerEvent<SVGElement>) => {
      event.currentTarget.setPointerCapture(event.pointerId);
      move(event);
    },
    onPointerMove: (event: ReactPointerEvent<SVGElement>) => {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) move(event);
    },
  };
}

/** The frame of every figure: the drawing, what can be moved, and what it then says. */
export function Shell({ stage, controls, children }: { stage: ReactNode; controls?: ReactNode; children?: ReactNode }) {
  return (
    <div className="grid gap-4 sm:grid-cols-[minmax(0,5fr)_minmax(0,4fr)] sm:items-start">
      {/* a drawing keeps its left and its right in every language: only its words are translated */}
      <div dir="ltr" className="border border-line bg-[var(--env-surface)]">
        {stage}
      </div>
      <div className="min-w-0 space-y-4">
        {controls}
        <div aria-live="polite" className="space-y-3 text-[0.95rem]">
          {children}
        </div>
      </div>
    </div>
  );
}

export function Range({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  shown,
  low,
  high,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  shown: string;
  low?: string;
  high?: string;
}) {
  const id = useId();
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-semibold">
          {label}
        </label>
        <output htmlFor={id} className="text-sm tabular-nums">
          <bdi>{shown}</bdi>
        </output>
      </div>
      <input
        id={id}
        type="range"
        className="mt-1.5 block w-full"
        style={{ accentColor: "var(--env-accent)" }}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        aria-valuetext={shown}
      />
      {(low || high) && (
        <div className="flex justify-between text-xs text-muted">
          <span>{low}</span>
          <span>{high}</span>
        </div>
      )}
    </div>
  );
}

export function Pill({
  pressed,
  onClick,
  disabled,
  children,
}: {
  pressed?: boolean;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={pressed}
      className={cx(
        "border px-3 py-1.5 text-sm font-semibold transition-colors disabled:opacity-40",
        pressed
          ? "border-[var(--env-text)] bg-[var(--env-text)] text-[var(--bg)]"
          : "border-line bg-[var(--raise)] hover:border-fg",
      )}
    >
      {children}
    </button>
  );
}

export function Pills({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label}>
      <p className="mb-1.5 text-sm font-semibold">{label}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

/** A short list of what the figure measures: the name in ordinary ink, the value beside it. */
export function Facts({ children }: { children: ReactNode }) {
  // a long name wraps before it may squeeze the value it introduces
  return <dl className="grid grid-cols-[fit-content(62%)_minmax(0,1fr)] gap-x-4 gap-y-1">{children}</dl>;
}
export function Fact({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  // a value is a number with its unit: it keeps its own reading order inside any sentence
  if (wide) {
    return (
      <div className="col-span-2">
        <dt className="text-muted">{label}</dt>
        <dd className="font-semibold tabular-nums">
          <bdi>{children}</bdi>
        </dd>
      </div>
    );
  }
  return (
    <>
      <dt className="text-muted">{label}</dt>
      <dd className="font-semibold tabular-nums">
        <bdi>{children}</bdi>
      </dd>
    </>
  );
}

/** What the figure concludes. The mark at its edge says whether the rule holds; the words say why. */
export function Verdict({ tone, children }: { tone?: "ok" | "warn"; children: ReactNode }) {
  const ink = tone === "ok" ? INK.ok : tone === "warn" ? INK.warn : INK.line;
  const Mark = tone === "ok" ? Check : tone === "warn" ? TriangleAlert : null;
  return (
    <p className="flex gap-2 border-s-4 ps-3" style={{ borderColor: ink }}>
      {Mark && (
        <Mark size={16} strokeWidth={2.4} aria-hidden="true" className="mt-[0.3em] shrink-0" style={{ color: ink }} />
      )}
      <span className="min-w-0">{children}</span>
    </p>
  );
}
