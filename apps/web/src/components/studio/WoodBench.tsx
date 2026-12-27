"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Box, Combine, Expand, ListChecks, RotateCw, X } from "lucide-react";
import { Button } from "@/components/Button";
import { useTheme } from "@/components/Providers";
import { Sign } from "@/components/Sign";
import { Waiting } from "@/components/Waiting";
import { useT } from "@/i18n/client";
import { cx, number } from "@/lib/format";
import type { BenchProps, Reading } from "@/lib/studio";
import {
  cutList,
  mortiseFaces,
  partsLeft,
  tapes,
  type Move,
  type PartId,
  type Slot,
  type StoolDef,
  type StoolReport,
} from "@/lib/wood";
import { TIMBER } from "./timber";

const WoodScene = dynamic(() => import("./WoodScene").then((m) => m.WoodScene), { ssr: false, loading: Waiting });

type Props = BenchProps<Record<string, unknown>>;
/** The places of a list or of a plan that can take a part, in their order on the page. */
const places = (box: Element) => [...box.querySelectorAll<HTMLElement>('button, [role="button"]')];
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

/* ---------------------------------------------------------------- the stool */

const EMPTY: StoolReport = { placed: [], aside: [], closedJoints: 0, totalJoints: 0, faults: [] };

function StoolBench({ shop, state, set, ask }: Props) {
  const { t, tx, locale } = useT();
  const { theme } = useTheme();
  const stool = (shop.definition as unknown as { stool: StoolDef }).stool;
  const ops = useMemo(() => (Array.isArray(state.ops) ? (state.ops as Move[]) : []), [state.ops]);
  const [read, setRead] = useState<{ n: number; reading: Reading } | null>(null);
  const [part, setPart] = useState<PartId | null>("leg");
  const [turn, setTurn] = useState(0);
  const [bench, setBench] = useState<"A" | "B">("A");
  const [exploded, setExploded] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [inspect, setInspect] = useState<string | null>(null);
  const [flat, setFlat] = useState(false);
  const [webgl, setWebgl] = useState(true);

  useEffect(() => {
    const probe = document.createElement("canvas");
    if (!(probe.getContext("webgl2") ?? probe.getContext("webgl"))) {
      setWebgl(false);
      setFlat(true);
    }
  }, []);

  // every move is replayed by the engine: what is drawn is what it reports, nothing else
  useEffect(() => {
    if (!ops.length) return setRead(null);
    let alive = true;
    void ask({ ...state, ops }, { quiet: true }).then((reading) => {
      if (alive && reading) setRead({ n: ops.length, reading });
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ops]);

  const report = ops.length && read ? (read.reading.verdict.report as unknown as StoolReport) : EMPTY;
  const waiting = ops.length > 0 && read?.n !== ops.length;
  const filled = [...report.placed, ...report.aside];
  const left = partsLeft(stool, filled);
  const free = stool.slots.filter((s) => !filled.includes(s.id));
  const last = ops.length - 1;
  const fault = !waiting ? report.faults.find((f) => f.move === last) : undefined;
  const said = fault ? read?.reading.findings.find((f) => f.move === last) : undefined;
  const tried = ops[last];
  const refused =
    fault && tried?.op === "place"
      ? { n: last, slot: tried.slot, bench: tried.bench, part: tried.part, turn: tried.turn ?? 0 }
      : null;
  const total = stool.joints.length;
  const list = useMemo(() => cutList(stool), [stool]);
  const slotName = (id: string) => tx(`studio.wood.slotName.${id}`, id);

  useEffect(() => {
    if (part && left[part] <= 0) setPart((Object.keys(left) as PartId[]).find((p) => left[p] > 0) ?? null);
  }, [left, part]);

  /** Where the keyboard was when a part was placed: that place is taken now, so the next free one gets the focus. */
  const from = useRef<{ box: Element; at: number } | null>(null);
  useEffect(() => {
    if (waiting || !from.current) return;
    const { box, at } = from.current;
    from.current = null;
    if (document.activeElement !== document.body) return;
    const open = box.isConnected ? places(box) : [];
    (open[Math.min(at, open.length - 1)] ?? full.current)?.focus();
  }, [waiting]);
  const full = useRef<HTMLParagraphElement>(null);
  const place = (slot: string, on: "A" | "B" = bench, pressed?: Element) => {
    if (!part || waiting) return;
    const box = pressed?.closest("[data-places]");
    from.current = box && pressed ? { box, at: places(box).indexOf(pressed as HTMLElement) } : null;
    set({ ...state, ops: [...ops, { op: "place", part, slot, bench: on, ...(part === "leg" ? { turn } : {}) }] });
    setInspect(null);
  };
  const close = () => !waiting && set({ ...state, ops: [...ops, { op: "close" }] });
  const faces = mortiseFaces(turn);
  const seen = inspect ? stool.slots.find((s) => s.id === inspect) : undefined;
  const row = seen ? list.rows.find((r) => r.part === seen.part) : undefined;

  /** The stool seen from above: the same places, for a screen without 3D and for the keyboard. */
  const plan = (id: "A" | "B") => {
    const here = id === "A" ? report.placed : report.aside;
    const shape = (s: Slot) => {
      const [x, , z] = s.at;
      if (s.part === "leg") return { x: x - 18, y: z - 18, w: 36, h: 36 };
      if (s.part === "seat") return { x: -44, y: -44, w: 88, h: 88 };
      const lower = s.part === "stretcher";
      const inward = lower ? -Math.sign(z) * 34 : 0;
      return s.axis === "z"
        ? { x: x - 10, y: z - 112, w: 20, h: 224 }
        : { x: x - 112, y: z - (lower ? 6 : 10) + inward, w: 224, h: lower ? 12 : 20 };
    };
    return (
      <figure
        key={id}
        className={cx("min-w-0 flex-1 border-2 bg-card p-2", bench === id ? "border-env2" : "border-line")}
      >
        <figcaption className="mb-1 flex items-center justify-between text-xs font-semibold">
          <span>{t(id === "A" ? "studio.wood.benchA" : "studio.wood.benchB")}</span>
          <span className="font-normal text-muted">{t("studio.wood.plan")}</span>
        </figcaption>
        <svg style={LTR} viewBox="-190 -190 380 396" className="w-full" data-places>
          <rect x={-165} y={-165} width={330} height={330} fill="none" stroke="var(--line)" strokeDasharray="6 5" />
          {stool.slots.map((s) => {
            const b = shape(s);
            const on = here.includes(s.id);
            const elsewhere = !on && filled.includes(s.id);
            const bad = refused?.slot === s.id && refused.bench === id;
            const can = !on && !elsewhere && Boolean(part) && !waiting;
            return (
              <g
                key={s.id}
                role={can ? "button" : "img"}
                tabIndex={can ? 0 : undefined}
                aria-label={`${slotName(s.id)}${on ? `, ${t("studio.wood.filled")}` : ""}`}
                className={can ? "cursor-pointer outline-none [&:focus-visible>rect]:stroke-[4]" : undefined}
                onClick={can ? (e) => place(s.id, id, e.currentTarget) : undefined}
                onKeyDown={
                  can
                    ? (e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          place(s.id, id, e.currentTarget);
                        }
                      }
                    : undefined
                }
              >
                <rect
                  x={b.x}
                  y={b.y}
                  width={b.w}
                  height={b.h}
                  fill={on ? TIMBER.rail : bad ? "var(--warn)" : "transparent"}
                  fillOpacity={bad ? 0.35 : 1}
                  stroke={bad ? "var(--warn)" : on ? TIMBER.edge : can ? "var(--env-accent2)" : "var(--line)"}
                  strokeWidth={on ? 1.5 : 2}
                  strokeDasharray={s.part === "stretcher" && !on ? "5 4" : undefined}
                  opacity={elsewhere ? 0.25 : 1}
                />
              </g>
            );
          })}
          <text x={0} y={200} fontSize={15} textAnchor="middle" fill="var(--muted)">
            {t("studio.wood.front")}
          </text>
        </svg>
      </figure>
    );
  };

  return (
    <div className="relative grid lg:absolute lg:inset-0 lg:grid-cols-[16.5rem_minmax(0,1fr)] lg:grid-rows-1 lg:overflow-hidden">
      {/* --------------------------------------------------------- controls */}
      <div className="order-2 flex min-h-0 flex-col border-t border-line bg-card lg:order-1 lg:border-e lg:border-t-0">
        <div className="space-y-4 p-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          <fieldset>
            <legend className="eyebrow mb-2">{t("studio.wood.parts")}</legend>
            <div className="grid grid-cols-2 gap-1.5 lg:grid-cols-1">
              {(Object.keys(stool.parts) as PartId[]).map((id) => {
                const r = list.rows.find((x) => x.part === id)!;
                return (
                  <label
                    key={id}
                    className={cx(
                      "flex cursor-pointer items-baseline justify-between gap-2 border-2 px-2.5 py-1.5 text-sm transition-colors",
                      part === id ? "border-env2 bg-raise" : "border-line hover:border-fg",
                      left[id] <= 0 && "cursor-not-allowed opacity-45",
                    )}
                  >
                    <input
                      type="radio"
                      name="part"
                      className="sr-only"
                      checked={part === id}
                      disabled={left[id] <= 0}
                      onChange={() => setPart(id)}
                    />
                    <span>
                      <span className="font-semibold">{stool.parts[id].names}</span>{" "}
                      <span className="block text-xs text-muted" dir="ltr">
                        {r.length} × {r.width} × {r.thick}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs tabular-nums text-muted">
                      {left[id] > 0 ? t("studio.zellige.left", { n: left[id] }) : t("studio.zellige.noMore")}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {part === "leg" && (
            <div>
              <div className="flex items-center gap-3">
                <svg viewBox="-20 -20 40 40" width={44} height={44} aria-hidden="true" className="shrink-0">
                  <rect x={-12} y={-12} width={24} height={24} fill={TIMBER.rail} stroke={TIMBER.edge} />
                  {faces.map(([dx, dz], i) => (
                    <line
                      key={i}
                      x1={dx * 12 - dz * 7}
                      y1={dz * 12 - dx * 7}
                      x2={dx * 12 + dz * 7}
                      y2={dz * 12 + dx * 7}
                      stroke={TIMBER.hollow}
                      strokeWidth={5}
                    />
                  ))}
                </svg>
                <button type="button" className="tool" onClick={() => setTurn((turn + 1) % 4)}>
                  <RotateCw size={15} aria-hidden="true" />
                  {t("studio.wood.turn")}
                </button>
              </div>
              <p className="mt-1.5 text-xs text-muted">{t("studio.wood.mortises")}</p>
            </div>
          )}

          <fieldset>
            <legend className="eyebrow mb-2">{t("studio.wood.placeOn")}</legend>
            <div className="grid grid-cols-2 gap-1.5">
              {(["A", "B"] as const).map((id) => (
                <label
                  key={id}
                  className={cx(
                    "cursor-pointer border-2 px-2 py-1.5 text-center text-sm font-semibold transition-colors",
                    bench === id ? "border-env2 bg-raise" : "border-line hover:border-fg",
                  )}
                >
                  <input
                    type="radio"
                    name="bench"
                    className="sr-only"
                    checked={bench === id}
                    onChange={() => setBench(id)}
                  />
                  {t(id === "A" ? "studio.wood.benchA" : "studio.wood.benchB")}
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <p className="eyebrow mb-2">{t("studio.wood.places")}</p>
            {free.length === 0 ? (
              <p ref={full} tabIndex={-1} className="text-sm text-muted outline-none">
                {t("studio.wood.allPlaced")}
              </p>
            ) : (
              <ul className="flex flex-wrap gap-1.5" data-places>
                {free.map((s) => (
                  <li key={s.id}>
                    <Button
                      className="chip"
                      busy={waiting}
                      off={!part}
                      onClick={(e) => place(s.id, bench, e.currentTarget)}
                      aria-label={t("studio.wood.placeAt", { slot: slotName(s.id) })}
                    >
                      {slotName(s.id)}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            {!part && free.length > 0 && <p className="mt-1.5 text-xs text-muted">{t("studio.wood.pick")}</p>}
          </div>
        </div>

        <div className="border-t border-line p-3">
          <Button
            className="btn btn-sm w-full justify-center"
            onClick={close}
            busy={waiting}
            off={!report.aside.length}
          >
            <Combine size={15} aria-hidden="true" />
            {t("studio.wood.close")}
          </Button>
          <p className="mt-1.5 text-xs text-muted">{t("studio.wood.closeBody")}</p>
        </div>
      </div>

      {/* ------------------------------------------------------------ scene */}
      <div className="relative order-1 h-[24rem] lg:order-2 lg:h-auto" style={surface}>
        {flat ? (
          <div className="absolute inset-0 flex items-center gap-3 overflow-auto p-3 pt-14">
            {plan("A")}
            {plan("B")}
          </div>
        ) : (
          <div className="absolute inset-0" aria-hidden="true">
            <WoodScene
              stool={stool}
              onA={report.placed}
              onB={report.aside}
              bench={bench}
              part={part}
              turn={turn}
              exploded={exploded}
              refused={refused}
              inspect={inspect}
              night={theme === "dark"}
              labels={{ A: t("studio.wood.benchA"), B: t("studio.wood.benchB") }}
              onPlace={(slot) => place(slot)}
              onInspect={setInspect}
            />
          </div>
        )}

        <div className="pointer-events-none absolute inset-x-3 top-3 flex flex-wrap items-start justify-between gap-1.5">
          <div className="flex flex-wrap gap-1.5 text-xs" aria-live="polite">
            <span className="chip bg-card">{t("studio.wood.joints", { closed: report.closedJoints, total })}</span>
            {report.faults.length > 0 && (
              <span className="chip border-warn bg-card font-semibold text-warn">
                {t("studio.wood.refusedCount", { n: report.faults.length })}
              </span>
            )}
            {waiting && <span className="chip bg-card text-muted">{t("studio.wood.replaying")}</span>}
          </div>

          <div className="pointer-events-auto ms-auto flex flex-wrap justify-end gap-1.5">
            {!flat && (
              <button type="button" className="tool" aria-pressed={exploded} onClick={() => setExploded(!exploded)}>
                <Expand size={15} aria-hidden="true" />
                <span className="hidden sm:inline">{t("studio.wood.explode")}</span>
                <span className="sr-only sm:hidden">{t("studio.wood.explode")}</span>
              </button>
            )}
            <button type="button" className="tool" aria-pressed={listOpen} onClick={() => setListOpen(!listOpen)}>
              <ListChecks size={15} aria-hidden="true" />
              <span className="hidden sm:inline">{t("studio.wood.list")}</span>
              <span className="sr-only sm:hidden">{t("studio.wood.list")}</span>
            </button>
            {webgl && (
              <button type="button" className="tool" onClick={() => setFlat(!flat)}>
                <Box size={15} aria-hidden="true" />
                {flat ? t("studio.wood.three") : t("studio.wood.flat")}
              </button>
            )}
          </div>
        </div>

        {/* what the engine refused, in the coach's words */}
        {fault && (
          <div
            role="alert"
            className="notice notice-warn absolute inset-x-3 bottom-3 mx-auto max-w-xl text-sm shadow-raise"
          >
            <Sign tone="warn" className="notice-sign" />
            <div className="min-w-0">
              <p className="font-semibold text-warn">{t("studio.wood.refused")}</p>
              <p className="mt-0.5">{said?.text ?? fault.code}</p>
              {said?.fix && (
                <p className="mt-1 text-muted">
                  <span className="font-semibold text-fg">{t("studio.how")}:</span> {said.fix}
                </p>
              )}
            </div>
          </div>
        )}
        {!fault && seen && row && (
          <div className="absolute bottom-3 start-3 max-w-xs border border-line bg-card p-3 text-sm shadow-raise">
            <p className="font-semibold">{slotName(seen.id)}</p>
            <p className="text-muted" dir="ltr">
              {t("studio.wood.size", { l: row.length, w: row.width, t: row.thick })}
            </p>
            {row.tenon > 0 && (
              <p className="flex flex-wrap gap-x-3 text-muted">
                <span>{t("studio.wood.tenon", { n: row.tenon })}</span>
                <span>{t("studio.wood.shoulders", { n: row.length - 2 * row.tenon })}</span>
              </p>
            )}
          </div>
        )}
        {!fault && !seen && !flat && (
          <p className="pointer-events-none absolute bottom-3 start-3 hidden max-w-sm text-xs text-muted sm:block">
            {t("studio.wood.orbit")} {filled.length > 0 ? t("studio.wood.inspectHint") : ""}
          </p>
        )}

        {listOpen && (
          <div className="absolute inset-y-0 end-0 z-10 flex w-full max-w-md flex-col border-s border-line bg-card shadow-float">
            <div className="flex items-start justify-between gap-3 border-b border-line p-4">
              <h2 className="text-lg">{t("studio.wood.list")}</h2>
              <button
                type="button"
                className="tool"
                onClick={() => setListOpen(false)}
                aria-label={t("studio.wood.closeList")}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">{t("studio.wood.part")}</th>
                    <th scope="col" className="num">
                      {t("studio.wood.count")}
                    </th>
                    <th scope="col" className="num">
                      {t("studio.wood.length")}
                    </th>
                    <th scope="col" className="num">
                      {t("studio.wood.width")}
                    </th>
                    <th scope="col" className="num">
                      {t("studio.wood.thick")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {list.rows.map((r) => (
                    <tr key={r.part}>
                      <th scope="row">
                        {r.name}
                        {r.tenon > 0 && (
                          <span className="block text-xs text-muted">{t("studio.wood.tenon", { n: r.tenon })}</span>
                        )}
                      </th>
                      <td className="num">{r.count}</td>
                      <td className="num">{r.length}</td>
                      <td className="num">{r.width}</td>
                      <td className="num">{r.thick}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row">{t("studio.zellige.total")}</th>
                    <td className="num">{list.pieces}</td>
                    <td colSpan={3} className="num text-xs text-muted">
                      mm
                    </td>
                  </tr>
                </tfoot>
              </table>
              <dl className="mt-4 text-sm">
                <dt className="text-xs text-muted">{t("studio.wood.volume")}</dt>
                <dd className="text-lg tabular-nums" dir="ltr">
                  {number(list.volume / 1e6, locale, 2)} dm³
                </dd>
              </dl>
              <p className="mt-2 text-xs text-muted">{t("studio.wood.volumeBody")}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function WoodBench(props: Props) {
  if (props.challenge.id === "mark-tenon") return <TenonBench {...props} />;
  if (props.challenge.id === "square-frame") return <FrameBench {...props} />;
  if (props.challenge.id === "panel-movement") return <PanelBench {...props} />;
  return <StoolBench {...props} />;
}
