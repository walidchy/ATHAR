"use client";

import { useMemo } from "react";
import { LevelStar } from "@/components/ui";
import coast from "@/content/coast.json";
import { useT } from "@/i18n/client";
import { markSize, sidesOf, townOf, type Frame, type Side, type Spot } from "@/lib/atlas";
import { cx, listOf } from "@/lib/format";

/** The map is drawn left to right in every language: these are its own left and right. */
const BESIDE: Record<Side, string> = {
  right: "left-full top-1/2 -translate-y-1/2",
  left: "right-full top-1/2 -translate-y-1/2",
  below: "left-1/2 top-full -mt-0.5 -translate-x-1/2",
  above: "bottom-full left-1/2 -translate-x-1/2",
};
/** The count of a shared mark stands on its upper right corner: a name on those two sides keeps clear of it. */
const PAST_COUNT: Partial<Record<Side, string>> = { right: "ml-1.5", above: "mb-1.5" };
const NAME = "pointer-events-none absolute whitespace-nowrap px-0.5 text-xs font-semibold text-fg";
/** The narrowest maps the two sets of names are placed for: a small phone, then the column of a wide window. */
const PHONE = 280;
const COLUMN = 410;

/**
 * Every craft with a known place, as a star on the coast. Choosing a star keeps only its crafts in the list;
 * `near` is the craft pointed at in the list, whose star answers.
 */
export function AtlasMap({
  spots,
  frame,
  lit,
  near,
  chosen,
  onChoose,
}: {
  spots: Spot[];
  frame: Frame;
  lit: ReadonlySet<string>;
  near: string | null;
  chosen: string | null;
  onChoose: (key: string | null) => void;
}) {
  const { t, locale } = useT();
  const names = useMemo(() => [sidesOf(spots, frame, PHONE), sidesOf(spots, frame, COLUMN)] as const, [spots, frame]);
  return (
    <div
      dir="ltr"
      className="@container relative mx-auto w-full max-w-md overflow-hidden border border-line bg-card lg:max-w-none"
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
      {spots.map((spot) => {
        const shown = spot.crafts.filter((craft) => lit.has(craft.slug));
        const on = chosen === spot.key;
        const pointed = spot.crafts.find((craft) => craft.slug === near);
        const called = on || Boolean(pointed);
        const label = listOf(spot.names, locale);
        const shared = spot.crafts.length > 1;
        const beside = names.map((sides) => {
          const side = sides.get(spot.key);
          return side && cx(NAME, BESIDE[side], shared && PAST_COUNT[side]);
        });
        return (
          <button
            key={spot.key}
            type="button"
            onClick={() => onChoose(on ? null : spot.key)}
            aria-pressed={on}
            aria-label={`${label}: ${t("atlas.nCrafts", { n: spot.crafts.length })}`}
            className={cx(
              "group absolute -translate-x-1/2 -translate-y-1/2 p-1 transition-[opacity,transform] hover:scale-110",
              shown.length === 0 && "opacity-25",
              called ? "z-10 scale-110" : "z-[1] hover:z-10 focus-visible:z-10",
            )}
            style={{
              left: `${((spot.x - frame.x) / frame.w) * 100}%`,
              top: `${((spot.y - frame.y) / frame.h) * 100}%`,
            }}
          >
            <span className="relative block">
              <LevelStar
                level={(shown[0] ?? spot.crafts[0]).level}
                size={markSize(spot.crafts.length)}
                ring="var(--land)"
                className="block"
              />
              {shared && (
                <span className="absolute -right-2 -top-2 grid h-[1.1rem] min-w-[1.1rem] place-items-center bg-fg px-0.5 text-xs font-bold leading-none text-bg">
                  {spot.crafts.length}
                </span>
              )}
              {on && <span className="absolute -inset-1 border-2 border-fg" />}
            </span>
            {beside.map(
              (place, wide) =>
                place && (
                  <span
                    key={wide}
                    aria-hidden="true"
                    className={cx(place, wide ? "hidden @[25.6rem]:block" : "@[25.6rem]:hidden")}
                  >
                    {townOf(spot)}
                  </span>
                ),
            )}
            {/* every town of the mark when it is pointed at, or the one of the craft pointed at in the list */}
            <span
              aria-hidden="true"
              className={cx(
                "pointer-events-none absolute bottom-full left-1/2 z-10 w-max max-w-44 -translate-x-1/2 bg-fg px-2 py-1 text-xs font-semibold leading-snug text-bg",
                called ? "block" : "hidden group-hover:block group-focus-visible:block",
              )}
            >
              {pointed ? pointed.place : label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
