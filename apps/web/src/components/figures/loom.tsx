"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useT } from "@/i18n/client";
import {
  floats,
  isPlain,
  plain,
  pointThreading,
  pointTreadling,
  stepped,
  stumbled,
  treadled,
  type Cloth,
} from "@/lib/figures";
import { Fact, Facts, INK, Pill, Pills, Range, Shell, Verdict, tint } from "./parts";

const CELL = 20,
  BAND = 13,
  PAD = (CELL - BAND) / 2;

/**
 * A cloth drawn thread by thread: the warp runs up, the weft runs across, and at every crossing
 * the thread that passes over is the one that shows. The first pick is the bottom row.
 */
function Woven({
  cloth,
  label,
  left = 0,
  children,
}: {
  cloth: Cloth;
  label: string;
  left?: number;
  children?: ReactNode;
}) {
  const rows = cloth.length,
    columns = cloth[0].length;
  const y = (r: number) => (rows - 1 - r) * CELL;
  return (
    <svg
      viewBox={`${-left - 2} -2 ${columns * CELL + left + 4} ${rows * CELL + 4}`}
      role="img"
      aria-label={label}
      className="block w-full"
    >
      <rect x="0" y="0" width={columns * CELL} height={rows * CELL} fill={tint(INK.fg, 7)} />
      {Array.from({ length: columns }, (_, c) => (
        <rect key={`w${c}`} x={c * CELL + PAD} y="0" width={BAND} height={rows * CELL} fill={INK.b} />
      ))}
      {cloth.map((row, r) => (
        <g key={r}>
          {/* the pick lies over the warp, except where the warp was lifted above it */}
          <rect x="0" y={y(r) + PAD} width={columns * CELL} height={BAND} fill={INK.text} />
          {row.map(
            (over, c) =>
              over && (
                <rect
                  key={c}
                  x={c * CELL + PAD}
                  y={y(r) - 0.5}
                  width={BAND}
                  height={CELL + 1}
                  fill={INK.b}
                  stroke={tint(INK.fg, 45)}
                  strokeWidth="0.6"
                />
              ),
          )}
        </g>
      ))}
      {children}
    </svg>
  );
}

// ----------------------------------------------------------------- crossing

const C_COLS = 6,
  C_ROWS = 6;
const startCloth = (): Cloth => plain(C_COLS, C_ROWS).map((row, r) => (r < 2 ? row : row.map(() => false)));

