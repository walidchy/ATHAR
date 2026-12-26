"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { Download, Undo2 } from "lucide-react";
import { useT } from "@/i18n/client";
import { cx } from "@/lib/format";
import { drawCloth, drawdown, lifted, WARP, type Pick } from "@/lib/loom";
import type { BenchProps } from "@/lib/studio";

interface LState {
  picks: Pick[];
  threading?: number[];
  tieup?: number[];
}
interface Model {
  rows: number[][];
  yarns: string[];
}
type Yarns = Record<string, { hex: string; names: string }>;

const MOST = 96;
/** What shows between the threads. A cloth keeps its own colours in the light theme and in the dark one. */
const BED = "#c9bca4";

/** One grid of a weaving draft. With `onCell` it can be worked with the pointer or the arrow keys. */
function Draft({
  x,
  y,
  cols,
  rows,
  on,
  onCell,
  label,
  say,
  hint,
}: {
  x: number;
  y: number;
  cols: number;
  rows: number;
  on: (col: number, row: number) => boolean;
  onCell?: (col: number, row: number) => void;
  label: string;
  say?: (col: number, row: number) => string;
  hint?: string;
}) {
  const [at, setAt] = useState<[number, number]>([0, 0]);
  const [live, setLive] = useState(false);
  const [col, row] = [Math.min(at[0], cols - 1), Math.min(at[1], rows - 1)];
  const key = (e: ReactKeyboardEvent) => {
    const step: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, 1],
      ArrowDown: [0, -1],
    };
    if (e.key in step) {
      setAt([
        Math.max(0, Math.min(cols - 1, col + step[e.key][0])),
        Math.max(0, Math.min(rows - 1, row + step[e.key][1])),
      ]);
    } else if (e.key === " " || e.key === "Enter") onCell?.(col, row);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  const cells: ReactNode[] = [];
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      // row 0 sits at the bottom, nearest the cloth
      cells.push(
        <rect
          key={`${c}:${r}`}
          x={x + c + 0.04}
          y={y + (rows - 1 - r) + 0.04}
          width={0.92}
          height={0.92}
          fill={on(c, r) ? "var(--fg)" : "var(--raise)"}
          stroke="var(--line)"
          strokeWidth={0.03}
          className={onCell ? "cursor-pointer" : undefined}
          onClick={
            onCell
              ? () => {
                  setAt([c, r]);
                  onCell(c, r);
                }
              : undefined
          }
        />,
      );
    }
  }
  return (
    <g
      role={onCell ? "application" : "img"}
      aria-label={onCell && hint ? `${label}. ${hint}` : label}
      tabIndex={onCell ? 0 : undefined}
      onKeyDown={onCell ? key : undefined}
      onFocus={() => setLive(true)}
      onBlur={() => setLive(false)}
      className="outline-none"
    >
      {cells}
      {onCell && live && (
        <>
          <rect
            x={x + col - 0.03}
            y={y + (rows - 1 - row) - 0.03}
            width={1.06}
            height={1.06}
            fill="none"
            stroke="var(--env-accent2)"
            strokeWidth={0.14}
            pointerEvents="none"
          />
          <title>{say?.(col, row)}</title>
        </>
      )}
    </g>
  );
}

