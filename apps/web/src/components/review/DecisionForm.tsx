"use client";

import { useState } from "react";
import { Confirm, Field, Problem, Tick, useAsking, useTrouble } from "@/components/form";
import { Sign } from "@/components/Sign";
import { useT } from "@/i18n/client";
import { api, ApiError } from "@/lib/api";
import {
  blockers,
  checkDecision,
  decisionBody,
  NOTE_MAX,
  NOTE_MIN,
  refusal,
  type Decision,
  type ReviewLesson,
} from "@/lib/review";

/**
 * The reviewer's answer: the points they checked by hand, a note for the author, and one of
 * three decisions. Publishing is not offered while a program's check fails.
 */
export function DecisionForm({
  lesson,
  onDecided,
  onBehind,
}: {
  lesson: ReviewLesson;
  onDecided: (decision: Decision, version: number | null) => void;
  /** the server refused because the page was behind it; `gone` when the lesson is no longer waiting at all */
  onBehind: (gone: boolean) => Promise<void>;
}) {
  const { t, tx } = useT();
  const trouble = useTrouble();
  const { asking, ask, close } = useAsking<"refuse">();
  const points = lesson.checklist;
  const [ticked, setTicked] = useState<Record<string, boolean>>({});
  const [notes, setNotes] = useState("");
  /** the decision that was last asked for: its missing pieces are the ones shown */
  const [tried, setTried] = useState<Decision | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  const stops = blockers(lesson);
  // a sentence about something missing leaves as soon as it is no longer missing
  const unticked = tried === "approved" && points.some((point) => !ticked[point]);
  const unsaid = tried !== null && tried !== "approved" && notes.trim().length < NOTE_MIN;

  const send = async (decision: Decision) => {
    if (busy) return;
    setBusy(true);
    setFailure("");
    try {
      const done = await api.post<{ version: number | null }>(
        `/review/courses/${lesson.id}/decision`,
        decisionBody(decision, points, ticked, notes),
      );
      onDecided(decision, done.version);
    } catch (error) {
      setBusy(false);
      close();
      if (error instanceof ApiError && error.status === 409) await onBehind(refusal(error.detail) === null);
      else setFailure(trouble(error, { 403: t("review.desk.yours") }));
    }
  };

  const decide = (decision: Decision) => {
    setTried(decision);
    setFailure("");
    const problems = checkDecision(decision, lesson, points, ticked, notes);
    if (problems.includes("unchecked")) {
      document.getElementById(`point-${points.find((point) => !ticked[point])}`)?.focus();
      return;
    }
    if (problems.includes("notes")) {
      document.getElementById("review-notes")?.focus();
      return;
    }
    if (problems.length > 0) return;
    // refusing closes the lesson for good: it is asked once more
    if (decision === "rejected") ask("refuse", "decide-refuse");
    else void send(decision);
  };

  return (
    <section aria-labelledby="decide-title" className="border-t border-line py-8">
      <h2 id="decide-title" className="text-2xl">
        {t("review.desk.decide.title")}
      </h2>
      <p className="mt-2 max-w-[62ch] text-muted">{t("review.desk.decide.lead")}</p>

      <fieldset className="mt-5 max-w-[44rem]" aria-describedby={unticked ? "points-error" : undefined}>
        <legend className="label">{t("review.desk.decide.points")}</legend>
        <div className="space-y-3">
          {points.map((point) => (
            <Tick
              key={point}
              id={`point-${point}`}
              checked={Boolean(ticked[point])}
              onChange={(on) => setTicked((now) => ({ ...now, [point]: on }))}
              label={tx(`review.desk.decide.${point}`, point)}
              help={tx(`review.desk.decide.${point}Help`, "") || undefined}
              invalid={unticked && !ticked[point]}
            />
          ))}
        </div>
        {unticked && (
          <p id="points-error" className="mt-2 text-sm font-medium text-warn">
            {t("review.desk.decide.unchecked")}
          </p>
        )}
      </fieldset>

      <div className="mt-6 max-w-[44rem]">
        <Field
          id="review-notes"
          label={t("review.desk.decide.notes")}
          help={t("review.desk.decide.notesHelp")}
          error={unsaid ? t("review.desk.decide.notesNeeded") : undefined}
        >
          <textarea
            id="review-notes"
            className="field"
            rows={4}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            maxLength={NOTE_MAX}
            dir="auto"
            aria-invalid={unsaid ? true : undefined}
            aria-describedby={unsaid ? "review-notes-error" : "review-notes-help"}
          />
        </Field>
      </div>

      {stops.length > 0 && (
        <div id="decide-stops" role="note" className="notice notice-warn mt-6 max-w-[44rem]">
          <Sign tone="warn" className="notice-sign" />
          <div className="min-w-0">
            <p className="font-semibold">{t("review.desk.decide.blocked")}</p>
            <ul className="mt-1 list-disc ps-5 text-ui">
              {stops.map((stop) => (
                <li key={stop}>{tx(`review.desk.stops.${stop}`, stop)}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <div className="mt-6">
        {asking === "refuse" ? (
          <Confirm
            id="refuse"
            title={t("review.desk.decide.refuseTitle")}
            body={t("review.desk.decide.refuseBody")}
            yes={t("review.desk.decide.refuse")}
            no={t("review.desk.decide.keep")}
            busy={busy}
            onYes={() => void send("rejected")}
            onNo={() => close()}
          />
        ) : (
          <div className="flex flex-wrap gap-3">
            {stops.length === 0 && (
              <button
                type="button"
                id="decide-publish"
                className="btn btn-env"
                aria-disabled={busy}
                onClick={() => decide("approved")}
              >
                {t("review.desk.decide.publish")}
              </button>
            )}
            <button
              type="button"
              id="decide-back"
              className="btn btn-ghost"
              aria-disabled={busy}
              onClick={() => decide("changes_requested")}
            >
              {t("review.desk.decide.back")}
            </button>
            <button
              type="button"
              id="decide-refuse"
              className="btn btn-ghost"
              aria-disabled={busy}
              onClick={() => decide("rejected")}
            >
              {t("review.desk.decide.refuse")}
            </button>
          </div>
        )}
      </div>
      <div className="mt-4 max-w-[44rem]">
        <Problem id="decide-problem">{failure}</Problem>
      </div>
    </section>
  );
}
