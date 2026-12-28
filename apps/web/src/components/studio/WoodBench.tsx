"use client";

import { useRef, type PointerEvent as ReactPointerEvent } from "react";
import { useT } from "@/i18n/client";
import { cx, number } from "@/lib/format";
import type { BenchProps } from "@/lib/studio";
import { TIMBER } from "@/lib/timber";
import { tapes } from "@/lib/wood";
import { PieceBench } from "./PieceBench";

type Props = BenchProps<Record<string, unknown>>;
/** A technical drawing reads the same way in every language. */
const LTR = { direction: "ltr" } as const;
const surface = { background: "color-mix(in srgb, var(--env-accent) 7%, var(--bg))" };
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** A value set with a slider, also typed, also dragged in the drawing. */
function Dial({
  id,
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <div className="flex items-center gap-3">
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="min-w-0 flex-1"
          style={{ accentColor: "var(--env-accent)" }}
        />
        <input
          type="number"
          aria-label={label}
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(clamp(Number(e.target.value) || 0, min, max))}
          className="field field-sm w-24 tabular-nums"
          dir="ltr"
        />
      </div>
    </div>
  );
}

/** Reads a pointer in the coordinates of a drawing. */
const inDrawing = (e: ReactPointerEvent<SVGElement>) => {
  const svg = e.currentTarget.ownerSVGElement ?? (e.currentTarget as SVGSVGElement);
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM()!.inverse());
  return [p.x, p.y] as const;
};

/* ----------------------------------------------------------- marking a tenon */

