"use client";

import type { ReactNode } from "react";
import { Check, Circle, Minus, TriangleAlert } from "lucide-react";
import { Star } from "@/components/Logo";
import { Meter } from "@/components/ui";
import { useT } from "@/i18n/client";
import type { Job, JobStage } from "@/lib/contribute";
import { cx, number } from "@/lib/format";

function Sign({ status }: { status: JobStage["status"] }) {
  const size = 15;
  if (status === "running")
    return <Star size={size} className="animate-spin text-[var(--env-accent)] [animation-duration:1.6s]" />;
  if (status === "completed") return <Check size={size} aria-hidden="true" className="text-[var(--ok)]" />;
  if (status === "failed") return <TriangleAlert size={size} aria-hidden="true" className="text-[var(--warn)]" />;
  if (status === "skipped") return <Minus size={size} aria-hidden="true" className="text-muted" />;
  return <Circle size={size} aria-hidden="true" className="text-[var(--line)]" />;
}

/** The stages of a preparation in the order they run, each with where it stands. */
export function Stages({ job }: { job: Pick<Job, "stages"> }) {
  const { t, tx, locale } = useT();
  return (
    <ol className="mt-3 divide-y divide-[var(--line)] border-y border-line text-sm">
      {job.stages.map((stage) => (
        <li
          key={stage.stage}
          aria-current={stage.status === "running" ? "step" : undefined}
          className="flex items-baseline gap-2.5 py-2"
        >
          <span className="translate-y-0.5">
            <Sign status={stage.status} />
          </span>
          <span className={cx("min-w-0 flex-1", stage.status === "running" && "font-semibold")}>
            {tx(`record.bench.stages.${stage.stage}`, stage.stage)}
          </span>
          <span
            className={cx("shrink-0", stage.status === "failed" ? "font-semibold text-[var(--warn)]" : "text-muted")}
          >
            {t(`record.bench.stage.${stage.status}`)}
            {stage.status === "completed" && stage.seconds !== null && stage.seconds >= 0.5 && (
              <span className="tabular-nums"> {t("record.bench.took", { n: number(stage.seconds, locale, 1) })}</span>
            )}
          </span>
        </li>
      ))}
    </ol>
  );
}

/**
 * The road from a recording to a draft lesson, one stage at a time. Once it is all done it is
 * history, and folds away under its name.
 */
export function StageList({ job, children }: { job: Job; children?: ReactNode }) {
  const { t } = useT();
  const working = job.status === "queued" || job.status === "running";
  const title = t("record.bench.stages.title");
  const stages = <Stages job={job} />;

  if (job.status === "completed")
    return (
      <details className="text-sm">
        <summary className="cursor-pointer font-semibold text-muted hover:text-fg">{title}</summary>
        {stages}
      </details>
    );

  return (
    <section aria-labelledby="prep-title">
      <h2 id="prep-title" className="text-base font-semibold">
        {title}
      </h2>
      {working && (
        <div className="mt-3">
          <Meter value={job.progress} label={title} />
          <p className="mt-1.5 text-sm text-muted">{t("record.bench.progress", { n: job.progress })}</p>
        </div>
      )}
      {stages}
      {children && <div className="mt-4">{children}</div>}
    </section>
  );
}
