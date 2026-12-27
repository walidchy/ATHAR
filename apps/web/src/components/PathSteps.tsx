import Link from "next/link";
import { BookOpen, Check, Hammer } from "lucide-react";
import { cx } from "@/lib/format";
import type { getI18n } from "@/lib/server";
import type { PathItem } from "@/lib/types";

type T = Awaited<ReturnType<typeof getI18n>>["t"];

/**
 * Lessons and exercises in the order they are done, each one a link. `next` is the address of the step to take now:
 * it is named as such, so the place to pick up again is found without counting ticks.
 */
export function PathSteps({ items, t, next }: { items: PathItem[]; t: T; next?: string | null }) {
  return (
    <ol className="divide-y divide-[var(--line)] border-y border-line">
      {items.map((item, i) => (
        <li key={item.href}>
          <Link
            href={item.href}
            aria-current={item.href === next ? "step" : undefined}
            className="group flex items-center gap-3 py-2.5 transition-colors hover:bg-[var(--raise)]"
          >
            <span
              className={cx(
                "grid h-7 w-7 shrink-0 place-items-center text-xs font-bold",
                item.done
                  ? "bg-env text-ivory"
                  : item.href === next
                    ? "border-2 border-[var(--env-accent)]"
                    : "border border-line text-muted",
              )}
            >
              {item.done ? <Check size={14} aria-label={t("world.done")} /> : i + 1}
            </span>
            <span className="min-w-0 flex-1">
              <span className="font-medium group-hover:underline">{item.title}</span>
              {item.href === next && (
                <span className="block text-xs font-semibold text-[var(--env-text)]">{t("space.paths.nextStep")}</span>
              )}
            </span>
            <span className="flex shrink-0 items-center gap-x-3 text-xs text-muted">
              <span className="flex items-center gap-1.5">
                {item.type === "lesson" ? (
                  <BookOpen size={13} aria-hidden="true" />
                ) : (
                  <Hammer size={13} aria-hidden="true" />
                )}
                {item.type === "lesson" ? t("world.next.lesson") : t("world.next.challenge")}
              </span>
              <span>{t("unit.min", { n: item.minutes })}</span>
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
