import Link from "next/link";
import { BenchDrawing } from "@/components/BenchDrawing";
import { EnvPanel, LevelStar } from "@/components/ui";
import { cx } from "@/lib/format";
import type { CraftCard, WorkshopCard } from "@/lib/types";

/** The door of a craft's world, in that craft's own colours. The whole card opens it. */
export function WorldCard({
  craft,
  level,
  bench,
  compact = false,
}: {
  craft: CraftCard;
  level: string;
  /** the bench this craft is practised at, drawn beside its name */
  bench?: WorkshopCard["kind"];
  compact?: boolean;
}) {
  const env = craft.environment;
  return (
    <Link href={`/crafts/${craft.slug}`} className="group cut cut-lg @container block h-full">
      <EnvPanel
        env={env}
        className={cx("flex h-full flex-col", compact ? "min-h-56 p-6" : "min-h-72 p-7")}
        strength={0.3}
      >
        <WorldLabels craft={craft} level={level} />
        <div
          className={cx(
            "mt-auto pt-6",
            bench && "grid gap-6 @lg:grid-cols-[minmax(0,1fr)_minmax(0,46%)] @lg:items-end",
          )}
        >
          <div>
            <WorldName craft={craft} className={compact ? "text-2xl" : "text-3xl"} />
            <p className="mt-3 text-ui text-ivory/85">{craft.summary}</p>
          </div>
          {bench && (
            <BenchDrawing kind={bench} env={env} className="-order-1 h-52 w-full @lg:order-none @lg:h-60 @lg:w-auto" />
          )}
        </div>
      </EnvPanel>
    </Link>
  );
}

/** How much of the craft is here, and where it is at home. */
export function WorldLabels({ craft, level }: { craft: CraftCard; level: string }) {
  return (
    <div className="flex items-center justify-between gap-4 text-sm">
      <span className="flex items-center gap-1.5 font-semibold">
        <LevelStar level={craft.level} size={15} onDark />
        {level}
      </span>
      <span className="text-ivory/80">{craft.latitude == null ? craft.environment.label : craft.place}</span>
    </div>
  );
}

/** The name in Arabic script over the name in the reader's language. In Arabic the two are the same words. */
export function WorldName({ craft, className }: { craft: CraftCard; className: string }) {
  return (
    <>
      {craft.native_name !== craft.name && (
        <p className="display text-2xl text-ivory/80">
          <span lang="ar" dir="rtl">
            {craft.native_name}
          </span>
        </p>
      )}
      <h3
        className={cx("mt-1 decoration-2 underline-offset-[6px] group-hover:underline", className)}
        style={{ textDecorationColor: craft.environment.accent2 }}
      >
        {craft.name}
      </h3>
    </>
  );
}
