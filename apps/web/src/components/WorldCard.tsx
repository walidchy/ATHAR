import Link from "next/link";
import { EnvPanel, LevelStar } from "@/components/ui";
import { cx } from "@/lib/format";
import type { CraftCard } from "@/lib/types";

/** The door of a craft's world, in that craft's own colours. The whole card opens it. */
export function WorldCard({
  craft,
  level,
  facts = [],
  compact = false,
}: {
  craft: CraftCard;
  level: string;
  facts?: string[];
  compact?: boolean;
}) {
  const env = craft.environment;
  return (
    <Link href={`/crafts/${craft.slug}`} className="group cut cut-lg block">
      <EnvPanel
        env={env}
        className={cx("flex h-full flex-col", compact ? "min-h-56 p-6" : "min-h-80 p-7")}
        strength={0.3}
      >
        <div className="flex items-center justify-between gap-4 text-sm">
          <span className="flex items-center gap-1.5 font-semibold">
            <LevelStar level={craft.level} size={15} onDark />
            {level}
          </span>
          <span className="text-ivory/75">{craft.latitude == null ? env.label : craft.place}</span>
        </div>
        <div className="mt-auto pt-10">
          {/* in Arabic the two names are the same words */}
          {craft.native_name !== craft.name && (
            <p className="display text-2xl text-ivory/80">
              <span lang="ar" dir="rtl">
                {craft.native_name}
              </span>
            </p>
          )}
          <h3
            className={cx(
              "mt-1 decoration-2 underline-offset-[6px] group-hover:underline",
              compact ? "text-2xl" : "text-3xl",
            )}
            style={{ textDecorationColor: env.accent2 }}
          >
            {craft.name}
          </h3>
          <p className="mt-3 text-ui text-ivory/85">{craft.summary}</p>
          {facts.length > 0 && (
            <ul className="mt-5 flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {facts.map((fact) => (
                <li key={fact} className="border-s-2 ps-2" style={{ borderColor: env.accent2 }}>
                  {fact}
                </li>
              ))}
            </ul>
          )}
        </div>
      </EnvPanel>
    </Link>
  );
}
