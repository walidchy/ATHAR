"use client";

import { useEffect, useRef, useState } from "react";
import { Confirm, Problem, useTrouble } from "@/components/form";
import { useT } from "@/i18n/client";
import { api, ApiError } from "@/lib/api";
import type { Allowable, Recording } from "@/lib/contribute";
import { apart, formatDate, ltr } from "@/lib/format";

/**
 * What the holder of the rights allowed. What they held back when sending, they can allow once
 * they have seen what ATHAR makes of the recording: they alone, in the words of the statement
 * they made, asked a second time in place. Taking something back is a withdrawal, further down.
 */
export function RightsPanel({
  recording,
  withdrawn,
  asking,
  onAsk,
  onAllowed,
  onConflict,
}: {
  recording: Recording;
  withdrawn: boolean;
  /** the permission being asked about, wherever on the page the question was raised */
  asking: Allowable | null;
  onAsk: (what: Allowable | null) => void;
  onAllowed: (next: Recording, what: Allowable) => void;
  onConflict: () => void;
}) {
  const { t, locale } = useT();
  const trouble = useTrouble();
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const rights = recording.rights;

  // The question can be raised from elsewhere on the page, so this panel cannot know which button
  // asked: when it closes, the keyboard goes to the button of that permission here, or to the
  // heading once a yes has taken the button away.
  const last = useRef<Allowable | null>(null);
  useEffect(() => {
    if (!asking && last.current)
      (document.getElementById(`allow-${last.current}`) ?? document.getElementById("rights-title"))?.focus();
    last.current = asking;
  }, [asking]);

  if (!rights) return null;
  const mine = rights.is_yours && !withdrawn;
  // a lesson that may not be drafted cannot be published either: one question at a time
  const open = (what: Allowable) => what === "processing" || rights.allow_processing;
  const rows = [
    ["processing", rights.allow_processing],
    ["publication", rights.allow_publication],
    ["training", rights.allow_training],
  ] as const;

  const confirm = async () => {
    if (busy || !asking) return;
    setBusy(true);
    setFailure("");
    try {
      onAllowed(await api.post<Recording>(`/contributions/${recording.id}/allow`, { what: asking }), asking);
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) onConflict();
      else setFailure(trouble(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="rights-title" className="border-t border-line py-8">
      <h2 id="rights-title" tabIndex={-1} className="text-2xl">
        {t(rights.is_yours ? "record.bench.rights.title" : "record.bench.rights.titleOther")}
      </h2>
      <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-muted">
        <span>{t("record.bench.rights.holder", { name: apart(rights.holder_name) })}</span>
        <span>{t("record.bench.rights.stated", { date: formatDate(rights.declared_at, locale) })}</span>
        <span>{t("record.bench.rights.licence", { license: ltr(rights.license) })}</span>
      </p>
      <dl className="mt-4 grid max-w-[36rem] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-2">
        {rows.map(([what, allowed]) => (
          <div key={what} className="contents">
            <dt>{t(`record.bench.rights.${what}`)}</dt>
            <dd className="flex min-h-9 flex-wrap items-center gap-x-4 gap-y-1">
              <span className={allowed ? "font-semibold" : "text-muted"}>
                {t(allowed ? "record.bench.rights.yes" : "record.bench.rights.no")}
              </span>
              {mine && !allowed && !asking && what !== "training" && open(what) && (
                <button
                  type="button"
                  id={`allow-${what}`}
                  className="btn btn-ghost btn-sm"
                  aria-label={`${t("record.bench.rights.allow")}: ${t(`record.bench.rights.${what}`)}`}
                  onClick={() => {
                    setFailure("");
                    onAsk(what);
                  }}
                >
                  {t("record.bench.rights.allow")}
                </button>
              )}
            </dd>
          </div>
        ))}
      </dl>
      {asking && (
        <div className="mt-5">
          <Confirm
            id="allow"
            tone="calm"
            // the sentence agreed to is the one of the statement made when the recording was sent
            title={t(`record.create.rights.${asking}`)}
            body={t(`record.bench.rights.then.${asking}`)}
            yes={t("record.bench.rights.allowYes")}
            no={t("record.bench.rights.later")}
            busy={busy}
            onYes={() => void confirm()}
            onNo={() => onAsk(null)}
          />
        </div>
      )}
      <div className="mt-4">
        <Problem id="rights-problem">{failure}</Problem>
      </div>
    </section>
  );
}
