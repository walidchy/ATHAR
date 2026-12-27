"use client";

import Link from "next/link";
import { Film, MapPin } from "lucide-react";
import { Pattern } from "@/components/Pattern";
import { LevelStar } from "@/components/ui";
import { WorldCard } from "@/components/WorldCard";
import { useT } from "@/i18n/client";
import { LEVELS } from "@/lib/atlas";
import type { CraftCard, WorkshopCard } from "@/lib/types";

/** Up to this many crafts, each has room to say what it is. */
const FEW = 12;

type Point = (slug: string | null) => void;

/** Tells the map which craft is pointed at, by the pointer or by the keyboard. */
const pointing = (slug: string, onPoint: Point) => ({
  onPointerEnter: () => onPoint(slug),
  onPointerLeave: () => onPoint(null),
  onFocus: () => onPoint(slug),
  onBlur: () => onPoint(null),
});

/** Only the name is the link, so that is all a screen reader is told to press, but the whole row opens it. */
function Name({ craft }: { craft: CraftCard }) {
  const { locale } = useT();
  return (
    <span className="flex flex-wrap items-baseline gap-x-2.5">
      <Link href={`/crafts/${craft.slug}`} className="opens font-semibold underline-offset-4 group-hover:underline">
        {craft.name}
      </Link>
      {locale !== "ar" && (
        <span className="display text-ui text-muted" lang="ar" dir="rtl">
          {craft.native_name}
        </span>
      )}
    </span>
  );
}

function Facts({ craft, family = false }: { craft: CraftCard; family?: boolean }) {
  const { t, tx } = useT();
  return (
    <span className="mt-1 flex flex-wrap gap-x-3.5 gap-y-0.5 text-sm text-muted">
      {family && <span>{tx(`family.${craft.family}`, craft.family)}</span>}
      {craft.latitude != null && (
        <span className="inline-flex items-center gap-1">
          <MapPin size={13} aria-hidden="true" />
          {craft.place}
        </span>
      )}
      {craft.film_count > 0 && (
        <span className="inline-flex items-center gap-1">
          <Film size={13} aria-hidden="true" />
          {t("unit.films", { n: craft.film_count })}
        </span>
      )}
    </span>
  );
}

/** A craft with what is known of it, on the ground of its own workshop. */
function Row({ craft, onPoint }: { craft: CraftCard; onPoint: Point }) {
  const env = craft.environment;
  return (
    <li
      className="opened group flex border border-line bg-card transition-colors hover:border-fg"
      {...pointing(craft.slug, onPoint)}
    >
      <span className="relative grid w-16 shrink-0 place-items-center overflow-hidden" style={{ background: env.deep }}>
        <span className="absolute inset-0 opacity-45" style={{ color: env.accent2 }}>
          <Pattern id={env.pattern} scale={0.55} />
        </span>
        <LevelStar level={craft.level} size={28} ring={env.deep} onDark className="relative" />
      </span>
      <span className="min-w-0 flex-1 px-4 py-3">
        <Name craft={craft} />
        <span className="mt-0.5 block text-ui">{craft.summary}</span>
        <Facts craft={craft} family />
      </span>
    </li>
  );
}

/** A craft of which little more than the name is known: a line. */
function Line({ craft, onPoint }: { craft: CraftCard; onPoint: Point }) {
  return (
    <li className="opened group flex gap-3 border-t border-line py-2.5" {...pointing(craft.slug, onPoint)}>
      <LevelStar level={craft.level} size={22} className="mt-0.5" />
      <span className="min-w-0">
        <Name craft={craft} />
        <Facts craft={craft} />
      </span>
    </li>
  );
}

/**
 * The crafts by how much of them is preserved, and each takes the room that has been earned for it: a workshop
 * where it is taught, a row where facts are sourced, a line where only the name is known.
 */
export function AtlasList({
  crafts,
  benches,
  onPoint,
}: {
  crafts: CraftCard[];
  benches: Record<string, WorkshopCard["kind"]>;
  onPoint: Point;
}) {
  const { t } = useT();
  return LEVELS.map((level) => {
    const group = crafts.filter((craft) => craft.level === level);
    if (group.length === 0) return null;
    return (
      <section key={level} className="mt-12 first:mt-6" aria-labelledby={`level-${level}`}>
        <h2 id={`level-${level}`} className="flex items-center gap-2.5 text-2xl">
          <LevelStar level={level} size={24} />
          {t(`level.${level}`)}
          <span className="text-lg font-normal tabular-nums text-muted">{group.length}</span>
        </h2>
        <p className="mt-1 text-muted">{t(`levelHelp.${level}`)}</p>
        {level === "taught" ? (
          <ul className="mt-5 grid gap-4 xl:grid-cols-2">
            {group.map((craft) => (
              <li
                key={craft.slug}
                className="xl:first:last:col-span-2 xl:first:nth-last-[odd]:col-span-2"
                {...pointing(craft.slug, onPoint)}
              >
                <WorldCard craft={craft} level={t(`level.${level}`)} bench={benches[craft.id]} compact />
              </li>
            ))}
          </ul>
        ) : level === "named" && crafts.length > FEW ? (
          <ul className="mt-5 grid gap-x-8 border-b border-line xl:grid-cols-2">
            {group.map((craft) => (
              <Line key={craft.slug} craft={craft} onPoint={onPoint} />
            ))}
          </ul>
        ) : (
          <ul className="mt-5 grid gap-3">
            {group.map((craft) => (
              <Row key={craft.slug} craft={craft} onPoint={onPoint} />
            ))}
          </ul>
        )}
      </section>
    );
  });
}
