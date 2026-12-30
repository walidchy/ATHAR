"use client";

import Link from "next/link";
import { useState } from "react";
import { Confirm, Field, Problem, useAsking, useTrouble } from "@/components/form";
import { StandingMark } from "@/components/record/StandingMark";
import { useT } from "@/i18n/client";
import { api, ApiError } from "@/lib/api";
import { PLACE_SIGN, placeHref, type OwnPlace, type PlaceReport } from "@/lib/beside";
import { apart, formatDate } from "@/lib/format";
import { NOTE_MAX } from "@/lib/review";

/**
 * What a reader told the reviewers about a place. It is put aside, or the place is taken off the list: nobody can ask
 * for it then, those who already learn there go on, and it waits among the places to be put back or refused for good.
 */
export function ReportCard({
  report,
  onSettled,
  onGone,
}: {
  report: PlaceReport;
  onSettled: (place: OwnPlace, upheld: boolean) => void;
  /** another reviewer settled it in the meantime */
  onGone: () => void;
}) {
  const { t, locale } = useT();
  const trouble = useTrouble();
  const { asking, ask, close } = useAsking<"dismiss" | "uphold">();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const id = `report-${report.id.slice(0, 8)}`;
  const place = report.opening;
  const date = formatDate(report.created_at, locale);

  const decide = async () => {
    if (busy || !asking) return;
    setBusy(true);
    setFailure("");
    try {
      const done = await api.post<OwnPlace>(`/review/reports/${report.id}/decision`, {
        decision: asking === "uphold" ? "upheld" : "dismissed",
        note: note.trim(),
      });
      close(true);
      onSettled(done, asking === "uphold");
    } catch (error) {
      setBusy(false);
      if (error instanceof ApiError && error.status === 404) onGone();
      else setFailure(trouble(error));
    }
  };

  return (
    <li className="panel p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h3 className="min-w-0 text-xl">
          <Link href={placeHref(place.id)} className="link-name">
            <bdi>{place.maker}</bdi>
          </Link>
        </h3>
        <StandingMark standing={PLACE_SIGN[place.status]} label={t(`beside.place.status.${place.status}`)} />
      </div>
      <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
        <span>{place.craft.name}</span>
        <bdi>{place.city}</bdi>
        <span>{t("review.gestures.account", { name: apart(report.contributor) })}</span>
      </p>
      <p className="mt-4 text-sm text-muted">
        {report.reporter
          ? t("review.reports.told", { date, name: apart(report.reporter) })
          : t("review.reports.nobody", { date })}
      </p>
      <p className="written mt-2 max-w-[68ch] whitespace-pre-line" dir="auto">
        {report.reason}
      </p>

      <div className="mt-5">
        {report.own ? (
          <p className="text-muted">{t("review.reports.own")}</p>
        ) : asking ? (
          <Confirm
            id={`${id}-${asking}`}
            tone={asking === "dismiss" ? "calm" : "warn"}
            title={t(asking === "dismiss" ? "review.reports.dismissTitle" : "review.reports.upholdTitle")}
            body={t(asking === "dismiss" ? "review.reports.dismissBody" : "review.reports.upholdBody")}
            yes={t(asking === "dismiss" ? "review.reports.dismiss" : "review.reports.uphold")}
            no={t("review.crafts.cancel")}
            busy={busy}
            onYes={() => void decide()}
            onNo={() => close()}
          >
            <Field id={`${id}-note`} label={t("review.reports.note")} help={t("review.reports.noteHelp")}>
              <textarea
                id={`${id}-note`}
                className="field"
                rows={2}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                maxLength={NOTE_MAX}
                dir="auto"
                aria-describedby={`${id}-note-help`}
              />
            </Field>
          </Confirm>
        ) : (
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              id={`${id}-dismiss`}
              className="btn btn-ghost btn-sm"
              onClick={() => ask("dismiss", `${id}-dismiss`)}
            >
              {t("review.reports.dismiss")}
            </button>
            <button
              type="button"
              id={`${id}-uphold`}
              className="btn btn-ghost btn-sm"
              onClick={() => ask("uphold", `${id}-uphold`)}
            >
              {t("review.reports.uphold")}
            </button>
          </div>
        )}
      </div>
      <div className="mt-3 empty:hidden">
        <Problem id={`${id}-problem`}>{failure}</Problem>
      </div>
    </li>
  );
}
