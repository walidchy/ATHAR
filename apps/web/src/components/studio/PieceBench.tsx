"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { Box, Combine, Expand, ListChecks, RotateCw } from "lucide-react";
import { Button } from "@/components/Button";
import { useTheme } from "@/components/Providers";
import { Sign } from "@/components/Sign";
import { Sheet } from "@/components/studio/Sheet";
import { Waiting } from "@/components/Waiting";
import { WoodDrawing } from "@/components/WoodDrawing";
import { useT } from "@/i18n/client";
import { cx, listOf, number } from "@/lib/format";
import { drawing, mouths, STANDING, type Stock } from "@/lib/joinery";
import type { BenchProps, Reading } from "@/lib/studio";
import { TIMBER } from "@/lib/timber";
import { hasWebgl } from "@/lib/webgl";
import { cutList, held, partsLeft, stocks, type Bench, type Move, type Report, type Work } from "@/lib/wood";
import { FlatBench } from "./FlatBench";

const WoodScene = dynamic(() => import("./WoodScene").then((m) => m.WoodScene), { ssr: false, loading: Waiting });

const BENCHES = ["A", "B"] as const;
const EMPTY: Report = { placed: [], aside: [], closedJoints: 0, totalJoints: 0, faults: [], way: null };
const surface = { background: "color-mix(in srgb, var(--env-accent) 7%, var(--bg))" };

/** A part on its own, as it lies in the list. */
function PartDrawing({ stock }: { stock: Stock }) {
  const { box, strokes } = useMemo(() => drawing([stock], STANDING), [stock]);
  const [x, y, width, height] = box;
  const half = Math.max(width, height) / 2;
  return (
    <svg
      viewBox={[x + width / 2 - half, y + height / 2 - half, 2 * half, 2 * half].map(Math.round).join(" ")}
      className="h-10 w-10 shrink-0"
      aria-hidden="true"
    >
      <WoodDrawing strokes={strokes} />
    </svg>
  );
}

/** A part seen from above, with a dark mark on each side where a joint opens. */
function FromAbove({ stock }: { stock: Stock }) {
  return (
    <svg viewBox="-14 -14 28 28" width={40} height={40} aria-hidden="true" className="shrink-0">
      <rect x={-12} y={-12} width={24} height={24} fill={TIMBER[stock.tone]} stroke={TIMBER.edge} />
      {mouths(stock).map(([dx, dz]) => (
        <line
          key={`${dx} ${dz}`}
          x1={dx * 8 - dz * 4.5}
          y1={dz * 8 - dx * 4.5}
          x2={dx * 8 + dz * 4.5}
          y2={dz * 8 + dx * 4.5}
          stroke={TIMBER.hollow}
          strokeWidth={3.5}
        />
      ))}
    </svg>
  );
}

/**
 * A piece of joinery put together dry, on two benches. Every move is replayed by the engine: what is drawn is what it
 * reports, nothing else.
 */
