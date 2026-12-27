import Link from "next/link";
import { LevelStar } from "@/components/ui";
import { cx } from "@/lib/format";
import { getI18n } from "@/lib/server";
import type { CycleStep, World } from "@/lib/types";

/** How many there are to do behind each step; a coach is not counted. */
const COUNTED: Record<
  Exclude<CycleStep, "feedback">,
  "facts" | "lessons" | "films" | "figures" | "passages" | "exercises" | "challenges" | "projects" | "skills"
> = {
  discover: "facts",
  understand: "lessons",
  watch: "films",
  explore: "figures",
  ask: "passages",
  practise: "exercises",
  challenge: "challenges",
  project: "projects",
  track: "skills",
};

/**
 * The ten steps from seeing a craft to doing it, as one course of the wall: a glazed star leads to its
 * part of the page, a raw one is still missing. What a missing step needs is said once, below the row.
 */
export async function LearningSteps({ world }: { world: World }) {
  const { t } = await getI18n();
  const missing = world.cycle.filter((step) => !step.open);
  const needs = (
    <ul className="mt-2 grid gap-x-8 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
      {missing.map((step) => (
        <li key={step.step}>
          <span className="font-semibold">{t(`world.step.${step.step}`)}.</span>{" "}
          <span className="text-muted">{t(`world.needs.${step.step}`)}</span>
        </li>
      ))}
    </ul>
  );
  return (
    <section className="border-b border-line bg-card" aria-labelledby="cycle-title">
      <div className="wrap py-8">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2 id="cycle-title" className="text-xl">
            {t("world.cycleTitle")}
          </h2>
          <p className="text-sm text-muted">{t("world.openSteps", { n: world.open_steps })}</p>
        </div>
        <ol className="steps mt-5">
          {world.cycle.map(({ step, open, count, href }) => {
            const body = (
              <>
                <span className="step-star">
                  <LevelStar level={open ? "taught" : "named"} size={30} />
                </span>
                <span className="min-w-0">
                  <span className={cx("block text-ui font-semibold leading-tight", !open && "text-muted")}>
                    {t(`world.step.${step}`)}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted">
                    {!open
                      ? t("world.missing")
                      : step === "feedback"
                        ? t("world.count.coach")
                        : t(`world.count.${COUNTED[step]}`, { n: count })}
                  </span>
                </span>
              </>
            );
            return (
              <li key={step}>
                {open && href ? (
                  <Link href={href} className="step">
                    {body}
                  </Link>
                ) : (
                  <span className="step">{body}</span>
                )}
              </li>
            );
          })}
        </ol>
        {missing.length > 0 && missing.length < 3 && <div className="mt-5 text-sm">{needs}</div>}
        {missing.length > 2 && (
          <details className="fold mt-5 text-sm">
            <summary>{t("world.cycleMissing", { n: missing.length })}</summary>
            {needs}
          </details>
        )}
      </div>
    </section>
  );
}