function TenonBench({ challenge, state, set }: Props) {
  const { t, dir } = useT();
  const thick = Number((challenge.goal ?? {}).thickness ?? 24);
  const near = clamp(Number(state.near ?? 0), 0, thick);
  const far = clamp(Number(state.far ?? thick), 0, thick);
  const [top, bottom] = [Math.min(near, far), Math.max(near, far)];
  const put = (key: "near" | "far", v: number) =>
    set({ ...state, [key]: Math.round(clamp(v, 0, thick) * 2) / 2 }, { group: key });
  const held = useRef<"near" | "far" | null>(null);
  const line = (key: "near" | "far", y: number) => (
    <g
      className="cursor-ns-resize"
      onPointerDown={(e) => {
        held.current = key;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (held.current === key) put(key, inDrawing(e)[1]);
      }}
      onPointerUp={() => {
        held.current = null;
      }}
    >
      <line x1={-8} y1={y} x2={66} y2={y} stroke="transparent" strokeWidth={4} />
      <line x1={0} y1={y} x2={60} y2={y} stroke="var(--env-accent2)" strokeWidth={0.5} />
      <path d={`M-8 ${y - 1.2} L0 ${y} L-8 ${y + 1.2} Z`} fill={TIMBER.steel} />
      <circle cx={63.5} cy={y} r={1.9} fill="var(--env-accent2)" stroke="var(--color-ivory)" strokeWidth={0.4} />
    </g>
  );
  return (
    <div className="p-4 sm:p-6 lg:absolute lg:inset-0 lg:overflow-y-auto" style={surface}>
      <div className="mx-auto max-w-3xl">
        <svg
          style={LTR}
          viewBox={`-30 -14 112 ${thick + 26}`}
          className="w-full touch-none select-none"
          role="img"
          aria-label={t("studio.wood.railEnd", { n: thick })}
        >
          <defs>
            <pattern
              id="tenon-hatch"
              width="2.4"
              height="2.4"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <line x1="0" y1="0" x2="0" y2="2.4" stroke="var(--env-accent)" strokeWidth="1" opacity="0.55" />
            </pattern>
            <clipPath id="rail-end">
              <rect x={0} y={0} width={60} height={thick} />
            </clipPath>
          </defs>
          {/* the end of the rail, growth rings showing */}
          <rect x={0} y={0} width={60} height={thick} fill={TIMBER.rail} stroke={TIMBER.edge} strokeWidth={0.4} />
          <g clipPath="url(#rail-end)" fill="none" stroke={TIMBER.grain} strokeWidth={0.3} opacity={0.55}>
            {Array.from({ length: 9 }, (_, i) => (
              <ellipse key={i} cx={30} cy={thick + 30} rx={12 + i * 7} ry={10 + i * 6} />
            ))}
          </g>
          <rect x={0} y={top} width={60} height={bottom - top} fill="url(#tenon-hatch)" />
          {/* the gauge: its stock rides on the face, its two pins scratch the lines */}
          <rect x={-22} y={-7} width={30} height={7} fill={TIMBER.stock} />
          <rect x={-13} y={-7} width={5} height={thick + 12} fill={TIMBER.frame} />
          <line x1={0} y1={0} x2={60} y2={0} stroke="var(--env-accent)" strokeWidth={0.9} />
          <text x={11} y={-2.4} fontSize={3} fill="var(--muted)">
            {t("studio.wood.face")}
          </text>
          {line("near", near)}
          {line("far", far)}
          <text
            x={30}
            y={(top + bottom) / 2 + 1.2}
            fontSize={3.4}
            fontWeight={700}
            textAnchor="middle"
            fill="var(--fg)"
            stroke="var(--bg)"
            strokeWidth={0.9}
            paintOrder="stroke"
            direction={dir}
          >
            {t("studio.wood.tenonBand", { n: number(bottom - top, "en", 1) })}
          </text>
          <text x={68} y={near + 1.1} fontSize={3} fill="var(--fg)">
            {number(near, "en", 1)}
          </text>
          <text x={68} y={far + 1.1} fontSize={3} fill="var(--fg)">
            {number(far, "en", 1)}
          </text>
        </svg>
        <p className="mt-2 text-sm text-muted">{t("studio.wood.railEnd", { n: thick })}</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Dial
            id="tenon-near"
            label={t("studio.wood.near")}
            value={near}
            min={0}
            max={thick}
            step={0.5}
            onChange={(v) => put("near", v)}
          />
          <Dial
            id="tenon-far"
            label={t("studio.wood.far")}
            value={far}
            min={0}
            max={thick}
            step={0.5}
            onChange={(v) => put("far", v)}
          />
        </div>
        <p className="mt-4 text-sm font-semibold" aria-live="polite">
          {t("studio.wood.tenonIs", {
            size: number(bottom - top, "en", 1),
            centre: number((top + bottom) / 2, "en", 2),
          })}
        </p>
      </div>
    </div>
  );
}

/* -------------------------------------------------------- squaring a frame */

