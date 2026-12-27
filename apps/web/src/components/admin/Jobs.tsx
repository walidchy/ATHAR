"use client";

import { useEffect, useState } from "react";
import { Ban, Check, Hourglass, TriangleAlert, type LucideIcon } from "lucide-react";
import { handOver, Problem, useTrouble } from "@/components/form";
import { Star } from "@/components/Logo";
import { useToast } from "@/components/Providers";
import { Stages } from "@/components/record/StageList";
import { Meter } from "@/components/ui";
import { useT } from "@/i18n/client";
import { isLive, jobMoves, type JobRow } from "@/lib/admin";
import { api, ApiError, useApi } from "@/lib/api";
import { formatDate } from "@/lib/format";

/**
 * How often the list is read again, in milliseconds: closely while a preparation is under way,
 * and now and then otherwise, so that one started elsewhere shows up without reloading the page.
 */
const EVERY = { live: 4000, idle: 20000 };

const SIGN: Record<Exclude<JobRow["status"], "running">, LucideIcon> = {
  queued: Hourglass,
  completed: Check,
  failed: TriangleAlert,
  cancelled: Ban,
};
const TONE: Partial<Record<JobRow["status"], string>> = { completed: "var(--ok)", failed: "var(--warn)" };

/** The last preparations, read again by themselves while one is running. One can be stopped or run again. */
export function Jobs({ initial }: { initial: JobRow[] }) {
  const { t, tx, locale } = useT();
  const toast = useToast();
  const trouble = useTrouble();
  const { data, error, reload } = useApi<JobRow[]>("/admin/jobs", initial);
  const jobs = data ?? initial;
  const live = jobs.some(isLive);
  useEffect(() => {
    const tick = setInterval(
      () => {
        // a tab nobody is looking at asks for nothing
        if (document.visibilityState === "visible") void reload();
      },
      live ? EVERY.live : EVERY.idle,
    );
    return () => clearInterval(tick);
  }, [live, reload]);

  const [busy, setBusy] = useState("");
  const [failure, setFailure] = useState<{ at: string; text: string } | null>(null);

  const move = async (job: JobRow, what: "cancel" | "retry") => {
    if (busy) return;
    const button = `${what}-${job.id}`;
    setBusy(button);
    setFailure(null);
    try {
      await api.post(`/admin/jobs/${job.id}/${what}`);
      await reload();
      toast(t(what === "cancel" ? "admin.jobs.stopped" : "admin.jobs.relaunched", { title: job.source_title }));
    } catch (error) {
      if (error instanceof ApiError && (error.status === 404 || error.status === 409)) {
        toast(t("admin.jobs.behind"), "warn");
        await reload();
      } else setFailure({ at: job.id, text: trouble(error) });
    } finally {
      setBusy("");
      // the button that was pressed is gone once the preparation has moved on: its row takes the keyboard
      handOver(button, `job-${job.id}`);
    }
  };

  // the list could not be read again: what is below is what was true a moment ago
  const unread = error && (
    <div className="mb-4 max-w-[34rem]">
      <Problem id="jobs-problem">{trouble(error)}</Problem>
    </div>
  );

  if (jobs.length === 0)
    return (
      <div className="pt-8">
        {unread}
        <p className="text-muted">{t("admin.jobs.none")}</p>
      </div>
    );

  return (
    <div className="pt-8">
      {unread}
      {live && (
        <p role="status" className="text-sm text-muted">
          {t("admin.jobs.live")}
        </p>
      )}
      <ul className="mt-3 divide-y divide-[var(--line)] border-y border-line">
        {jobs.map((job) => {
          const moves = jobMoves(job);
          const Sign = job.status === "running" ? null : SIGN[job.status];
          return (
            <li key={job.id} className="py-5">
              <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
                <p id={`job-${job.id}`} tabIndex={-1} className="min-w-0 text-lg font-semibold leading-snug">
                  <bdi>{job.source_title}</bdi>
                </p>
                <span className="chip" style={{ borderColor: TONE[job.status], color: TONE[job.status] }}>
                  {Sign ? (
                    <Sign size={13} aria-hidden="true" />
                  ) : (
                    <Star size={13} className="animate-spin [animation-duration:1.6s]" />
                  )}
                  {t(`admin.jobs.status.${job.status}`)}
                </span>
              </div>
              <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                <span>{t("admin.jobs.started", { date: formatDate(job.created_at, locale, true) })}</span>
                {job.finished_at && (
                  <span>{t("admin.jobs.ended", { date: formatDate(job.finished_at, locale, true) })}</span>
                )}
                {job.attempts > 1 && <span>{t("admin.jobs.attempts", { n: job.attempts })}</span>}
              </p>

              {isLive(job) && (
                <div className="mt-3 max-w-[34rem]">
                  <Meter value={job.progress} label={t(`admin.jobs.status.${job.status}`)} />
                  <p className="mt-1.5 flex flex-wrap gap-x-4 text-sm text-muted">
                    <span>{t("record.bench.progress", { n: job.progress })}</span>
                    {job.cancel_requested && <span>{t("record.bench.stopping")}</span>}
                  </p>
                </div>
              )}
              {job.status === "failed" && (
                <div className="mt-3 max-w-[46rem]">
                  <p className="font-medium">
                    {tx(`record.bench.errors.${job.error_code}`, t("record.bench.errors.internal"))}
                  </p>
                  {job.error && (
                    <p className="mt-1 break-words text-sm text-muted">
                      <bdi dir="ltr">{job.error}</bdi>
                    </p>
                  )}
                </div>
              )}

              <details className="mt-3 max-w-[34rem] text-sm" open={isLive(job) || undefined}>
                <summary className="cursor-pointer py-0.5 font-semibold text-muted hover:text-fg">
                  {t("admin.jobs.showStages")}
                </summary>
                <Stages job={job} />
              </details>

              {(moves.stop || moves.again) && (
                <div className="mt-4 flex flex-wrap gap-3">
                  {moves.stop && (
                    <button
                      type="button"
                      id={`cancel-${job.id}`}
                      className="btn btn-ghost btn-sm"
                      aria-disabled={busy === `cancel-${job.id}` || undefined}
                      aria-label={t("admin.jobs.stopOf", { title: job.source_title })}
                      onClick={() => void move(job, "cancel")}
                    >
                      {t("admin.jobs.stop")}
                    </button>
                  )}
                  {moves.again && (
                    <button
                      type="button"
                      id={`retry-${job.id}`}
                      className="btn btn-env btn-sm"
                      aria-disabled={busy === `retry-${job.id}` || undefined}
                      aria-label={t("admin.jobs.againOf", { title: job.source_title })}
                      onClick={() => void move(job, "retry")}
                    >
                      {t("admin.jobs.again")}
                    </button>
                  )}
                </div>
              )}
              {failure?.at === job.id && (
                <div className="mt-3 max-w-[34rem]">
                  <Problem id={`job-problem-${job.id}`}>{failure.text}</Problem>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
