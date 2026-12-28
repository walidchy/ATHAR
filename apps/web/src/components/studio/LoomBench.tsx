"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { Download, FlipVertical2, Repeat, Undo2 } from "lucide-react";
import { Button } from "@/components/Button";
import { BenchKeys } from "@/components/studio/BenchKeys";
import { Swatches } from "@/components/studio/Swatches";
import { useT } from "@/i18n/client";
import type { Key } from "@/i18n/messages";
import { listOf } from "@/lib/format";
import { keyOf, KEYS } from "@/lib/keys";
import { again, BED, clothLines, drawCloth, drawdown, lifted, THREAD, WARP, warpLines, type Pick } from "@/lib/loom";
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
/** What the loom weaves by itself, where it may. */
const REPEATS = new Set<Key>(["studio.loom.again", "studio.loom.back"]);

/**
 * One grid of a weaving draft. With `onCell` it can be worked with the pointer or the arrow keys;
 * `tell` then receives what the cell under the arrows holds, for whoever listens instead of looking.
 */
function Draft({
  x,
  y,
  cols,
  rows,
  fill,
  onCell,
  label,
  say,
  tell,
}: {
  x: number;
  y: number;
  cols: number;
  rows: number;
  fill: (col: number, row: number) => string;
  onCell?: (col: number, row: number) => void;
  label: string;
  say?: (col: number, row: number) => string;
  tell?: (text: string) => void;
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
      const to: [number, number] = [
        Math.max(0, Math.min(cols - 1, col + step[e.key][0])),
        Math.max(0, Math.min(rows - 1, row + step[e.key][1])),
      ];
      setAt(to);
      if (say) tell?.(say(...to));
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
          fill={fill(c, r)}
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
      aria-label={label}
      tabIndex={onCell ? 0 : undefined}
      onKeyDown={onCell ? key : undefined}
      onFocus={() => setLive(true)}
      onBlur={() => setLive(false)}
      className="outline-none"
    >
      {cells}
      {onCell && live && (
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
      )}
    </g>
  );
}

