"use client";

import { useId, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { useT } from "@/i18n/client";
import { number } from "@/lib/format";
import { FRAME_ORDERS, OAK, leaning, movement, stuckAt, tenon, type FramePart } from "@/lib/figures";
import { Fact, Facts, INK, Pill, Pills, Range, Shell, Verdict, at, drag, ltr, px, tint } from "./parts";

// ----------------------------------------------------------------- moisture

const WIDTH = 300,
  REFERENCE = 10,
  ZOOM = 12;

/** Two boards from one log: the one whose rings lie flat moves about twice as much. */
export function Moisture() {
  const { t, locale } = useT();
  const [moisture, setMoisture] = useState(REFERENCE);
  const clip = useId();
  const boards = (["flat", "quarter"] as const).map((cut, i) => {
    const change = movement(WIDTH, OAK[cut], moisture - REFERENCE);
    // drawn larger than life, or nothing would be seen
    return { cut, change, drawn: px(190 * (1 + (ZOOM * change) / WIDTH)), y: 34 + i * 84 };
  });
  const signed = (value: number) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${number(Math.abs(value), locale, 1)}`;
  return (
    <Shell
      stage={
        <svg
          viewBox="0 0 320 200"
          role="img"
          aria-label={t("figure.moisture.aria", { n: number(moisture, locale, 1) })}
          className="block w-full"
        >
          <defs>
            {boards.map(({ cut, drawn, y }) => (
              <clipPath key={cut} id={`${clip}${cut}`}>
                <rect x={160 - drawn / 2} y={y} width={drawn} height="38" />
              </clipPath>
            ))}
          </defs>
          {boards.map(({ cut, drawn, y }) => (
            <g key={cut}>
              <rect x={160 - drawn / 2} y={y} width={drawn} height="38" fill={tint(INK.b, 30)} />
              <g clipPath={`url(#${clip}${cut})`} stroke={INK.text} strokeWidth="1" fill="none" opacity="0.75">
                {cut === "flat"
                  ? // growth rings seen at the end of the board: wide arcs when they lie flat…
                    Array.from({ length: 9 }, (_, k) => (
                      <ellipse key={k} cx="160" cy={y + 150} rx={px((60 + k * 22) * (drawn / 190))} ry={112 + k * 9} />
                    ))
                  : // …close upright lines when they stand
                    Array.from({ length: 21 }, (_, k) => (
                      <line
                        key={k}
                        x1={px(160 + (k - 10) * 9.4 * (drawn / 190))}
                        y1={y}
                        x2={px(160 + (k - 10) * 9.4 * (drawn / 190) + 2)}
                        y2={y + 38}
                      />
                    ))}
              </g>
              <rect x={160 - drawn / 2} y={y} width={drawn} height="38" fill="none" stroke={INK.fg} strokeWidth="1.5" />
              {/* the same board at 10 % */}
              <rect x="65" y={y - 3} width="190" height="44" fill="none" stroke={INK.muted} strokeDasharray="3 3" />
              <text x="160" y={y - 9} fontSize="10" textAnchor="middle" fill={INK.fg}>
                {t(`figure.moisture.${cut}`)}
              </text>
            </g>
          ))}
        </svg>
      }
      controls={
        <Range
          label={t("figure.moisture.season")}
          value={moisture}
          min={6}
          max={16}
          step={0.5}
          onChange={setMoisture}
          shown={`${number(moisture, locale, 1)} %`}
          low={t("figure.moisture.dry")}
          high={t("figure.moisture.humid")}
        />
      }
    >
      <p className="text-sm font-semibold">{t("figure.moisture.width")}</p>
      <Facts>
        {boards.map(({ cut, change }) => (
          <Fact key={cut} label={t(`figure.moisture.${cut}Short`)}>
            {t("figure.mm", { n: number(WIDTH + change, locale, 1) })} ({ltr(signed(change))})
          </Fact>
        ))}
      </Facts>
      <p>{t("figure.moisture.length")}</p>
      <p className="text-xs text-muted">
        {t("figure.moisture.same")} {t("figure.moisture.drawn")}
      </p>
    </Shell>
  );
}

// -------------------------------------------------------------------- tenon

const THICK = 24,
  MM = 5;

