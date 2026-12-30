"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Reach } from "@/components/beside/Reach";
import { Confirm, Field, handOver, Problem, useAsking, useTrouble } from "@/components/form";
import { useToast } from "@/components/Providers";
import { StandingMark } from "@/components/record/StandingMark";
import { useT } from "@/i18n/client";
import { api, ApiError } from "@/lib/api";
import { LIMITS, notebookHref, refusalOf, REQUEST_SIGN, together, type PlaceRequest } from "@/lib/beside";
import { apart, formatDate } from "@/lib/format";
import { useServed } from "@/lib/fresh";

/**
 * The requests for a place, as its practitioner reads them: who asks, in their own words, and a yes or a no to give.
 * How to reach a learner shows with the yes, as the practitioner's own contact then shows to that learner.
 */
export function Desk({ requests: served }: { requests: PlaceRequest[] }) {
  const { t } = useT();
  const [requests, setRequests] = useServed(served);
  return (
    <section aria-labelledby="desk-title">
      <h2 id="desk-title" className="text-2xl">
        {t("beside.desk.title")}
      </h2>
      {requests.length === 0 ? (
        <p className="mt-3 max-w-[62ch] text-muted">{t("beside.desk.empty")}</p>
      ) : (
        <ul className="mt-5 divide-y divide-line border-y border-line">
          {requests.map((request) => (
            <RequestRow
              key={request.id}
              request={request}
              onAnswered={(done) => setRequests((all) => all.map((each) => (each.id === done.id ? done : each)))}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function RequestRow({ request, onAnswered }: { request: PlaceRequest; onAnswered: (done: PlaceRequest) => void }) {
  const { t, locale } = useT();
  const trouble = useTrouble();
  const toast = useToast();
  const router = useRouter();
  const { asking, ask, close } = useAsking<"accepted" | "declined">();
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const id = `request-${request.id.slice(0, 8)}`;
  const name = apart(request.learner);
  const day = (value: string | null) => formatDate(value, locale);

  const decide = async () => {
    if (busy || !asking) return;
    setBusy(true);
    setFailure("");
    try {
      const done = await api.post<PlaceRequest>(`/apprenticeships/requests/${request.id}/answer`, {
        decision: asking,
        answer: answer.trim(),
      });
      toast(t(asking === "accepted" ? "beside.desk.accepted" : "beside.desk.declined", { name }));
      // the two answers leave with the question: the name of the row takes the keyboard
      close(true);
      handOver(`${id}-name`);
      onAnswered(done);
      // the places left, at the head of the page
      router.refresh();
    } catch (error) {
      const problem = error instanceof ApiError ? refusalOf(error.detail)?.problem : undefined;
      const known = problem === "settled" || problem === "closed" || problem === "full";
      setFailure(known ? t(`beside.desk.error.${problem}`) : trouble(error));
      // the list is behind the server: the learner took the request back, or it was answered from another window
      if (problem === "settled") router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const when =
    request.status === "sent"
      ? t("beside.desk.asked", { date: day(request.created_at) })
      : request.status === "accepted"
        ? t("beside.desk.since", { date: day(request.decided_at) })
        : request.status === "ended"
          ? t("beside.desk.until", { date: day(request.ended_at) })
          : t("beside.desk.no", { date: day(request.decided_at) });

  return (
    <li className="py-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h3 id={`${id}-name`} tabIndex={-1} className="min-w-0 text-lg outline-none">
          <bdi>{request.learner}</bdi>
        </h3>
        <StandingMark standing={REQUEST_SIGN[request.status]} label={t(`beside.ask.status.${request.status}`)} />
      </div>
      <p className="mt-1 text-sm text-muted">{when}</p>
      <p className="written mt-3 max-w-[68ch] whitespace-pre-line" dir="auto">
        {request.message}
      </p>
      {request.answer && (
        <p className="written mt-3 max-w-[68ch] whitespace-pre-line text-muted" dir="auto">
          {t("beside.desk.answered", { answer: request.answer })}
        </p>
      )}
      {request.reach && (
        <p className="mt-3 font-medium">
          {t("beside.desk.reach")} <Reach text={request.reach} />
        </p>
      )}

      {request.status === "sent" && (
        <div className="mt-4">
          {asking ? (
            <Confirm
              id={`${id}-${asking}`}
              tone={asking === "accepted" ? "calm" : "warn"}
              title={t(asking === "accepted" ? "beside.desk.acceptTitle" : "beside.desk.declineTitle", { name })}
              body={t(asking === "accepted" ? "beside.desk.acceptBody" : "beside.desk.declineBody")}
              yes={t(asking === "accepted" ? "beside.desk.accept" : "beside.desk.decline")}
              no={t("beside.desk.cancel")}
              busy={busy}
              onYes={() => void decide()}
              onNo={() => close()}
            >
              <Field id={`${id}-answer`} label={t("beside.desk.answer")} help={t("beside.desk.answerHelp")}>
                <textarea
                  id={`${id}-answer`}
                  className="field"
                  rows={2}
                  value={answer}
                  onChange={(event) => setAnswer(event.target.value)}
                  maxLength={LIMITS.answer.max}
                  dir="auto"
                  aria-describedby={`${id}-answer-help`}
                />
              </Field>
            </Confirm>
          ) : (
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                id={`${id}-yes`}
                className="btn btn-env btn-sm"
                onClick={() => ask("accepted", `${id}-yes`)}
              >
                {t("beside.desk.accept")}
              </button>
              <button
                type="button"
                id={`${id}-no`}
                className="btn btn-ghost btn-sm"
                onClick={() => ask("declined", `${id}-no`)}
              >
                {t("beside.desk.decline")}
              </button>
            </div>
          )}
        </div>
      )}
      {together(request.status) && (
        <p className="mt-4">
          <Link href={notebookHref(request.id)} className="btn btn-ghost btn-sm">
            {t("beside.ask.notebook")}
          </Link>
        </p>
      )}
      <div className="mt-3 empty:hidden">
        <Problem id={`${id}-problem`}>{failure}</Problem>
      </div>
    </li>
  );
}
