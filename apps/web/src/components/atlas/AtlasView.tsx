"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { AtlasList } from "@/components/atlas/AtlasList";
import { AtlasMap } from "@/components/atlas/AtlasMap";
import { Empty, LevelStar } from "@/components/ui";
import { useT } from "@/i18n/client";
import { keepInAddress } from "@/lib/address";
import { byLevel, frameOf, LEVELS, matches, spotsOf } from "@/lib/atlas";
import { cx, listOf } from "@/lib/format";
import type { Atlas, Level, WorkshopCard } from "@/lib/types";

export interface AtlasFilters {
  q: string;
  level: Level | "";
  family: string;
  risk: string;
  film: boolean;
}

/** Two towns closer than this part of the map's width share a mark. */
const NEAR = 0.062;

export function AtlasView({
  atlas,
  benches,
  initial,
}: {
  atlas: Atlas;
  /** the kind of bench each taught craft is practised at, by craft */
  benches: Record<string, WorkshopCard["kind"]>;
  initial: AtlasFilters;
}) {
  const { t, tx, locale } = useT();
  const [q, setQ] = useState(initial.q);
  const [level, setLevel] = useState<Level | "">(initial.level);
  const [family, setFamily] = useState(initial.family);
  const [risk, setRisk] = useState(initial.risk);
  const [film, setFilm] = useState(initial.film);
  const [place, setPlace] = useState<string | null>(null);
  const [near, setNear] = useState<string | null>(null);

  const frame = useMemo(() => frameOf(atlas.crafts), [atlas.crafts]);
  const spots = useMemo(() => spotsOf(atlas.crafts, frame.w * NEAR), [atlas.crafts, frame]);
  const chosen = spots.find((spot) => spot.key === place) ?? null;
  const unplaced = atlas.crafts.filter((craft) => craft.latitude == null).length;

  const shown = useMemo(
    () =>
      atlas.crafts
        .filter((c) => !level || c.level === level)
        .filter((c) => !family || c.family === family)
        .filter((c) => !risk || c.risk === risk)
        .filter((c) => !film || c.film_count > 0)
        .filter((c) => !chosen || chosen.crafts.includes(c))
        .filter((c) => matches(c, q))
        .sort((a, b) => byLevel(a, b) || a.name.localeCompare(b.name, locale)),
    [atlas.crafts, q, level, family, risk, film, chosen, locale],
  );
  const lit = useMemo(() => new Set(shown.map((craft) => craft.slug)), [shown]);

  useEffect(
    () => keepInAddress({ q: q.trim(), level, family, risk, film: film ? "1" : "" }),
    [q, level, family, risk, film],
  );

  const filtered = Boolean(q.trim() || level || family || risk || film || place);
  const clear = () => {
    setQ("");
    setLevel("");
    setFamily("");
    setRisk("");
    setFilm(false);
    setPlace(null);
  };

  return (
    <div className="wrap py-10 lg:py-14">
      <header className="max-w-3xl">
        <h1 className="title-page">{t("atlas.title")}</h1>
        <p className="mt-4 text-lg text-muted">{t("atlas.body")}</p>
      </header>

      <div className="mt-8 grid gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,30rem)_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <AtlasMap spots={spots} frame={frame} lit={lit} near={near} chosen={place} onChoose={setPlace} />
          <p className="mt-3 text-sm text-muted">
            {t("atlas.mapHint")} {unplaced > 0 && t("atlas.unplaced", { n: unplaced })}
          </p>
          <p className="mt-2 text-xs text-muted">{t("atlas.coast")}</p>
        </aside>

        <div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="relative sm:col-span-2">
              <Search
                size={17}
                aria-hidden="true"
                className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-muted"
              />
              <input
                className="field"
                style={{ paddingInlineStart: "2.6rem" }}
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t("atlas.search")}
                aria-label={t("atlas.search")}
              />
            </div>
            <select
              className="field"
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
              className="field"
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
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("atlas.level")}>
              {(["", ...LEVELS] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  className={cx("chip", level === key && "chip-on")}
                  aria-pressed={level === key}
                  title={key ? t(`levelHelp.${key}`) : undefined}
                  onClick={() => setLevel(key)}
                >
                  {key && <LevelStar level={key} size={14} />}
                  {key ? t(`level.${key}`) : t("action.all")}{" "}
                  <span className="tabular-nums">{key ? atlas.counts.by_level[key] : atlas.counts.total}</span>
                </button>
              ))}
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-ui">
              <input
                type="checkbox"
                className="h-4 w-4 shrink-0 accent-env"
                checked={film}
                onChange={(event) => setFilm(event.target.checked)}
              />
              {t("atlas.onFilm", { n: atlas.counts.on_film })}
            </label>
          </div>

          <div className="mt-6 flex min-h-8 flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-5">
            <p className="font-semibold" aria-live="polite">
              {t("atlas.shown", { n: shown.length, total: atlas.counts.total })}
            </p>
            {chosen && (
              <button type="button" className="chip chip-on" onClick={() => setPlace(null)}>
                {t("atlas.place", { name: listOf(chosen.names, locale) })}
                <X size={13} aria-hidden="true" />
              </button>
            )}
            {filtered && (
              <button type="button" className="link text-sm" onClick={clear}>
                {t("atlas.clear")}
              </button>
            )}
          </div>

          {shown.length === 0 ? (
            <div className="mt-6">
              <Empty
                title={t("atlas.none")}
                action={
                  <button type="button" className="btn btn-sm" onClick={clear}>
                    {t("atlas.clear")}
                  </button>
                }
              />
            </div>
          ) : (
            <AtlasList crafts={shown} benches={benches} onPoint={setNear} />
          )}

          <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border border-dashed border-muted p-6">
            <div>
              <h2 className="text-xl">{t("atlas.missing")}</h2>
              <p className="mt-1 text-muted">{t("atlas.missingBody")}</p>
            </div>
            <Link href="/contribute?tab=name" className="btn">
              {t("atlas.name")}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