export function LoomBench({ shop, challenge, state, set }: BenchProps<LState>) {
  const { t, locale } = useT();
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
  const hex = (id: string) => yarns[id]?.hex ?? WARP;
  const warp = (challenge.warp ?? null) as string[] | null;
  const warpHex = (thread: number) => (warp ? hex(warp[thread]) : WARP);

  // a cloth of the pattern book is drawn on the loom itself, pale where it is still to weave
  const drawnOn = "picture" in challenge ? model : null;
  const aside = drawnOn ? null : model;
  const W = threading.length;
  const T = tieup.length;
  const R = Math.min(
    MOST,
    drawnOn ? Math.max(picks.length, drawnOn.rows.length) : Math.max(picks.length + 2, aside?.rows.length ?? 0, 12),
  );
  // every length below is counted in cells
  const left = 1.8;
  const own = W + 1 + T + 0.6 + 2.6;
  // the model sits beside the cloth, row against row, when there is room; above it, thread against thread, when there is not
  const beside = Boolean(aside) && width - 24 >= (left + W + 2 + own) * 17;
  const modelRows = aside?.rows.length ?? 0;
  const above = aside && !beside ? modelRows + 2.6 : 0;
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

  /** Whether a row is not the one its picture shows. Only the picture under the cloth is compared: an exercise says nothing. */
  const strays = (row: number, pick: Pick, crossings: readonly number[]) => {
    if (!drawnOn) return false;
    const asked = drawnOn.rows[row];
    return !asked || pick.y !== drawnOn.yarns[row] || crossings.some((cell, c) => cell !== asked[c]);
  };

  /* ---------------------------------------------------------------- edits */
  const weave = (next: Pick[]) => set({ ...state, picks: next });
  /** Says what a row has become, and whether it leaves the picture. */
  const tell = (text: string, row: number, pick: Pick) =>
    setSaid(
      strays(row, pick, drawdown(threading, tieup, [pick])[0])
        ? `${text}. ${t("studio.loom.strays", { n: row + 1 })}`
        : text,
    );
  const press = (treadle: number) => {
    if (treadle >= T) return;
    if (picks.length >= MOST) return setSaid(t("studio.loom.full"));
    const pick = { t: treadle, y: yarn };
    weave([...picks, pick]);
    tell(t("studio.loom.rowOn", { n: picks.length + 1, s: treadle + 1 }), picks.length, pick);
  };
  const unpick = () => picks.length && weave(picks.slice(0, -1));
  const treadle = (col: number, row: number) => {
    if (row === picks.length) return press(col);
    if (row > picks.length) return;
    const pick = { ...picks[row], t: col };
    weave(picks.map((p, i) => (i === row ? pick : p)));
    tell(t("studio.loom.rowOn", { n: row + 1, s: col + 1 }), row, pick);
  };
  const yarnOf = (row: number, id: string) => `${t("studio.loom.row", { n: row + 1 })}: ${yarns[id]?.names ?? id}`;
  const dye = (row: number) => {
    const pick = { ...picks[row], y: yarn };
    weave(picks.map((p, i) => (i === row ? pick : p)));
    tell(yarnOf(row, yarn), row, pick);
  };
  /**
   * Finding what repeats is reading a cloth, and weaving it again is only patience: the loom does that for a picture
   * and for a cloth of one's own. On an exercise each row is asked for.
   */
  const repeats = Boolean(drawnOn) || challenge.level === "creative";
  const upTo = Math.min(MOST, drawnOn ? drawnOn.rows.length : picks.length * 2);
  const canRepeat = repeats && picks.length > 1 && picks.length < upTo;
  const repeat = (back: boolean) => {
    if (!canRepeat) return;
    const next = again(picks, upTo, back);
    weave(next);
    setSaid(t("studio.loom.picks", { n: next.length }));
  };
  const thread = (col: number, shaft: number) => {
    set({ ...state, threading: threading.map((s, i) => (i === col ? shaft : s)), tieup });
    setSaid(t("studio.loom.threadOn", { n: col + 1, s: shaft + 1 }));
  };
  const tie = (col: number, shaft: number) => {
    const mask = tieup[col] ^ (1 << shaft);
    set({ ...state, threading, tieup: tieup.map((m, i) => (i === col ? mask : m)) });
    setSaid(t((mask >> shaft) & 1 ? "studio.loom.tieOn" : "studio.loom.tieOff", { n: col + 1, s: shaft + 1 }));
  };

  /** Heard only while the loom holds the focus: a bare digit must not weave when it was meant for something else. */
  const onKey = (e: ReactKeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const key = keyOf(e);
    if (/^[1-8]$/.test(key) && Number(key) <= T) press(Number(key) - 1);
    else if (key === "Backspace") unpick();
    else if (repeats && key === "r") repeat(false);
    else if (repeats && key === "b") repeat(true);
    else return;
    e.preventDefault();
  };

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
      warpHex,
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
  const ink = (on: boolean) => (on ? "var(--fg)" : "var(--raise)");
  /** The name of a grid that can be worked, with the keys that work it. */
  const worked = (name: Key, keys: Key) => `${t(name)}. ${t(keys)}`;
  const lines = (paths: { d: string; stroke: string }[]) =>
    paths.map(({ d, stroke }) => <path key={stroke} d={d} stroke={stroke} />);
  /**
   * A cloth `n` rows long: lying threads where the weft shows, standing ones where the warp covers it. Above the rows
   * that are woven, the warp waits for its weft; `pale` is the picture that shows through it.
   */
  const cloth = (
    x: number,
    y0: number,
    n: number,
    grid: readonly (readonly number[])[],
    colours: readonly string[],
    pale?: Model | null,
  ) => {
    const bare = n - grid.length;
    const waiting = pale?.rows.slice(grid.length) ?? [];
    return (
      <g transform={`translate(${x} ${y0})`} fill="none">
        <rect width={W} height={n} fill={BED} stroke="var(--line)" strokeWidth={0.04} />
        {bare > 0 && (
          <g strokeWidth={0.28} opacity={warp ? 0.9 : 0.45}>
            {lines(warpLines(W, bare, warpHex))}
          </g>
        )}
        {waiting.length > 0 && (
          <g transform={`translate(0 ${bare - waiting.length})`} strokeWidth={THREAD} opacity={0.4}>
            {lines(clothLines(waiting, pale!.yarns.slice(grid.length).map(hex), warpHex))}
          </g>
        )}
        <g transform={`translate(0 ${bare})`} strokeWidth={THREAD}>
          {lines(clothLines(grid, colours, warpHex))}
        </g>
      </g>
    );
  };
  const numbers = (x: number, y0: number, n: number, done: number, stray?: (row: number) => boolean) =>
    Array.from({ length: n }, (_, r) => {
      const off = r < done && stray?.(r);
      return (
        <text
          key={r}
          x={x - 0.35}
          y={y0 + (n - 1 - r) + 0.72}
          fontSize={off ? 0.72 : 0.62}
          fontWeight={off ? 700 : undefined}
          textAnchor="end"
          fill={off ? "var(--warn)" : "var(--muted)"}
          opacity={r < done ? 1 : 0.45}
        >
          {off ? `× ${r + 1}` : r + 1}
        </text>
      );
    });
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
    <div
      tabIndex={-1}
      onKeyDown={onKey}
      className="relative grid outline-none lg:absolute lg:inset-0 lg:grid-cols-[14.5rem_minmax(0,1fr)] lg:grid-rows-1"
    >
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
                  className="flex w-12 flex-col items-center gap-1.5 border border-line bg-raise px-1 py-2 transition-transform hover:border-fg active:translate-y-0.5 lg:w-auto"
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
          <Swatches
            name="yarn"
            label={t("studio.loom.yarn")}
            colours={yarnIds.map((id) => ({ id, name: yarns[id].names, hex: yarns[id].hex }))}
            value={yarn}
            onPick={setYarn}
          />
        </div>
        <div className="flex shrink-0 flex-col gap-2">
          <Button
            className="btn btn-ghost btn-sm justify-start! whitespace-nowrap"
            onClick={unpick}
            off={!picks.length}
          >
            <Undo2 size={15} aria-hidden="true" />
            {t("studio.loom.unpick")}
          </Button>
          {repeats && (
            <>
              <Button
                className="btn btn-ghost btn-sm justify-start! whitespace-nowrap"
                onClick={() => repeat(false)}
                off={!canRepeat}
              >
                <Repeat size={15} aria-hidden="true" />
                {t("studio.loom.again")}
              </Button>
              <Button
                className="btn btn-ghost btn-sm justify-start! whitespace-nowrap"
                onClick={() => repeat(true)}
                off={!canRepeat}
              >
                <FlipVertical2 size={15} aria-hidden="true" />
                {t("studio.loom.back")}
              </Button>
            </>
          )}
          <button
            type="button"
            className="btn btn-ghost btn-sm justify-start! whitespace-nowrap"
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
          <BenchKeys rows={repeats ? KEYS.loom : KEYS.loom.filter(([, does]) => !REPEATS.has(does))} />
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
          {drawnOn && picks.length > 0 && picks.length < drawnOn.rows.length && (
            <span className="text-muted">{t("studio.loom.pale")}</span>
          )}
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
          {aside && beside && (
            <g role="img" aria-label={t("studio.loom.model")}>
              {head(left, clothY - 0.45, t("studio.loom.model"))}
              {cloth(left, clothY + R - modelRows, modelRows, aside.rows, aside.yarns.map(hex))}
            </g>
          )}
          {aside && !beside && (
            <g role="img" aria-label={t("studio.loom.model")}>
              {head(clothX, 1.05, t("studio.loom.model"))}
              {cloth(clothX, 1.5, modelRows, aside.rows, aside.yarns.map(hex))}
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
            fill={(c, r) => ink(threading[c] === r)}
            label={editable ? worked("studio.loom.threading", "studio.loom.grid") : t("studio.loom.threading")}
            onCell={editable ? thread : undefined}
            say={(c, r) =>
              threading[c] === r
                ? t("studio.loom.threadOn", { n: c + 1, s: r + 1 })
                : listOf([t("studio.loom.warp", { n: c + 1 }), t("studio.loom.shaft", { n: r + 1 })], locale)
            }
            tell={setSaid}
          />
          <Draft
            x={treadX}
            y={top}
            cols={T}
            rows={shafts}
            fill={(c, r) => ink(Boolean((tieup[c] >> r) & 1))}
            label={editable ? worked("studio.loom.tieup", "studio.loom.grid") : t("studio.loom.tieup")}
            onCell={editable ? tie : undefined}
            say={(c, r) => t((tieup[c] >> r) & 1 ? "studio.loom.tieOn" : "studio.loom.tieOff", { n: c + 1, s: r + 1 })}
            tell={setSaid}
          />
          <g role="img" aria-label={`${t("studio.loom.yours")}: ${t("studio.loom.picks", { n: picks.length })}`}>
            {cloth(
              clothX,
              clothY,
              R,
              rows,
              picks.map((p) => hex(p.y)),
              drawnOn,
            )}
          </g>
          <g aria-hidden="true">{numbers(clothX, clothY, R, picks.length, (r) => strays(r, picks[r], rows[r]))}</g>
          <Draft
            x={treadX}
            y={clothY}
            cols={T}
            rows={R}
            fill={(c, r) => ink(picks[r]?.t === c)}
            label={worked("studio.loom.treadling", "studio.loom.grid")}
            onCell={treadle}
            say={(c, r) =>
              picks[r]?.t === c
                ? t("studio.loom.rowOn", { n: r + 1, s: c + 1 })
                : listOf([t("studio.loom.row", { n: r + 1 }), t("studio.loom.treadle", { n: c + 1 })], locale)
            }
            tell={setSaid}
          />
          {picks.length > 0 && (
            <Draft
              x={yarnX}
              y={clothY + R - picks.length}
              cols={1}
              rows={picks.length}
              fill={(_, r) => hex(picks[r].y)}
              label={worked("studio.loom.dyes", "studio.loom.dye")}
              onCell={(_, r) => dye(r)}
              say={(_, r) => yarnOf(r, picks[r].y)}
              tell={setSaid}
            />
          )}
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