/** Tap a crossing: the warp goes over or under. Plain weave is when every crossing is held. */
export function Crossing() {
  const { t } = useT();
  const [cloth, setCloth] = useState<Cloth>(startCloth);
  const [focus, setFocus] = useState<[number, number]>([2, 0]);
  const cells = useRef(new Map<string, SVGRectElement>());
  const toggle = (r: number, c: number) =>
    setCloth(cloth.map((row, i) => (i === r ? row.map((cell, j) => (j === c ? !cell : cell)) : row)));
  const go = (r: number, c: number) => {
    const next: [number, number] = [Math.min(C_ROWS - 1, Math.max(0, r)), Math.min(C_COLS - 1, Math.max(0, c))];
    setFocus(next);
    cells.current.get(next.join(":"))?.focus();
  };
  const keys = (event: KeyboardEvent<SVGRectElement>, r: number, c: number) => {
    const step: Record<string, [number, number]> = {
      ArrowUp: [1, 0],
      ArrowDown: [-1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    };
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      toggle(r, c);
    } else if (step[event.key]) {
      event.preventDefault();
      go(r + step[event.key][0], c + step[event.key][1]);
    }
  };
  const run = floats(cloth);
  const held = isPlain(cloth);
  return (
    <Shell
      stage={
        <Woven cloth={cloth} label={t("figure.crossing.aria", { a: C_COLS, b: C_ROWS })}>
          {cloth.map((row, r) =>
            row.map((over, c) => (
              <rect
                key={`${r}:${c}`}
                ref={(node) => {
                  if (node) cells.current.set(`${r}:${c}`, node);
                  else cells.current.delete(`${r}:${c}`);
                }}
                x={c * CELL}
                y={(C_ROWS - 1 - r) * CELL}
                width={CELL}
                height={CELL}
                fill="transparent"
                className="cursor-pointer outline-offset-[-2px]"
                role="button"
                tabIndex={focus[0] === r && focus[1] === c ? 0 : -1}
                aria-pressed={over}
                aria-label={t("figure.crossing.cell", {
                  r: r + 1,
                  c: c + 1,
                  way: t(over ? "figure.crossing.over" : "figure.crossing.under"),
                })}
                onClick={() => {
                  setFocus([r, c]);
                  toggle(r, c);
                }}
                onKeyDown={(event) => keys(event, r, c)}
              />
            )),
          )}
        </Woven>
      }
      controls={
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-env btn-sm"
            onClick={() => setCloth(plain(C_COLS, C_ROWS))}
            disabled={held}
          >
            {t("figure.crossing.fill")}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setCloth(plain(C_COLS, C_ROWS).map((row) => row.map(() => false)))}
          >
            {t("figure.crossing.clear")}
          </button>
        </div>
      }
    >
      <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-3 w-3" style={{ background: INK.b }} />
          {t("figure.crossing.warp")}
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-3 w-3" style={{ background: INK.text }} />
          {t("figure.crossing.weft")}
        </span>
      </p>
      <Verdict tone={held ? "ok" : run.weft >= C_COLS || run.warp >= C_ROWS ? "warn" : undefined}>
        {held ? t("figure.crossing.plain") : t("figure.crossing.floats", { a: run.weft, b: run.warp })}
        {!held && (run.weft >= C_COLS || run.warp >= C_ROWS) && <> {t("figure.crossing.loose")}</>}
      </Verdict>
    </Shell>
  );
}

// ------------------------------------------------------------------ walking

/** Lift the pair one thread further at every pick and the cloth draws a diagonal. */
export function Walking() {
  const { t } = useT();
  const [step, setStep] = useState(0);
  const cloth = stepped(12, 10, step);
  return (
    <Shell
      stage={<Woven cloth={cloth} label={t("figure.walking.aria", { n: step })} />}
      controls={
        <Range label={t("figure.walking.step")} value={step} min={0} max={3} onChange={setStep} shown={String(step)} />
      }
    >
      <Verdict tone={step === 1 || step === 3 ? "ok" : step === 0 ? "warn" : undefined}>
        {t(`figure.walking.s${step as 0 | 1 | 2 | 3}`)}
      </Verdict>
      <p className="text-muted">{t("figure.walking.float", { n: floats(cloth).warp })}</p>
    </Shell>
  );
}

// ------------------------------------------------------------------ stumble

const S_ROWS = 10,
  S_COLS = 12;

