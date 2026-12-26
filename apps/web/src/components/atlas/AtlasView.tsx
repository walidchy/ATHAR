"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, MapPin, Search, X } from "lucide-react";
import { Pattern } from "@/components/Pattern";
import { Empty, Eyebrow, LevelStar } from "@/components/ui";
import coast from "@/content/coast.json";
import { useT } from "@/i18n/client";
import { cx } from "@/lib/format";
import type { Atlas, CraftCard, Level } from "@/lib/types";

const LEVELS: Level[] = ["taught", "recorded", "sourced", "named"];
const RANK: Record<Level, number> = { taught: 0, recorded: 1, sourced: 2, named: 3 };
export interface AtlasFilters {
  q: string;
  level: Level | "";
  family: string;
  risk: string;
}

interface Spot {
  key: string;
  x: number;
  y: number;
  names: string[];
  crafts: CraftCard[];
}
interface Frame {
  x: number;
  y: number;
  w: number;
  h: number;
}

const project = (lon: number, lat: number): [number, number] => [
  (lon - coast.west) * coast.k * coast.scale,
  (coast.north - lat) * coast.scale,
];

/** The part of the coast that holds every craft with a known place, with room around it. */
function frameOf(crafts: CraftCard[]): Frame {
  const points = crafts
    .filter((c) => c.latitude != null && c.longitude != null)
    .map((c) => project(c.longitude!, c.latitude!));
  if (points.length === 0) return { x: 0, y: 0, w: coast.width, h: coast.height };
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const w = Math.min(coast.width, Math.max(520, Math.max(...xs) - Math.min(...xs) + 190));
  const h = Math.min(coast.height, Math.max(w * 0.86, Math.max(...ys) - Math.min(...ys) + 170));
  return {
    x: Math.max(0, Math.min(coast.width - w, cx - w / 2)),
    y: Math.max(0, Math.min(coast.height - h, cy - h / 2)),
    w,
    h,
  };
}

/** Crafts that share a town, or towns too close to tell apart on the map, become one mark. */
function spots(crafts: CraftCard[], near: number): Spot[] {
  const found: Spot[] = [];
  for (const craft of crafts) {
    if (craft.latitude == null || craft.longitude == null) continue;
    const [x, y] = project(craft.longitude, craft.latitude);
    const close = found.find((s) => Math.hypot(s.x - x, s.y - y) < near);
    if (close) {
      close.crafts.push(craft);
      if (!close.names.includes(craft.place)) close.names.push(craft.place);
    } else found.push({ key: craft.place, x, y, names: [craft.place], crafts: [craft] });
  }
  for (const s of found) s.crafts.sort((a, b) => RANK[a.level] - RANK[b.level]);
  return found;
}

function CraftRow({ craft }: { craft: CraftCard }) {
  const { t, tx, locale } = useT();
  const env = craft.environment;
  return (
    <Link
      href={`/crafts/${craft.slug}`}
      aria-label={t("atlas.open", { name: craft.name })}
      className="group flex items-stretch gap-3 border border-line bg-card transition-colors hover:border-fg focus-visible:border-fg"
    >
      <span className="relative grid w-16 shrink-0 place-items-center overflow-hidden" style={{ background: env.deep }}>
        <span className="absolute inset-0 opacity-45" style={{ color: env.accent2 }}>
          <Pattern id={env.pattern} scale={0.55} />
        </span>
        <LevelStar level={craft.level} size={28} ring={env.deep} onDark className="relative" />
      </span>
      <span className="min-w-0 flex-1 py-2.5 pe-3">
        <span className="flex flex-wrap items-baseline justify-between gap-x-3">
          <span className="font-semibold">{craft.name}</span>
          {locale !== "ar" && (
            <span className="display text-[0.95rem] text-muted" lang="ar" dir="rtl">
              {craft.native_name}
            </span>
          )}
        </span>
        <span className="mt-0.5 line-clamp-2 text-sm text-muted">{craft.summary}</span>
        <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted">
          <span className="font-semibold text-fg">{tx(`family.${craft.family}`, craft.family)}</span>
          {craft.latitude != null && (
            <span className="inline-flex items-center gap-1">
              <MapPin size={12} aria-hidden="true" />
              {craft.place}
            </span>
          )}
        </span>
      </span>
      <ArrowRight
        size={16}
        aria-hidden="true"
        className="me-3 shrink-0 self-center text-muted opacity-0 transition-opacity group-hover:opacity-100 rtl:rotate-180"
      />
    </Link>
  );
}