function FrameBench({ challenge, state, set }: Props) {
  const { t } = useT();
  const goal = (challenge.goal ?? {}) as { width?: number; height?: number; startLean?: number };
  const [w, h] = [Number(goal.width ?? 300), Number(goal.height ?? 400)];
  const lean = clamp(Number(state.lean ?? goal.startLean ?? 0), -60, 60);
  const rise = Math.sqrt(Math.max(0, h * h - lean * lean));
  const [d1, d2] = tapes(w, h, lean);
  const push = (v: number) => set({ ...state, lean: Math.round(clamp(v, -60, 60) * 2) / 2 }, { group: "lean" });
  const held = useRef(false);
  const corner = { bl: [0, h], br: [w, h], tl: [lean, h - rise], tr: [w + lean, h - rise] } as const;
  const tape = (from: readonly [number, number], to: readonly [number, number]) => (
    <line
      x1={from[0]}
      y1={from[1]}
      x2={to[0]}
      y2={to[1]}
      stroke={TIMBER.tape}
      strokeWidth={4}
      strokeDasharray="14 3"
      opacity={0.9}
    />
  );
  const reading = (from: readonly [number, number], to: readonly [number, number], value: number, label: string) => (
    <g transform={`translate(${from[0] + (to[0] - from[0]) * 0.27} ${from[1] + (to[1] - from[1]) * 0.27})`}>
      <rect x={-56} y={-15} width={112} height={30} fill="var(--card)" stroke="var(--line)" />
      <text y={6} fontSize={17} textAnchor="middle" fill="var(--fg)" fontWeight={700}>
        {label} {number(value, "en", 1)}
      </text>
    </g>
  );
  return (
    <div className="p-4 sm:p-6 lg:absolute lg:inset-0 lg:overflow-y-auto" style={surface}>
      <div className="mx-auto max-w-2xl">
        <svg
          style={LTR}
          viewBox={`-110 -60 ${w + 220} ${h + 110}`}
          className="mx-auto max-h-[52vh] w-full touch-none select-none"
          role="img"
          aria-label={`${t("studio.wood.d1")} ${number(d1, "en", 1)} mm, ${t("studio.wood.d2")} ${number(d2, "en", 1)} mm`}
        >
          {tape(corner.bl, corner.tr)}
          {tape(corner.br, corner.tl)}
          <polygon
            points={[corner.bl, corner.br, corner.tr, corner.tl].map((p) => p.join(",")).join(" ")}
            fill="none"
            stroke={TIMBER.rail}
            strokeWidth={22}
            strokeLinejoin="miter"
          />
          <polygon
            points={[corner.bl, corner.br, corner.tr, corner.tl].map((p) => p.join(",")).join(" ")}
            fill="none"
            stroke={TIMBER.edge}
            strokeWidth={1}
          />
          {reading(corner.bl, corner.tr, d1, "1 ·")}
          {reading(corner.br, corner.tl, d2, "2 ·")}
          <g
            className="cursor-ew-resize"
            onPointerDown={(e) => {
              held.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (held.current) push(inDrawing(e)[0] - w);
            }}
            onPointerUp={() => {
              held.current = false;
            }}
          >
            <circle cx={corner.tr[0]} cy={corner.tr[1]} r={26} fill="transparent" />
            <circle
              cx={corner.tr[0]}
              cy={corner.tr[1]}
              r={12}
              fill="var(--env-accent2)"
              stroke="var(--color-ivory)"
              strokeWidth={3}
            />
          </g>
        </svg>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Dial
            id="frame-lean"
            label={t("studio.wood.lean")}
            value={lean}
            min={-60}
            max={60}
            step={0.5}
            onChange={push}
          />
          <div>
            <label className="label" htmlFor="frame-reading">
              {t("studio.wood.reading")}
            </label>
            <input
              id="frame-reading"
              type="number"
              inputMode="decimal"
              min={0}
              max={5000}
              step={0.5}
              dir="ltr"
              className="field field-sm w-32 tabular-nums"
              value={state.diagonal == null ? "" : String(state.diagonal)}
              onChange={(e) =>
                set(
                  { ...state, diagonal: e.target.value === "" ? null : clamp(Number(e.target.value) || 0, 0, 5000) },
                  { group: "reading" },
                )
              }
            />
          </div>
        </div>
        <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-1 text-sm" aria-live="polite">
          <div className="flex gap-2">
            <dt className="text-muted">{t("studio.wood.d1")}</dt>
            <dd className="font-semibold tabular-nums" dir="ltr">
              {number(d1, "en", 1)} mm
            </dd>
          </div>
          <div className="flex gap-2">
            <dt className="text-muted">{t("studio.wood.d2")}</dt>
            <dd className="font-semibold tabular-nums" dir="ltr">
              {number(d2, "en", 1)} mm
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}

/* ---------------------------------------------------- a panel in its groove */

function PanelBench({ challenge, state, set }: Props) {
  const { t } = useT();
  const goal = (challenge.goal ?? {}) as { width?: number; points?: number; rates?: Record<string, number> };
  const cut = (state.cut ?? null) as "tangential" | "radial" | null;
  const gap = clamp(Number(state.gap ?? 0), 0, 12);
  const rings = (kind: "tangential" | "radial") => (
    <svg viewBox="0 0 120 34" className="w-full" aria-hidden="true">
      <defs>
        <clipPath id={`board-${kind}`}>
          <rect x={1} y={1} width={118} height={32} />
        </clipPath>
      </defs>
      <rect x={1} y={1} width={118} height={32} fill={TIMBER.rail} stroke={TIMBER.edge} />
      <g clipPath={`url(#board-${kind})`} fill="none" stroke={TIMBER.grain} strokeWidth={1.1} opacity={0.7}>
        {kind === "tangential"
          ? Array.from({ length: 8 }, (_, i) => <ellipse key={i} cx={60} cy={62} rx={18 + i * 13} ry={14 + i * 7} />)
          : Array.from({ length: 17 }, (_, i) => <path key={i} d={`M${6 + i * 7} 0 q 2.5 17 0 34`} />)}
      </g>
    </svg>
  );
  return (
    <div className="p-4 sm:p-6 lg:absolute lg:inset-0 lg:overflow-y-auto" style={surface}>
      <div className="mx-auto max-w-3xl">
        <p className="text-sm text-muted">
          {t("studio.wood.panel", { width: goal.width ?? 0, points: goal.points ?? 0 })}
        </p>
        <fieldset className="mt-4">
          <legend className="label">{t("studio.wood.board")}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {(["tangential", "radial"] as const).map((kind) => (
              <label
                key={kind}
                className={cx(
                  "block cursor-pointer border-2 bg-card p-3 transition-colors",
                  cut === kind ? "border-env" : "border-line hover:border-fg",
                )}
              >
                <input
                  type="radio"
                  name="board"
                  className="sr-only"
                  checked={cut === kind}
                  onChange={() => set({ ...state, cut: kind })}
                />
                {rings(kind)}
                <span className="mt-2 block font-semibold">{t(`studio.wood.${kind}`)}</span>
                <span className="block text-sm text-muted">
                  {t("studio.wood.rate", { rate: number(goal.rates?.[kind] ?? 0, "en", 3) })}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="mt-6 grid items-start gap-6 sm:grid-cols-2">
          <Dial
            id="panel-gap"
            label={t("studio.wood.gap")}
            value={gap}
            min={0}
            max={12}
            step={0.1}
            onChange={(v) => set({ ...state, gap: Math.round(v * 10) / 10 }, { group: "gap" })}
          />
          {/* the edge of the panel inside the groove of the frame, two units to the millimetre: the room left is drawn to scale */}
          <figure>
            <svg
              style={LTR}
              viewBox="0 0 200 84"
              className="w-full"
              role="img"
              aria-label={t("studio.wood.room", { n: number(gap, "en", 1) })}
            >
              <path d="M1 4 H92 V26 H64 V58 H92 V80 H1 Z" fill={TIMBER.frame} stroke={TIMBER.edge} />
              <rect x={64 + gap * 2} y={28} width={135 - gap * 2} height={28} fill={TIMBER.rail} stroke={TIMBER.edge} />
              {gap > 0 && <rect x={64} y={28} width={gap * 2} height={28} fill="var(--env-accent2)" opacity={0.55} />}
              <text x={8} y={18} fontSize={8} fill="var(--color-ivory)">
                {t("studio.wood.stile")}
              </text>
              <text x={193} y={45} fontSize={8} textAnchor="end" fill={TIMBER.hollow}>
                {t("studio.wood.panelEdge")}
              </text>
            </svg>
            <figcaption className="mt-1 text-sm font-semibold tabular-nums" aria-live="polite">
              {t("studio.wood.room", { n: number(gap, "en", 1) })}
            </figcaption>
          </figure>
        </div>
      </div>
    </div>
  );
}

export function WoodBench(props: Props) {
  if (props.challenge.id === "mark-tenon") return <TenonBench {...props} />;
  if (props.challenge.id === "square-frame") return <FrameBench {...props} />;
  if (props.challenge.id === "panel-movement") return <PanelBench {...props} />;
  return <PieceBench {...props} />;
}