/** One pick was woven twice. The eye finds it by following the line up from the bottom. */
export function Stumble() {
  const { t } = useT();
  const [wrong, setWrong] = useState(5);
  const [picked, setPicked] = useState<number | null>(null);
  const cloth = treadled(S_COLS, stumbled(S_ROWS, wrong));
  const found = picked === wrong;
  const another = () => {
    // any pick but the first can be the repeated one; never the same cloth twice running
    let next = wrong;
    while (next === wrong) next = 2 + Math.floor(Math.random() * (S_ROWS - 2));
    setWrong(next);
    setPicked(null);
  };
  return (
    <Shell
      stage={
        <Woven cloth={cloth} label={t("figure.stumble.aria", { n: S_ROWS })} left={18}>
          {cloth.map((_, r) => (
            <g key={r} onClick={() => setPicked(r)} className="cursor-pointer">
              <rect x="-18" y={(S_ROWS - 1 - r) * CELL} width={S_COLS * CELL + 18} height={CELL} fill="transparent" />
              <text
                x="-8"
                y={(S_ROWS - 1 - r) * CELL + CELL / 2 + 0.5}
                fontSize="9"
                textAnchor="middle"
                dominantBaseline="middle"
                fill={INK.fg}
                fontWeight={picked === r ? 700 : 400}
              >
                {r + 1}
              </text>
              {picked === r && (
                <rect
                  x="0.75"
                  y={(S_ROWS - 1 - r) * CELL + 0.75}
                  width={S_COLS * CELL - 1.5}
                  height={CELL - 1.5}
                  fill="none"
                  stroke={found ? INK.ok : INK.warn}
                  strokeWidth="2.5"
                />
              )}
            </g>
          ))}
        </Woven>
      }
      controls={
        <>
          <Pills label={t("figure.stumble.ask")}>
            {cloth.map((_, r) => (
              <Pill key={r} pressed={picked === r} onClick={() => setPicked(r)}>
                <span aria-label={t("figure.stumble.row", { n: r + 1 })}>{r + 1}</span>
              </Pill>
            ))}
          </Pills>
          <button type="button" className="btn btn-ghost btn-sm" onClick={another}>
            {t("figure.stumble.another")}
          </button>
        </>
      }
    >
      {picked !== null && (
        <Verdict tone={found ? "ok" : "warn"}>
          {found
            ? t("figure.stumble.right", { n: picked + 1 })
            : picked === wrong - 1
              ? t("figure.stumble.twin", { a: picked + 1, b: picked + 2 })
              : t("figure.stumble.wrong", { n: picked + 1 })}
        </Verdict>
      )}
      {found && (
        <p className="text-muted">
          {S_ROWS - 1 - wrong > 0 ? t("figure.stumble.above", { n: S_ROWS - 1 - wrong }) : t("figure.stumble.top")}
        </p>
      )}
    </Shell>
  );
}

// -------------------------------------------------------------------- point

const P_COLS = 13,
  P_ROWS = 13;

/** Thread there and back, treadle there and back: one turn gives a point, two close a lozenge. */
export function PointTwill() {
  const { t } = useT();
  const [first, setFirst] = useState(4);
  const [second, setSecond] = useState(false);
  const [twice, setTwice] = useState(false);
  const treadles = pointTreadling(P_ROWS, first, second, twice);
  const cloth = treadled(P_COLS, treadles, pointThreading(P_COLS));
  const turns = [first, ...(second ? [first * 2 + (twice ? 1 : 0)] : [])].filter((row) => row < P_ROWS);
  return (
    <Shell
      stage={
        <Woven cloth={cloth} label={t("figure.point.aria", { n: first + 1 })} left={14}>
          {turns.map((row) => (
            <polygon
              key={row}
              points={`-12,${(P_ROWS - 1 - row) * CELL + 4} -3,${(P_ROWS - 1 - row) * CELL + CELL / 2} -12,${(P_ROWS - 1 - row) * CELL + CELL - 4}`}
              fill={INK.fg}
            />
          ))}
        </Woven>
      }
      controls={
        <>
          <Range
            label={t("figure.point.turn")}
            value={first}
            min={2}
            max={6}
            onChange={setFirst}
            shown={String(first + 1)}
          />
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={second}
              onChange={(event) => setSecond(event.target.checked)}
              style={{ accentColor: "var(--env-accent)" }}
            />
            {t("figure.point.second")}
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={twice}
              onChange={(event) => setTwice(event.target.checked)}
              style={{ accentColor: "var(--env-accent)" }}
            />
            {t("figure.point.twice")}
          </label>
        </>
      }
    >
      <Verdict tone={twice ? "warn" : second ? "ok" : undefined}>
        {t(twice ? "figure.point.flat" : second ? "figure.point.two" : "figure.point.one")}
      </Verdict>
      <Facts>
        <Fact wide label={t("figure.point.treadles")}>
          {treadles.map((treadle) => treadle + 1).join(" ")}
        </Fact>
      </Facts>
    </Shell>
  );
}