/** A marking gauge on a rail of 24 mm: where its two pins sit decides tongue and walls. */
export function Tenon() {
  const { t, locale } = useT();
  const [pins, setPins] = useState<[number, number]>([5, 15]);
  const svg = useRef<SVGSVGElement>(null);
  const cut = tenon(THICK, pins[0], pins[1]);
  const [first, second] = [Math.min(...pins), Math.max(...pins)];
  const mm = (value: number) => number(value, locale, 1);
  const move = (event: ReactPointerEvent<SVGElement>) => {
    const [x] = at(svg.current, event);
    // both drawings share the gauge: read the position on whichever was touched
    const value = Math.min(THICK, Math.max(0, Math.round((((x - 20) % 160) / MM) * 2) / 2));
    setPins(Math.abs(value - pins[0]) <= Math.abs(value - pins[1]) ? [value, pins[1]] : [pins[0], value]);
  };
  const piece = (x: number, mortise: boolean) => (
    <g>
      <rect x={x} y="40" width={THICK * MM} height="96" fill={tint(INK.b, 28)} stroke={INK.fg} strokeWidth="1.5" />
      <rect
        x={x + first * MM}
        y={mortise ? 58 : 40}
        width={Math.max(0, cut.tongue * MM)}
        height={mortise ? 60 : 96}
        fill={mortise ? tint(INK.fg, 72) : tint(INK.a, 55)}
        stroke={INK.text}
        strokeWidth="1"
      />
      {/* the reference face both marks are taken from */}
      <line x1={x} y1="36" x2={x} y2="140" stroke={INK.fg} strokeWidth="3.5" />
      {[first, second].map((pin, i) => (
        <g key={i}>
          <line
            x1={x + pin * MM}
            y1="26"
            x2={x + pin * MM}
            y2="146"
            stroke={INK.text}
            strokeWidth="1"
            strokeDasharray="3 3"
          />
          <polygon points={`${x + pin * MM - 5},18 ${x + pin * MM + 5},18 ${x + pin * MM},28`} fill={INK.text} />
        </g>
      ))}
    </g>
  );
  return (
    <Shell
      stage={
        <svg
          ref={svg}
          viewBox="0 0 320 180"
          role="img"
          aria-label={t("figure.tenon.aria", { n: mm(cut.tongue) })}
          className="block w-full"
          style={{ touchAction: "none", cursor: "ew-resize" }}
          {...drag(move)}
        >
          {piece(20, false)}
          {piece(180, true)}
          <text x="80" y="160" fontSize="10" textAnchor="middle" fill={INK.fg}>
            {t("figure.tenon.tongue")}
          </text>
          <text x="240" y="160" fontSize="10" textAnchor="middle" fill={INK.fg}>
            {t("figure.tenon.walls")}
          </text>
          <text x="20" y="12" fontSize="9" fill={INK.muted}>
            {t("figure.tenon.face")}
          </text>
        </svg>
      }
      controls={
        <>
          <Range
            label={t("figure.tenon.near")}
            value={pins[0]}
            min={0}
            max={THICK}
            step={0.5}
            onChange={(value) => setPins([value, pins[1]])}
            shown={t("figure.mm", { n: mm(pins[0]) })}
          />
          <Range
            label={t("figure.tenon.far")}
            value={pins[1]}
            min={0}
            max={THICK}
            step={0.5}
            onChange={(value) => setPins([pins[0], value])}
            shown={t("figure.mm", { n: mm(pins[1]) })}
          />
        </>
      }
    >
      <Facts>
        <Fact label={t("figure.tenon.tongue")}>{t("figure.mm", { n: mm(cut.tongue) })}</Fact>
        <Fact label={t("figure.tenon.walls")}>
          {t("figure.tenon.two", { a: mm(cut.walls[0]), b: mm(cut.walls[1]) })}
        </Fact>
      </Facts>
      <Verdict tone={cut.state === "thirds" ? "ok" : cut.state === "near" ? undefined : "warn"}>
        {t(cut.state === "near" ? "figure.tenon.near8" : `figure.tenon.${cut.state}`)}
      </Verdict>
    </Shell>
  );
}

// ---------------------------------------------------------------- diagonals

const SCALE = 0.56,
  LEFT = 48,
  FLOOR = 188;