export function PieceBench({ challenge, state, set, ask }: BenchProps<Record<string, unknown>>) {
  const { t, locale } = useT();
  const { theme } = useTheme();
  const work = challenge.work as Work;
  const ops = useMemo(() => (Array.isArray(state.ops) ? (state.ops as Move[]) : []), [state.ops]);
  const [read, setRead] = useState<{ ops: Move[]; reading: Reading } | null>(null);
  const [picked, setPicked] = useState(Object.keys(work.parts)[0]);
  const [turn, setTurn] = useState(0);
  const [bench, setBench] = useState<Bench>("A");
  const [exploded, setExploded] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [inspect, setInspect] = useState<string | null>(null);
  const [webgl] = useState(hasWebgl);
  const [flat, setFlat] = useState(!webgl);

  useEffect(() => {
    if (!ops.length) return;
    let alive = true;
    void ask({ ...state, ops }, { quiet: true }).then((reading) => {
      if (alive && reading) setRead({ ops, reading });
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ops]);

  const report = ops.length && read ? (read.reading.verdict.report as unknown as Report) : EMPTY;
  const waiting = ops.length > 0 && read?.ops !== ops;
  const on: Record<Bench, string[]> = { A: report.placed, B: report.aside };
  const filled = [...report.placed, ...report.aside];
  const left = partsLeft(work, filled);
  // a part that is used up gives way to the next one there is
  const part = left[picked] > 0 ? picked : (Object.keys(left).find((kind) => left[kind] > 0) ?? null);
  const turns = part !== null && Boolean(work.parts[part].turns);
  const free = work.slots.filter((slot) => !filled.includes(slot.id));
  const last = ops.length - 1;
  const fault = !waiting ? report.faults.find((one) => one.move === last) : undefined;
  const said = fault ? read?.reading.findings.find((one) => one.move === last) : undefined;
  const tried = ops[last];
  const refused =
    fault && tried?.op === "place"
      ? { n: last, slot: tried.slot, bench: tried.bench, part: tried.part, turn: tried.turn ?? 0 }
      : null;
  const blamed = fault?.by ?? [];

  const list = useMemo(() => cutList(work), [work]);
  /** One part of each kind, for its picture in the list. */
  const samples = useMemo(() => {
    const wood = stocks(work);
    return new Map([...work.slots].reverse().map(({ id, part }) => [part, wood.get(id)!]));
  }, [work]);
  const inHand = useMemo(
    () =>
      part && turns
        ? held(
            work,
            part,
            work.slots.find((slot) => slot.part === part)!,
            turn,
          )
        : null,
    [work, part, turns, turn],
  );

  /** Where the keyboard was when a part was placed: that place is taken now, so the next free one gets the focus. */
  const from = useRef<{ box: Element; at: number } | null>(null);
  const full = useRef<HTMLParagraphElement>(null);
  const places = (box: Element) => [...box.querySelectorAll<HTMLElement>("button")];
  useEffect(() => {
    if (waiting || !from.current) return;
    const { box, at } = from.current;
    from.current = null;
    if (document.activeElement !== document.body) return;
    const open = box.isConnected ? places(box) : [];
    (open[Math.min(at, open.length - 1)] ?? full.current)?.focus();
  }, [waiting]);
  const place = (slot: string, on: Bench = bench, chip?: HTMLElement) => {
    if (!part || waiting) return;
    const box = chip?.closest("[data-places]");
    from.current = box && chip ? { box, at: places(box).indexOf(chip) } : null;
    set({ ...state, ops: [...ops, { op: "place", part, slot, bench: on, ...(turns ? { turn } : {}) }] });
    setInspect(null);
  };
  const close = () => !waiting && set({ ...state, ops: [...ops, { op: "close" }] });

  const seen = inspect ? work.slots.find((slot) => slot.id === inspect) : undefined;
  const row = seen ? list.rows.find((one) => one.part === seen.part) : undefined;
  const namesOn = (id: Bench) => work.slots.filter((slot) => on[id].includes(slot.id)).map((slot) => slot.names);
  const benchName: Record<Bench, string> = { A: t("studio.wood.benchA"), B: t("studio.wood.benchB") };

  return (
    <div className="relative grid lg:absolute lg:inset-0 lg:grid-cols-[16.5rem_minmax(0,1fr)] lg:grid-rows-1 lg:overflow-hidden">
      {/* --------------------------------------------------------- controls */}
      <div className="order-2 flex min-h-0 flex-col border-t border-line bg-card lg:order-1 lg:border-e lg:border-t-0">
        <div className="space-y-4 p-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          <fieldset>
            <legend className="eyebrow mb-2">{t("studio.wood.parts")}</legend>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-1">
              {list.rows.map(({ part: kind, name, length, width, thick }) => (
                <div key={kind}>
                  <label
                    className={cx(
                      "flex cursor-pointer items-center gap-2.5 border-2 px-2 py-1 text-sm transition-colors",
                      part === kind ? "border-env2 bg-raise" : "border-line hover:border-fg",
                      left[kind] <= 0 && "cursor-not-allowed opacity-45",
                    )}
                  >
                    <input
                      type="radio"
                      name="part"
                      className="sr-only"
                      checked={part === kind}
                      disabled={left[kind] <= 0}
                      onChange={() => setPicked(kind)}
                    />
                    <PartDrawing stock={samples.get(kind)!} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold leading-snug">{name}</span>{" "}
                      <span className="flex flex-wrap justify-between gap-x-2 text-xs tabular-nums text-muted">
                        <span dir="ltr">
                          {length} × {width} × {thick}
                        </span>{" "}
                        <span>
                          {left[kind] > 0 ? t("studio.zellige.left", { n: left[kind] }) : t("studio.zellige.noMore")}
                        </span>
                      </span>
                    </span>
                  </label>
                  {/* the part in hand can be put in the wrong way round: it is turned where it was picked */}
                  {part === kind && inHand && (
                    <div className="mb-2 mt-1.5 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1 px-1">
                      <FromAbove stock={inHand} />
                      <button type="button" className="tool justify-self-start" onClick={() => setTurn((turn + 1) % 4)}>
                        <RotateCw size={15} aria-hidden="true" />
                        {t("studio.wood.turn")}
                      </button>
                      <p className="col-span-2 text-xs text-muted">{t("studio.wood.mortises")}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="eyebrow mb-2">{t("studio.wood.placeOn")}</legend>
            <div className="grid grid-cols-2 gap-1.5">
              {BENCHES.map((id) => (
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
                  {benchName[id]}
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
                {free.map((slot) => (
                  <li key={slot.id}>
                    <Button
                      className="chip"
                      busy={waiting}
                      off={!part}
                      onClick={(e) => place(slot.id, bench, e.currentTarget)}
                      aria-label={t("studio.wood.placeAt", { slot: slot.names })}
                    >
                      {slot.names}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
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
        {/* both views are pictures: this is what they show, for who does not see them */}
        <div className="sr-only">
          {BENCHES.map((id) => (
            <p key={id}>
              {t("studio.wood.onBench", {
                bench: benchName[id],
                parts: on[id].length ? listOf(namesOn(id), locale) : t("studio.wood.nothingYet"),
              })}
            </p>
          ))}
        </div>
        {flat ? (
          <div className="absolute inset-0 flex items-stretch gap-3 overflow-auto p-3 pt-14">
            {BENCHES.map((id) => (
              <FlatBench
                key={id}
                work={work}
                name={benchName[id]}
                chosen={bench === id}
                here={on[id]}
                filled={filled}
                part={waiting ? null : part}
                refused={refused?.bench === id ? refused.slot : null}
                blamed={blamed}
                inspect={inspect}
                onPlace={(slot) => place(slot, id)}
                onInspect={setInspect}
              />
            ))}
          </div>
        ) : (
          <div className="absolute inset-0" aria-hidden="true">
            <WoodScene
              work={work}
              onA={report.placed}
              onB={report.aside}
              way={report.way}
              bench={bench}
              part={part}
              turn={turn}
              exploded={exploded}
              refused={refused}
              blamed={blamed}
              inspect={inspect}
              night={theme === "dark"}
              labels={benchName}
              onPlace={(slot) => place(slot)}
              onInspect={setInspect}
            />
          </div>
        )}

        <div className="pointer-events-none absolute inset-x-3 top-3 flex flex-wrap items-start justify-between gap-1.5">
          <div className="flex flex-wrap gap-1.5 text-xs" aria-live="polite">
            <span className="chip bg-card">
              {t("studio.wood.joints", { closed: report.closedJoints, total: work.joints.length })}
            </span>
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
            <button type="button" className="tool" aria-expanded={listOpen} onClick={() => setListOpen(!listOpen)}>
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
              {said && <p className="mt-0.5">{said.text}</p>}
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
            <p className="font-semibold">{seen.names}</p>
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
          <Sheet title={t("studio.wood.list")} onClose={() => setListOpen(false)}>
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
          </Sheet>
        )}
      </div>
    </div>
  );
}
