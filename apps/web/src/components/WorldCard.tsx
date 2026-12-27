import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { EnvPanel, LevelStar } from "@/components/ui";
import type { CraftCard } from "@/lib/types";

/** The door of a craft's world, in that craft's own colours. */
export function WorldCard({
  craft,
  level,
  enter,
  facts = [],
  compact = false,
}: {
  craft: CraftCard;
  level: string;
  enter: string;
  facts?: string[];
  compact?: boolean;
}) {
  const env = craft.environment;
  return (
    <Link href={`/crafts/${craft.slug}`} className="group cut cut-lg block focus-visible:outline-offset-4">
      <EnvPanel
        env={env}
        className={compact ? "flex h-full min-h-[15rem] flex-col p-6" : "flex h-full min-h-[22rem] flex-col p-7"}
        strength={0.3}
      >
        <div className="flex items-center justify-between text-sm">
          <span className="flex items-center gap-1.5 font-semibold">
            <LevelStar level={craft.level} size={15} onDark />
            {level}
          </span>
          <span className="opacity-70">{craft.latitude == null ? env.label : craft.place}</span>
        </div>
        <div className="mt-auto pt-10">
          {/* in Arabic the two names are the same words */}
          {craft.native_name !== craft.name && (
            <p className="display text-2xl opacity-80" lang="ar" dir="rtl">
              {craft.native_name}
            </p>
          )}
          <h3 className={compact ? "mt-1 text-2xl" : "mt-1 text-3xl"}>{craft.name}</h3>
          <p className="mt-3 text-[0.95rem] opacity-80">{craft.summary}</p>
          {facts.length > 0 && (
            <ul className="mt-5 flex flex-wrap gap-x-4 gap-y-1 text-sm opacity-90">
              {facts.map((f) => (
                <li key={f} className="flex items-center gap-1.5">
                  <span className="h-1 w-1 rounded-full" style={{ background: env.accent2 }} />
                  {f}
                </li>
              ))}
            </ul>
          )}
          <span
            className="mt-6 inline-flex items-center gap-2 border-b-2 pb-1 font-semibold transition-[gap] group-hover:gap-3"
            style={{ borderColor: env.accent2 }}
          >
            {enter}
            <ArrowRight size={16} aria-hidden="true" className="rtl:rotate-180" />
          </span>
        </div>
      </EnvPanel>
    </Link>
  );
}