/** Four sides of the right length can still lean: the two diagonals tell. */
export function Diagonals() {
  const { t, locale } = useT();
  const [push, setPush] = useState(34);
  const svg = useRef<SVGSVGElement>(null);
  const frame = leaning(400, 300, push);
  const [a, b, c, d] = frame.corners.map(([x, y]) => [px(LEFT + x * SCALE), px(FLOOR - y * SCALE)] as const);
  const mm = (value: number) => number(value, locale, 1);
  const move = (event: ReactPointerEvent<SVGElement>) => {
    const [x] = at(svg.current, event);
    const next = Math.min(60, Math.max(-60, Math.round((x - LEFT) / SCALE)));
    setPush(Math.abs(next) <= 2 ? 0 : next);
  };
  const along = (p: readonly [number, number], q: readonly [number, number], share: number) =>
    [px(p[0] + (q[0] - p[0]) * share), px(p[1] + (q[1] - p[1]) * share)] as const;
  const label1 = along(a, c, 0.3),
    label2 = along(b, d, 0.3);
  return (
    <Shell
      stage={
        <svg
          ref={svg}
          viewBox="0 0 320 210"
          role="img"
          aria-label={t("figure.diagonals.aria", { n: push })}
          className="block w-full"
        >
          <polygon
            points={[a, b, c, d].map((p) => p.join(",")).join(" ")}
            fill={tint(INK.b, 10)}
            stroke={INK.b}
            strokeWidth="9"
            strokeLinejoin="round"
          />
          <polygon
            points={[a, b, c, d].map((p) => p.join(",")).join(" ")}
            fill="none"
            stroke={INK.fg}
            strokeWidth="1"
            strokeLinejoin="round"
          />
          <line x1={a[0]} y1={a[1]} x2={c[0]} y2={c[1]} stroke={INK.text} strokeWidth="1.8" />
          <line x1={b[0]} y1={b[1]} x2={d[0]} y2={d[1]} stroke={INK.fg} strokeWidth="1.8" strokeDasharray="6 4" />
          {[
            [label1, frame.diagonals[0]],
            [label2, frame.diagonals[1]],
          ].map(([point, length], i) => (
            <g key={i}>
              <rect
                x={(point as readonly number[])[0] - 20}
                y={(point as readonly number[])[1] - 8}
                width="40"
                height="16"
                fill={INK.paper}
                stroke={INK.line}
              />
              <text
                x={(point as readonly number[])[0]}
                y={(point as readonly number[])[1] + 0.5}
                fontSize="10"
                textAnchor="middle"
                dominantBaseline="middle"
                fill={INK.fg}
              >
                {mm(length as number)}
              </text>
            </g>
          ))}
          {/* the corner to push: a wide target for a finger */}
          <circle
            cx={d[0]}
            cy={d[1]}
            r="26"
            fill="transparent"
            style={{ touchAction: "none", cursor: "ew-resize" }}
            {...drag(move)}
          />
          <circle cx={d[0]} cy={d[1]} r="9" fill={INK.a} stroke={INK.paper} strokeWidth="2.5" pointerEvents="none" />
        </svg>
      }
      controls={
        <Range
          label={t("figure.diagonals.push")}
          value={push}
          min={-60}
          max={60}
          onChange={(value) => setPush(Math.abs(value) <= 1 ? 0 : value)}
          shown={t("figure.mm", { n: ltr(`${push > 0 ? "+" : push < 0 ? "−" : ""}${Math.abs(push)}`) })}
        />
      }
    >
      <Facts>
        <Fact label={t("figure.diagonals.both")}>
          {t("figure.diagonals.two", { a: mm(frame.diagonals[0]), b: mm(frame.diagonals[1]) })}
        </Fact>
      </Facts>
      <Verdict tone={frame.square ? "ok" : "warn"}>
        {frame.square ? t("figure.diagonals.square") : t("figure.diagonals.leans", { n: mm(frame.difference) })}
      </Verdict>
    </Shell>
  );
}

// ------------------------------------------------------------------ closing

const LEGS: Record<string, [number, number]> = {
  "leg-fl": [70, 150],
  "leg-fr": [210, 150],
  "leg-br": [210, 50],
  "leg-bl": [70, 50],
};
const RAILS: Record<string, [string, string]> = {
  "rail-f": ["leg-fl", "leg-fr"],
  "rail-r": ["leg-fr", "leg-br"],
  "rail-b": ["leg-br", "leg-bl"],
  "rail-l": ["leg-bl", "leg-fl"],
};
const BACK = new Set<FramePart>(["leg-bl", "leg-br", "rail-b"]);

