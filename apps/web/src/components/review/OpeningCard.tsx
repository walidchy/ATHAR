"use client";

import { useState } from "react";
import { PlaceFacts } from "@/components/beside/PlaceFacts";
import { Reach } from "@/components/beside/Reach";
import { Confirm, Field, Problem, useAsking, useTrouble } from "@/components/form";
import { envVars, Notice } from "@/components/ui";
import { useT } from "@/i18n/client";
import { api, ApiError } from "@/lib/api";
import type { OwnPlace, WaitingPlace } from "@/lib/beside";
import { apart, formatDate } from "@/lib/format";
import { tongue } from "@/lib/learn";
import { NOTE_MAX } from "@/lib/review";

/**
 * A place somebody opened, as learners would read it, with what only reviewers see: the account it came from and how
 * its practitioner is reached. A place taken off the list after a report waits here too, to be put back or refused.
 */
export function OpeningCard({
  place,
  onSettled,
  onGone,
}: {
  place: WaitingPlace;
  onSettled: (done: OwnPlace) => void;
  /** it was decided, closed or deleted in the meantime: the list is behind the server */
  onGone: () => void;
}) {
  const { t, locale } = useT();
  const trouble = useTrouble();
  const { asking, ask, close } = useAsking<"accept" | "decline">();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const id = `opening-${place.id.slice(0, 8)}`;
  const said = tongue(place.language, locale);

  const decide = async () => {
    if (busy || !asking) return;
    setBusy(true);
    setFailure("");
    try {
      const done = await api.post<OwnPlace>(`/review/openings/${place.id}/decision`, {
        decision: asking === "accept" ? "approved" : "declined",
        note: note.trim(),
      });
      close(true);
      onSettled(done);
    } catch (error) {
      setBusy(false);
      if (error instanceof ApiError && error.status === 404) onGone();
      else setFailure(trouble(error));
    }
  };

  return (
    <li className="env panel p-5" style={envVars(place.environment)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h3 className="min-w-0 text-xl">
          <bdi>{place.maker}</bdi>
        </h3>
        <p className="text-sm text-muted">
          {t("review.places.opened", { date: formatDate(place.created_at, locale) })}
        </p>
      </div>
      <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
        <span className="font-semibold text-envtext">{place.craft.name}</span>
        <bdi>{place.city}</bdi>
        <span>{t("review.gestures.account", { name: apart(place.contributor) })}</span>
      </p>
      {place.status === "suspended" && (
        <div className="mt-4 max-w-[44rem]">
          <Notice tone="warn" title={t("review.places.suspended", { date: formatDate(place.decided_at, locale) })}>
            {place.review_note && (
              <p className="written whitespace-pre-line" dir="auto">
                {place.review_note}
              </p>
            )}
          </Notice>
        </div>
      )}

      <dl className="mt-4 max-w-[68ch] space-y-3">
        <div>
          <dt className="text-sm font-semibold">{t("beside.place.teaches")}</dt>
          <dd className="mt-1 whitespace-pre-line" {...said}>
            {place.teaches}
          </dd>
        </div>
        {place.asks && (
          <div>
            <dt className="text-sm font-semibold">{t("beside.place.asks")}</dt>
            <dd className="mt-1 whitespace-pre-line" {...said}>
              {place.asks}
            </dd>
          </div>
        )}
        {place.pay_note && (
          <div>
            <dt className="text-sm font-semibold">{t("beside.place.money")}</dt>
            <dd className="mt-1 whitespace-pre-line" {...said}>
              {place.pay_note}
            </dd>
          </div>
        )}
      </dl>
      <PlaceFacts place={place} t={t} locale={locale} className="mt-4" />
      <p className="mt-3 text-sm">
        {t("review.places.contact")} <Reach text={place.contact} />
      </p>
      {place.is_sample && (
        <div className="mt-4 max-w-[44rem]">
          <Notice>{t("review.places.sample")}</Notice>
        </div>
      )}

      <div className="mt-5">
        {place.own ? (
          <p className="text-muted">{t("review.places.own")}</p>
        ) : asking ? (
          <Confirm
            id={`${id}-${asking}`}
            tone={asking === "accept" ? "calm" : "warn"}
            title={t(asking === "accept" ? "review.places.acceptTitle" : "review.places.declineTitle")}
            body={t(asking === "accept" ? "review.places.acceptBody" : "review.places.declineBody")}
            yes={t(asking === "accept" ? "review.places.accept" : "review.places.decline")}
            no={t("review.crafts.cancel")}
            busy={busy}
            onYes={() => void decide()}
            onNo={() => close()}
          >
            <Field id={`${id}-note`} label={t("review.places.note")} help={t("review.places.noteHelp")}>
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
              id={`${id}-accept`}
              className="btn btn-env btn-sm"
              onClick={() => ask("accept", `${id}-accept`)}
            >
              {t("review.places.accept")}
            </button>
            <button
              type="button"
              id={`${id}-decline`}
              className="btn btn-ghost btn-sm"
              onClick={() => ask("decline", `${id}-decline`)}
            >
              {t("review.places.decline")}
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
