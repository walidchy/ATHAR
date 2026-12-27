"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import { Problem, useTrouble } from "@/components/form";
import { useT } from "@/i18n/client";
import { api, ApiError } from "@/lib/api";
import type { Recording } from "@/lib/contribute";

/** What the server can check by itself before a person decides, and the button that hands the lesson to a reviewer. */
export function SendPanel({
  recording,
  canSend,
  onAllow,
  onSent,
  onConflict,
}: {
  recording: Recording;
  /** the lesson is a draft, or came back with a note */
  canSend: boolean;
  /** opens the question that allows publication; absent for a reader who is not the holder */
  onAllow?: () => void;
  onSent: (next: Recording) => void;
  onConflict: () => void;
}) {
  const { t, tx } = useT();
  const trouble = useTrouble();
  const [problems, setProblems] = useState<string[]>([]);
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  // nothing goes to a reviewer that its holder did not allow to be published
  const refused = recording.rights !== null && !recording.rights.allow_publication;

  // what the server answered last time, less what has been put right since
  const holds: Record<string, boolean> = {
    no_draft: recording.course === null,
    no_steps: recording.steps.length === 0,
    transcript_not_checked: !recording.transcript?.is_verified,
  };
  const left = problems.filter((problem) => holds[problem] ?? true);

  const send = async () => {
    if (busy) return;
    setBusy(true);
    setProblems([]);
    setFailure("");
    try {
      onSent(await api.post<Recording>(`/contributions/${recording.id}/submit`));
    } catch (error) {
      const found =
        error instanceof ApiError && error.status === 409
          ? ((error.detail as { problems?: string[] } | null)?.problems ?? [])
          : [];
      if (found.includes("already_sent")) onConflict();
      else if (found.length) setProblems(found);
      else setFailure(trouble(error));
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="ready-title" className="border-t border-line py-8">
      <h2 id="ready-title" className="text-2xl">
        {t("record.bench.ready.title")}
      </h2>
      <ul className="mt-4 space-y-2">
        {recording.readiness.map((check) => (
          <li key={check.id} className="flex items-start gap-2.5">
            {check.ok ? (
              <Check size={18} aria-hidden="true" className="mt-1 shrink-0 text-[var(--ok)]" />
            ) : (
              <X size={18} aria-hidden="true" className="mt-1 shrink-0 text-[var(--warn)]" />
            )}
            <span>
              {tx(`record.bench.ready.${check.id}`, check.id)}
              <span className="sr-only">
                {" "}
                ({t(check.ok ? "record.bench.ready.done" : "record.bench.ready.missing")})
              </span>
            </span>
          </li>
        ))}
      </ul>
      {canSend && (
        <div className="mt-7">
          <h3 className="text-lg">{t("record.bench.send.title")}</h3>
          <p className="mt-1 max-w-[62ch] text-muted">{t("record.bench.send.body")}</p>
          {refused ? (
            <>
              <p className="mt-3 font-medium">{t("record.bench.send.problems.publication_not_allowed")}</p>
              {onAllow && (
                <button type="button" className="btn btn-env mt-4" onClick={onAllow}>
                  {t("record.bench.send.allow")}
                </button>
              )}
            </>
          ) : (
            <>
              <div className="mt-4 space-y-2">
                <div
                  id="send-problem"
                  role="alert"
                  className={
                    left.length
                      ? "border-s-4 border-[var(--warn)] bg-[color-mix(in_srgb,var(--warn)_9%,transparent)] px-3 py-2 text-sm font-medium"
                      : "hidden"
                  }
                >
                  {left.length > 0 && (
                    <ul className="space-y-1">
                      {left.map((problem) => (
                        <li key={problem}>{tx(`record.bench.send.problems.${problem}`, problem)}</li>
                      ))}
                    </ul>
                  )}
                </div>
                <Problem id="send-failure">{failure}</Problem>
              </div>
              <button type="button" className="btn btn-env mt-4" aria-disabled={busy} onClick={() => void send()}>
                {t("record.bench.send.button")}
              </button>
            </>
          )}
        </div>
      )}
    </section>
  );
}
