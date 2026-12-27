"use client";

import { useState } from "react";
import { Confirm, Field, Problem, useAsking, useTrouble } from "@/components/form";
import { Notice } from "@/components/ui";
import { useT } from "@/i18n/client";
import { api, ApiError } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { isWebAddress, NOTE_MAX, shownAddress, type Nomination } from "@/lib/review";

export interface Settled {
  id: string;
  name: string;
  /** the page of the craft, when it was put on the wall */
  slug: string | null;
}

/**
 * A craft someone named, with what they wrote about it, and the reviewer's answer asked in place.
 * Accepting needs the family of the craft: nothing else about it is claimed.
 */
export function NominationCard({
  nomination,
  families,
  onSettled,
  onGone,
}: {
  nomination: Nomination;
  families: string[];
  onSettled: (done: Settled) => void;
  /** someone else answered first: the list is behind the server */
  onGone: () => void;
}) {
  const { t, tx, locale } = useT();
  const trouble = useTrouble();
  const { asking, ask, close } = useAsking<"accept" | "decline">();
  const [family, setFamily] = useState("");
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const id = `craft-${nomination.id.slice(0, 8)}`;
  const missing = tried && !family;

  const decide = async () => {
    if (busy || !asking) return;
    if (asking === "accept" && !family) {
      setTried(true);
      document.getElementById(`${id}-family`)?.focus();
      return;
    }
    setBusy(true);
    setFailure("");
    try {
      const done = await api.post<{ craft_slug: string | null }>(`/review/nominations/${nomination.id}/decision`, {
        decision: asking === "accept" ? "accepted" : "declined",
        note: note.trim(),
        ...(asking === "accept" ? { family } : {}),
      });
      close(true);
      onSettled({ id: nomination.id, name: nomination.name, slug: done.craft_slug });
    } catch (error) {
      setBusy(false);
      if (error instanceof ApiError && error.status === 404) onGone();
      else setFailure(trouble(error));
    }
  };

  const noteField = (
    <Field id={`${id}-note`} label={t("review.crafts.note")} help={t("review.crafts.noteHelp")}>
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
  );

  return (
    <li className="panel p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h3 className="min-w-0 text-xl">
          <bdi lang={nomination.language}>{nomination.name}</bdi>
        </h3>
        <p className="text-sm text-muted">
          {t("review.crafts.named", { date: formatDate(nomination.created_at, locale) })}
        </p>
      </div>
      <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
        {nomination.place && (
          <span>
            <bdi lang={nomination.language}>{nomination.place}</bdi>
          </span>
        )}
        <span>{tx(`review.crafts.relation.${nomination.relation}`, nomination.relation)}</span>
        <span>
          {t("review.crafts.written", {
            language: tx(`review.crafts.language.${nomination.language}`, nomination.language.toUpperCase()),
          })}
        </span>
      </p>
      <p className="mt-3 max-w-[68ch] whitespace-pre-line" lang={nomination.language} dir="auto">
        {nomination.description}
      </p>
      {nomination.evidence_url && (
        <p className="mt-3 text-sm">
          <span className="text-muted">{t("review.crafts.points")}</span>{" "}
          {isWebAddress(nomination.evidence_url) ? (
            <a
              href={nomination.evidence_url.trim()}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="font-semibold underline underline-offset-4"
            >
              <bdi dir="ltr">{shownAddress(nomination.evidence_url.trim())}</bdi>
              <span className="sr-only"> ({t("review.crafts.newTab")})</span>
            </a>
          ) : (
            <bdi>{nomination.evidence_url}</bdi>
          )}
        </p>
      )}
      {nomination.has_recording && (
        <div className="mt-4 max-w-[44rem]">
          <Notice>{t("review.crafts.recording")}</Notice>
        </div>
      )}

      <div className="mt-5">
        {asking === "accept" ? (
          <Confirm
            id={`${id}-accept`}
            tone="calm"
            title={t("review.crafts.acceptTitle", { name: nomination.name })}
            yes={t("review.crafts.accept")}
            no={t("review.crafts.cancel")}
            busy={busy}
            first={`${id}-family`}
            onYes={() => void decide()}
            onNo={() => close()}
          >
            <div className="space-y-4">
              <Field
                id={`${id}-family`}
                label={t("review.crafts.family")}
                help={t("review.crafts.familyHelp")}
                error={missing ? t("review.crafts.familyNeeded") : undefined}
              >
                <select
                  id={`${id}-family`}
                  className="field"
                  value={family}
                  onChange={(event) => setFamily(event.target.value)}
                  aria-invalid={missing ? true : undefined}
                  aria-describedby={missing ? `${id}-family-error` : `${id}-family-help`}
                >
                  <option value="">{t("review.crafts.chooseFamily")}</option>
                  {families.map((one) => (
                    <option key={one} value={one}>
                      {tx(`family.${one}`, one)}
                    </option>
                  ))}
                </select>
              </Field>
              {noteField}
            </div>
          </Confirm>
        ) : asking === "decline" ? (
          <Confirm
            id={`${id}-decline`}
            title={t("review.crafts.declineTitle", { name: nomination.name })}
            body={t("review.crafts.declineBody")}
            yes={t("review.crafts.decline")}
            no={t("review.crafts.cancel")}
            busy={busy}
            onYes={() => void decide()}
            onNo={() => close()}
          >
            {noteField}
          </Confirm>
        ) : (
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              id={`${id}-accept`}
              className="btn btn-env btn-sm"
              onClick={() => ask("accept", `${id}-accept`)}
            >
              {t("review.crafts.accept")}
            </button>
            <button
              type="button"
              id={`${id}-decline`}
              className="btn btn-ghost btn-sm"
              onClick={() => ask("decline", `${id}-decline`)}
            >
              {t("review.crafts.decline")}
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