/** A stool frame from above: built all the way round it traps its last rail; as two ladders it closes. */
export function Closing() {
  const { t } = useT();
  const [order, setOrder] = useState<"round" | "ladders">("round");
  const [moves, setMoves] = useState(0);
  const steps = FRAME_ORDERS[order];
  const blocked = stuckAt(steps);
  const stuck = blocked !== null && moves > blocked;
  const placed = steps.slice(0, stuck ? blocked! : moves).flat();
  const closed = !stuck && moves === steps.length;
  // in the second order the back ladder waits apart until the last push brings it home
  const apart = order === "ladders" && !closed ? -24 : 0;
  const choose = (next: "round" | "ladders") => {
    setOrder(next);
    setMoves(0);
  };
  const last = moves ? steps[moves - 1] : null;
  const says = stuck
    ? t("figure.closing.stuck")
    : !last
      ? t("figure.closing.start")
      : closed && order === "ladders"
        ? t("figure.closing.push")
        : order === "ladders" && (moves === 3 || moves === 6)
          ? t("figure.closing.ladder")
          : t(last[0].startsWith("leg") ? "figure.closing.leg" : "figure.closing.rail");

  const rail = (id: string, shift: [number, number] = [0, 0], refused = false) => {
    const [from, to] = RAILS[id].map((leg) => LEGS[leg]);
    const lift = (leg: string) => (BACK.has(leg as FramePart) ? apart : 0);
    const [x1, y1, x2, y2] = [
      from[0] + shift[0],
      from[1] + lift(RAILS[id][0]) + shift[1],
      to[0] + shift[0],
      to[1] + lift(RAILS[id][1]) + shift[1],
    ];
    return (
      <line
        key={id}
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={refused ? INK.warn : INK.b}
        strokeWidth="11"
        strokeDasharray={refused ? "7 4" : undefined}
        style={{ transition: "all 600ms cubic-bezier(.3,.7,.2,1)" }}
      />
    );
  };
  return (
    <Shell
      stage={
        <svg
          viewBox="0 0 280 200"
          role="img"
          aria-label={t("figure.closing.aria", { a: moves, b: steps.length })}
          className="block w-full"
        >
          {Object.entries(LEGS).map(([id, [x, y]]) => (
            <rect
              key={`g${id}`}
              x={x - 13}
              y={y - 13}
              width="26"
              height="26"
              fill="none"
              stroke={INK.line}
              strokeDasharray="2 3"
            />
          ))}
          {placed.filter((part) => part.startsWith("rail")).map((part) => rail(part))}
          {placed
            .filter((part) => part.startsWith("leg"))
            .map((part) => {
              const [x, y] = LEGS[part];
              return (
                <rect
                  key={part}
                  x={x - 13}
                  y={y - 13 + (BACK.has(part) ? apart : 0)}
                  width="26"
                  height="26"
                  fill={tint(INK.a, 55)}
                  stroke={INK.text}
                  strokeWidth="1.5"
                  style={{ transition: "all 600ms cubic-bezier(.3,.7,.2,1)" }}
                />
              );
            })}
          {stuck && (
            <>
              {rail("rail-l", [-30, 0], true)}
              {[
                [40, 150],
                [40, 50],
              ].map(([x, y], i) => (
                <g key={i} stroke={INK.warn} strokeWidth="2.5">
                  <line x1={x + 9} y1={y - 6} x2={x + 21} y2={y + 6} />
                  <line x1={x + 21} y1={y - 6} x2={x + 9} y2={y + 6} />
                </g>
              ))}
            </>
          )}
          {order === "ladders" && moves >= 6 && !closed && (
            <g stroke={INK.fg} strokeWidth="1.5" fill="none">
              <line x1="140" y1="52" x2="140" y2="86" />
              <polyline points="134,78 140,88 146,78" />
            </g>
          )}
        </svg>
      }
      controls={
        <>
          <Pills label={t("figure.closing.order")}>
            <Pill pressed={order === "round"} onClick={() => choose("round")}>
              {t("figure.closing.round")}
            </Pill>
            <Pill pressed={order === "ladders"} onClick={() => choose("ladders")}>
              {t("figure.closing.ladders")}
            </Pill>
          </Pills>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-env btn-sm"
              onClick={() => setMoves(moves + 1)}
              disabled={moves >= steps.length}
            >
              {t("figure.closing.next")}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setMoves(moves - 1)}
              disabled={!moves}
            >
              {t("figure.closing.back")}
            </button>
          </div>
        </>
      }
    >
      <p className="text-sm font-semibold">{t("figure.closing.move", { a: moves, b: steps.length })}</p>
      <Verdict tone={stuck ? "warn" : closed ? "ok" : undefined}>{says}</Verdict>
    </Shell>
  );
}