export function AtlasView({ atlas, initial }: { atlas: Atlas; initial: AtlasFilters }) {
  const { t, tx } = useT();
  const [q, setQ] = useState(initial.q);
  const [level, setLevel] = useState<Level | "">(initial.level);
  const [family, setFamily] = useState(initial.family);
  const [risk, setRisk] = useState(initial.risk);
  const [place, setPlace] = useState<string | null>(null);

  const frame = useMemo(() => frameOf(atlas.crafts), [atlas.crafts]);
  const all = useMemo(() => spots(atlas.crafts, frame.w * 0.062), [atlas.crafts, frame]);
  const chosen = all.find((s) => s.key === place) ?? null;
  const unplaced = atlas.crafts.filter((c) => c.latitude == null).length;

  const shown = useMemo(() => {
    const needle = q.trim().toLocaleLowerCase();
    return atlas.crafts
      .filter((c) => !level || c.level === level)
      .filter((c) => !family || c.family === family)
      .filter((c) => !risk || c.risk === risk)
      .filter((c) => !chosen || chosen.crafts.includes(c))
      .filter(
        (c) =>
          !needle || [c.name, c.native_name, c.place, c.summary].some((v) => v.toLocaleLowerCase().includes(needle)),
      )
      .sort((a, b) => RANK[a.level] - RANK[b.level] || a.name.localeCompare(b.name));
  }, [atlas.crafts, q, level, family, risk, chosen]);
  const visible = useMemo(() => new Set(shown.map((c) => c.slug)), [shown]);

  // the address keeps the filters, so a filtered atlas can be shared
  useEffect(() => {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (level) params.set("level", level);
    if (family) params.set("family", family);
    if (risk) params.set("risk", risk);
    const query = params.toString();
    window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
  }, [q, level, family, risk]);

  const filtered = Boolean(q.trim() || level || family || risk || place);
  const clear = () => {
    setQ("");
    setLevel("");
    setFamily("");
    setRisk("");
    setPlace(null);
  };

  return (
    <div className="wrap py-10 lg:py-14">
      <header className="max-w-3xl">
        <Eyebrow>{t("atlas.eyebrow")}</Eyebrow>
        <h1 className="mt-4 text-[clamp(2rem,4vw,3.2rem)]">{t("atlas.title")}</h1>
        <p className="mt-4 text-lg text-muted">{t("atlas.body")}</p>
      </header>

      <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-3 border-y border-line py-4">
        <div className="relative w-full sm:w-56">
          <Search
            size={16}
            aria-hidden="true"
            className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted"
          />
          <input
            className="field"
            style={{ paddingInlineStart: "2.3rem" }}
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("atlas.search")}
            aria-label={t("atlas.search")}
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t("atlas.level")}>
          <button
            type="button"
            className={cx("chip", !level && "chip-on")}
            aria-pressed={!level}
            onClick={() => setLevel("")}
          >
            {t("action.all")} <span className="tabular-nums opacity-70">{atlas.counts.total}</span>
          </button>
          {LEVELS.map((l) => (
            <button
              key={l}
              type="button"
              className={cx("chip", level === l && "chip-on")}
              aria-pressed={level === l}
              title={t(`levelHelp.${l}`)}
              onClick={() => setLevel(level === l ? "" : l)}
            >
              <LevelStar level={l} size={14} />
              {t(`level.${l}`)} <span className="tabular-nums opacity-70">{atlas.counts.by_level[l]}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 xl:ms-auto">
          <select
            className="field field-sm"
            value={family}
            onChange={(e) => setFamily(e.target.value)}
            aria-label={t("atlas.family")}
          >
            <option value="">{t("atlas.allFamilies")}</option>
            {Object.entries(atlas.counts.by_family).map(([key, n]) => (
              <option key={key} value={key}>
                {tx(`family.${key}`, key)} ({n})
              </option>
            ))}
          </select>
          <select
            className="field field-sm max-w-52"
            value={risk}
            onChange={(e) => setRisk(e.target.value)}
            aria-label={t("atlas.status")}
          >
            <option value="">{t("atlas.allStatuses")}</option>
            {Object.entries(atlas.counts.by_risk).map(([key, n]) => (
              <option key={key} value={key}>
                {tx(`risk.${key}`, key)} ({n})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,30rem)_minmax(0,1fr)]">
        {/* ------------------------------------------------------------- the map */}
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <div
            dir="ltr"
            className="relative mx-auto w-full max-w-md overflow-hidden border border-line bg-card lg:max-w-none"
            style={{ aspectRatio: `${frame.w} / ${frame.h}` }}
          >
            <svg
              viewBox={`${frame.x} ${frame.y} ${frame.w} ${frame.h}`}
              className="absolute inset-0 h-full w-full"
              role="img"
              aria-label={t("atlas.mapLabel")}
            >
              <path
                d={coast.path}
                fill="var(--land)"
                stroke="var(--muted)"
                strokeWidth="1.2"
                strokeLinejoin="round"
                strokeOpacity="0.5"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            {all.map((s) => {
              const lit = s.crafts.filter((c) => visible.has(c.slug));
              const on = place === s.key;
              const label = s.names.join(" · ");
              const n = s.crafts.length;
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setPlace(on ? null : s.key)}
                  aria-pressed={on}
                  aria-label={`${label}: ${t("atlas.nCrafts", { n })}`}
                  className={cx(
                    "group absolute z-[1] -translate-x-1/2 -translate-y-1/2 p-1 transition-[opacity,transform] hover:z-10 hover:scale-110 focus-visible:z-10",
                    lit.length === 0 && "opacity-25",
                    on && "z-10 scale-110",
                  )}
                  style={{
                    left: `${((s.x - frame.x) / frame.w) * 100}%`,
                    top: `${((s.y - frame.y) / frame.h) * 100}%`,
                  }}
                >
                  <span className="relative block">
                    <LevelStar
                      level={(lit[0] ?? s.crafts[0]).level}
                      size={Math.round(22 + 7 * Math.sqrt(n - 1))}
                      ring="var(--land)"
                      className="block"
                    />
                    {n > 1 && (
                      <span className="absolute -end-1.5 -top-1.5 grid h-4 min-w-4 place-items-center bg-fg px-0.5 text-[0.62rem] font-bold leading-none text-bg">
                        {n}
                      </span>
                    )}
                    {on && <span className="absolute -inset-1 border-2 border-fg" />}
                  </span>
                  <span
                    className={cx(
                      "pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 whitespace-nowrap bg-fg px-2 py-1 text-xs font-semibold text-bg",
                      on ? "block" : "hidden group-hover:block group-focus-visible:block",
                    )}
                  >
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-sm text-muted">{t("atlas.mapHint")}</p>
          {unplaced > 0 && (
            <p className="mt-3 border-s-2 border-[var(--level-named)] ps-3 text-sm">
              <span className="font-semibold">{t("atlas.unplaced")}.</span>{" "}
              <span className="text-muted">{t("atlas.unplacedBody", { n: unplaced })}</span>
            </p>
          )}
          <p className="mt-3 text-xs text-muted">{t("atlas.coast")}</p>
        </aside>

        {/* ------------------------------------------------------------ the list */}
        <section aria-live="polite">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <p className="font-semibold">{t("atlas.shown", { n: shown.length, total: atlas.counts.total })}</p>
            {chosen && (
              <button type="button" className="chip chip-on" onClick={() => setPlace(null)}>
                {t("atlas.place", { name: chosen.names.join(" · ") })}
                <X size={13} aria-hidden="true" />
              </button>
            )}
            {filtered && (
              <button
                type="button"
                className="underline underline-offset-4 hover:text-[var(--env-text)]"
                onClick={clear}
              >
                {t("atlas.clear")}
              </button>
            )}
          </div>

          {shown.length === 0 && (
            <div className="mt-6">
              <Empty
                title={t("atlas.none")}
                action={
                  <button className="btn btn-sm" onClick={clear}>
                    {t("atlas.clear")}
                  </button>
                }
              />
            </div>
          )}

          {LEVELS.map((l) => {
            const group = shown.filter((c) => c.level === l);
            if (group.length === 0) return null;
            return (
              <div key={l} className="mt-8 first:mt-6">
                <h2 className="flex items-baseline gap-2 text-xl">
                  <LevelStar level={l} size={19} className="translate-y-0.5" />
                  {t(`level.${l}`)}
                  <span className="text-base font-normal tabular-nums text-muted">{group.length}</span>
                </h2>
                <p className="mt-1 text-sm text-muted">{t(`levelHelp.${l}`)}</p>
                <ul className="mt-4 grid gap-3 xl:grid-cols-2">
                  {group.map((c) => (
                    <li key={c.slug}>
                      <CraftRow craft={c} />
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}

          <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border border-dashed border-line p-5">
            <div>
              <p className="display text-xl">{t("atlas.missing")}</p>
              <p className="text-muted">{t("atlas.missingBody")}</p>
            </div>
            <Link href="/contribute?tab=name" className="btn">
              {t("atlas.name")}
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