export function LoomBench({ shop, challenge, state, set }: BenchProps<LState>) {
  const { t } = useT();
  const def = shop.definition as unknown as { shafts: number; yarns: Yarns };
  const shafts = def.shafts ?? 4;
  const yarns = def.yarns;
  const yarnIds = Object.keys(yarns);
  const editable = Boolean(challenge.editable);
  const threading = (editable && state.threading?.length ? state.threading : challenge.threading) as number[];
  const tieup = (editable && state.tieup?.length ? state.tieup : challenge.tieup) as number[];
  const picks = useMemo(() => (Array.isArray(state.picks) ? state.picks : []), [state.picks]);
  const model = ((challenge.goal ?? {}).cloth ?? null) as Model | null;
  const [yarn, setYarn] = useState(() => picks[picks.length - 1]?.y ?? model?.yarns[0] ?? yarnIds[1] ?? yarnIds[0]);
  const [said, setSaid] = useState("");
  const [width, setWidth] = useState(640);
  const holder = useRef<HTMLDivElement>(null);
  const rows = useMemo(() => drawdown(threading, tieup, picks), [threading, tieup, picks]);
  const hex = (id: string) => yarns[id]?.hex ?? "#888";

  const W = threading.length;
  const T = tieup.length;
  const R = Math.min(MOST, Math.max(picks.length + 2, model?.rows.length ?? 0, 12));
  // every length below is counted in cells
  const left = 1.8;
  const own = W + 1 + T + 0.6 + 2.6;
  // the model sits beside the cloth, row against row, when there is room; above it, thread against thread, when there is not
  const beside = Boolean(model) && width - 24 >= (left + W + 2 + own) * 17;
  const modelRows = model?.rows.length ?? 0;
  const above = model && !beside ? modelRows + 2.6 : 0;
  const clothX = left + (beside ? W + 2 : 0);
  const treadX = clothX + W + 1;
  const yarnX = treadX + T + 0.6;
  const total = yarnX + 2.6;
  const top = 1.6 + above;
  const clothY = top + shafts + 1.9;
  const height = clothY + R + 0.6;
  const cell = Math.max(9, Math.min(26, Math.floor((width - 24) / total)));

  useEffect(() => {
    const el = holder.current;
    if (!el) return;
    const fit = () => setWidth(el.clientWidth);
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  /* ---------------------------------------------------------------- edits */
  const weave = (next: Pick[], group?: string) => set({ ...state, picks: next }, group ? { group } : undefined);
  const press = (treadle: number) => {
    if (treadle >= T) return;
    if (picks.length >= MOST) return setSaid(t("studio.loom.full"));
    weave([...picks, { t: treadle, y: yarn }]);
    setSaid(t("studio.loom.rowOn", { n: picks.length + 1, s: treadle + 1 }));
  };
  const unpick = () => picks.length && weave(picks.slice(0, -1));
  const treadle = (col: number, row: number) => {
    if (row === picks.length) return press(col);
    if (row > picks.length) return;
    weave(picks.map((p, i) => (i === row ? { ...p, t: col } : p)));
    setSaid(t("studio.loom.rowOn", { n: row + 1, s: col + 1 }));
  };
  const dye = (row: number) => row < picks.length && weave(picks.map((p, i) => (i === row ? { ...p, y: yarn } : p)));
  const thread = (col: number, shaft: number) => {
    set({ ...state, threading: threading.map((s, i) => (i === col ? shaft : s)), tieup });
    setSaid(t("studio.loom.threadOn", { n: col + 1, s: shaft + 1 }));
  };
  const tie = (col: number, shaft: number) => {
    const mask = tieup[col] ^ (1 << shaft);
    set({ ...state, threading, tieup: tieup.map((m, i) => (i === col ? mask : m)) });
    setSaid(t((mask >> shaft) & 1 ? "studio.loom.tieOn" : "studio.loom.tieOff", { n: col + 1, s: shaft + 1 }));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.closest("[role=application]"))) return;
      if (/^[1-8]$/.test(e.key) && Number(e.key) <= T) {
        e.preventDefault();
        press(Number(e.key) - 1);
      } else if (e.key === "Backspace") {
        e.preventDefault();
        unpick();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const download = () => {
    const size = 18;
    const canvas = Object.assign(document.createElement("canvas"), {
      width: W * size,
      height: Math.max(1, rows.length) * size,
    });
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    drawCloth(
      ctx,
      rows,
      picks.map((p) => hex(p.y)),
      size,
    );
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = Object.assign(document.createElement("a"), {
        href: url,
        download: `athar-${shop.slug}-${challenge.id}.png`,
      });
      document.body.append(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "image/png");
  };

  /* ----------------------------------------------------------------- draw */
  /** A cloth: lying bars where the weft shows, upright bars where the warp covers it. */
  const cloth = (
    x: number,
    y0: number,
    n: number,
    grid: readonly (readonly number[])[],
    colours: readonly string[],
    bare: boolean,
  ) => {
    const out: ReactNode[] = [
      <rect key="bed" x={x} y={y0} width={W} height={n} fill={BED} stroke="var(--line)" strokeWidth={0.04} />,
    ];
    for (let r = 0; r < n; r++) {
      const y = y0 + (n - 1 - r);
      const row = grid[r];
      for (let c = 0; c < W; c++) {
        if (!row) {
          // the warp still waiting for its weft
          if (bare)
            out.push(
              <rect key={`${r}:${c}`} x={x + c + 0.36} y={y} width={0.28} height={1} fill={WARP} opacity={0.45} />,
            );
        } else if (row[c])
          out.push(<rect key={`${r}:${c}`} x={x + c + 0.14} y={y - 0.02} width={0.72} height={1.04} fill={WARP} />);
        else
          out.push(
            <rect key={`${r}:${c}`} x={x + c - 0.02} y={y + 0.14} width={1.04} height={0.72} fill={colours[r]} />,
          );
      }
    }
    return out;
  };
  const numbers = (x: number, y0: number, n: number, done: number) =>
    Array.from({ length: n }, (_, r) => (
      <text
        key={r}
        x={x - 0.35}
        y={y0 + (n - 1 - r) + 0.72}
        fontSize={0.62}
        textAnchor="end"
        fill="var(--muted)"
        opacity={r < done ? 1 : 0.45}
      >
        {r + 1}
      </text>
    ));
  const head = (x: number, y: number, text: string) => (
    <text x={x} y={y} fontSize={0.8} fontWeight={600} fill="var(--fg)">
      {text}
    </text>
  );
  /** The name of one part of the draft, set over it. */
  const name = (x: number, y: number, text: string) => (
    <text x={x} y={y} fontSize={0.66} fontWeight={600} fill="var(--muted)" aria-hidden="true">
      {text}
    </text>
  );

  return (
    <div className="relative grid lg:absolute lg:inset-0 lg:grid-cols-[14.5rem_minmax(0,1fr)] lg:grid-rows-1">
      {/* --------------------------------------------------------- controls */}
      <div className="order-2 flex gap-5 overflow-x-auto border-t border-line bg-card p-3 lg:order-1 lg:flex-col lg:overflow-y-auto lg:overflow-x-visible lg:border-e lg:border-t-0">
        <div className="shrink-0">
          <p className="eyebrow mb-2">{t("studio.loom.treadles")}</p>
          <div className="flex gap-1.5 lg:grid lg:grid-cols-4">
            {tieup.map((mask, i) => {
              const up = lifted(mask, shafts);
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => press(i)}
                  title={`${i + 1}`}
                  aria-label={`${t("studio.loom.treadle", { n: i + 1 })}, ${up.length ? t("studio.loom.lifts", { list: up.join(", ") }) : t("studio.loom.liftsNone")}`}
                  className="flex w-12 flex-col items-center gap-1.5 border border-line bg-[var(--raise)] px-1 py-2 transition-transform hover:border-fg active:translate-y-0.5 lg:w-auto"
                >
                  <span className="flex flex-col-reverse gap-0.5" aria-hidden="true">
                    {Array.from({ length: shafts }, (_, s) => (
                      <span
                        key={s}
                        className="block h-2 w-5"
                        style={{ background: (mask >> s) & 1 ? "var(--fg)" : "var(--line)" }}
                      />
                    ))}
                  </span>
                  <span className="text-sm font-bold tabular-nums">{i + 1}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="shrink-0">
          <p className="eyebrow mb-2">{t("studio.loom.yarn")}</p>
          <ul className="flex gap-1.5 lg:flex-wrap" role="radiogroup" aria-label={t("studio.loom.yarn")}>
            {yarnIds.map((id) => (
              <li key={id}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={yarn === id}
                  aria-label={yarns[id].names}
                  title={yarns[id].names}
                  onClick={() => setYarn(id)}
                  className={cx(
                    "block h-9 w-9 border-2 transition-transform",
                    yarn === id ? "scale-110 border-fg" : "border-transparent hover:scale-105",
                  )}
                  style={{ background: yarns[id].hex, boxShadow: "inset 0 0 0 1px rgb(0 0 0 / 0.25)" }}
                />
              </li>
            ))}
          </ul>
          <p className="mt-1.5 hidden text-xs text-muted lg:block">{yarns[yarn]?.names}</p>
        </div>
        <div className="flex shrink-0 flex-col gap-2">
          <button
            type="button"
            className="btn btn-ghost btn-sm justify-start whitespace-nowrap"
            onClick={unpick}
            disabled={!picks.length}
          >
            <Undo2 size={15} aria-hidden="true" />
            {t("studio.loom.unpick")}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm justify-start whitespace-nowrap"
            onClick={download}
            disabled={!picks.length}
          >
            <Download size={15} aria-hidden="true" />
            {t("studio.loom.export")}
          </button>
        </div>
        <div className="mt-auto hidden space-y-2 text-xs leading-relaxed text-muted lg:block">
          <p className="font-semibold text-fg">{t("studio.loom.reading")}</p>
          <p>{t("studio.loom.threading")}.</p>
          <p>{t("studio.loom.tieup")}.</p>
          <p>{t("studio.loom.treadling")}.</p>
          <p>{t("studio.loom.legend")}</p>
          <p>{t("studio.loom.keys", { n: T })}</p>
        </div>
      </div>

      {/* ------------------------------------------------------------ draft */}
      <div
        ref={holder}
        className="order-1 min-h-0 overflow-x-auto p-3 lg:order-2 lg:overflow-auto"
        style={{ background: "color-mix(in srgb, var(--env-accent) 7%, var(--bg))" }}
      >
        <p className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <span className="chip bg-card">{t("studio.loom.picks", { n: picks.length })}</span>
          {!picks.length && <span className="text-muted">{t("studio.loom.empty")}</span>}
          <span className="sr-only" aria-live="polite">
            {said}
          </span>
        </p>
        <svg
          width={total * cell}
          height={height * cell}
          viewBox={`0 0 ${total} ${height}`}
          className="mx-auto block max-w-none select-none"
          style={{ fontFamily: "inherit", direction: "ltr" }}
        >
          {model && beside && (
            <g role="img" aria-label={t("studio.loom.model")}>
              {head(left, clothY - 0.45, t("studio.loom.model"))}
              {cloth(left, clothY, R, model.rows, model.yarns.map(hex), false)}
            </g>
          )}
          {model && !beside && (
            <g role="img" aria-label={t("studio.loom.model")}>
              {head(clothX, 1.05, t("studio.loom.model"))}
              {cloth(clothX, 1.5, modelRows, model.rows, model.yarns.map(hex), false)}
              <g aria-hidden="true">{numbers(clothX, 1.5, modelRows, modelRows)}</g>
            </g>
          )}
          {name(clothX, top - 0.4, t("studio.loom.threadingName"))}
          {name(treadX, top - 0.4, t("studio.loom.tieupName"))}
          <g aria-hidden="true">{numbers(clothX, top, shafts, shafts)}</g>
          {head(clothX, clothY - 0.45, t("studio.loom.yours"))}
          {name(treadX, clothY - 0.45, t("studio.loom.treadlingName"))}
          <Draft
            x={clothX}
            y={top}
            cols={W}
            rows={shafts}
            on={(c, r) => threading[c] === r}
            label={t("studio.loom.threading")}
            hint={t("studio.loom.grid")}
            onCell={editable ? thread : undefined}
            say={(c, r) => t("studio.loom.warp", { n: c + 1 }) + ", " + t("studio.loom.shaft", { n: r + 1 })}
          />
          <Draft
            x={treadX}
            y={top}
            cols={T}
            rows={shafts}
            on={(c, r) => Boolean((tieup[c] >> r) & 1)}
            label={t("studio.loom.tieup")}
            hint={t("studio.loom.grid")}
            onCell={editable ? tie : undefined}
            say={(c, r) => t("studio.loom.treadle", { n: c + 1 }) + ", " + t("studio.loom.shaft", { n: r + 1 })}
          />
          <g role="img" aria-label={`${t("studio.loom.yours")}: ${t("studio.loom.picks", { n: picks.length })}`}>
            {cloth(
              clothX,
              clothY,
              R,
              rows,
              picks.map((p) => hex(p.y)),
              true,
            )}
          </g>
          <g aria-hidden="true">{numbers(clothX, clothY, R, picks.length)}</g>
          <Draft
            x={treadX}
            y={clothY}
            cols={T}
            rows={R}
            on={(c, r) => picks[r]?.t === c}
            label={t("studio.loom.treadling")}
            hint={t("studio.loom.grid")}
            onCell={treadle}
            say={(c, r) => t("studio.loom.rowOn", { n: r + 1, s: c + 1 })}
          />
          {/* the yarn of each row: click to dye it with the yarn in hand */}
          <g aria-hidden="true">
            {picks.map((p, r) => (
              <rect
                key={r}
                x={yarnX}
                y={clothY + (R - 1 - r) + 0.08}
                width={0.84}
                height={0.84}
                fill={hex(p.y)}
                stroke="var(--line)"
                strokeWidth={0.04}
                className="cursor-pointer"
                onClick={() => dye(r)}
              >
                <title>{`${t("studio.loom.row", { n: r + 1 })}: ${yarns[p.y]?.names ?? p.y}`}</title>
              </rect>
            ))}
          </g>
          {/* where the next weft will go */}
          {picks.length < R && (
            <rect
              x={clothX - 0.08}
              y={clothY + (R - 1 - picks.length) - 0.04}
              width={W + 0.16}
              height={1.08}
              fill="none"
              stroke="var(--env-accent2)"
              strokeWidth={0.09}
              strokeDasharray="0.3 0.2"
              pointerEvents="none"
            />
          )}
        </svg>
        <div className="mt-3 space-y-1 text-xs text-muted lg:hidden">
          <p>
            {t("studio.loom.threading")}. {t("studio.loom.tieup")}. {t("studio.loom.treadling")}.
          </p>
          <p>{t("studio.loom.legend")}</p>
        </div>
      </div>
    </div>
  );
}
