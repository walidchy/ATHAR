"use client";

import { useState } from "react";
import { Confirm, Field, Problem, useAsking, useTrouble } from "@/components/form";
import { GestureFrieze } from "@/components/studio/GestureFrieze";
import { Notice } from "@/components/ui";
import { useT } from "@/i18n/client";
import { api, ApiError } from "@/lib/api";
import { apart, formatDate, number } from "@/lib/format";
import { WAY, type GivenGesture, type WaitingGesture } from "@/lib/give";
import { NOTE_MAX } from "@/lib/review";

const MARGIN = 0.04;

/** The line a hand followed, in a box of its own size. */
function PathLine({ path, label }: { path: [number, number][]; label: string }) {
  const [xs, ys] = [path.map(([x]) => x), path.map(([, y]) => y)];
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  const [wide, high] = [Math.max(...xs) - left, Math.max(...ys) - top];
  return (
    <svg
      viewBox={`${left - MARGIN} ${top - MARGIN} ${wide + 2 * MARGIN} ${high + 2 * MARGIN}`}
      role="img"
      aria-label={label}
      className="h-44 w-full border border-line bg-bg"
    >
      <polyline
        points={path.map(([x, y]) => `${x},${y}`).join(" ")}
        fill="none"
        stroke="var(--color-envtext)"
        strokeWidth="1.5"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/**
 * A gesture someone gave, as much of it as there is to see: the line the hand followed, its movements laid as a
 * frieze, and their own words. The reviewer answers in place, and what they write goes to the person who gave it.
 */
export function GestureCard({
  gesture,
  onSettled,
  onGone,
}: {
  gesture: WaitingGesture;
  onSettled: (done: GivenGesture) => void;
  /** it was decided or taken back in the meantime: the list is behind the server */
  onGone: () => void;
}) {
  const { t, locale } = useT();
  const trouble = useTrouble();
  const { asking, ask, close } = useAsking<"accept" | "decline">();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const id = `gesture-${gesture.id.slice(0, 8)}`;

  const decide = async () => {
    if (busy || !asking) return;
    setBusy(true);
    setFailure("");
    try {
      const done = await api.post<GivenGesture>(`/review/gestures/${gesture.id}/decision`, {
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

  const noteField = (
    <Field id={`${id}-note`} label={t("review.gestures.note")} help={t("review.gestures.noteHelp")}>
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
          <bdi lang={gesture.language}>{gesture.title}</bdi>
        </h3>
        <p className="text-sm text-muted">
          {t("review.gestures.given", { date: formatDate(gesture.created_at, locale) })}
        </p>
      </div>
      <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
        <span>{gesture.workshop_title}</span>
        <span>{t(`studio.given.counts.${gesture.counts}`)}</span>
        <span>{t("review.gestures.account", { name: apart(gesture.contributor) })}</span>
        <span>
          {gesture.maker ? t("review.gestures.shown", { name: apart(gesture.maker) }) : t("review.gestures.unnamed")}
        </span>
      </p>
      {gesture.note && (
        <p className="written mt-3 max-w-[68ch] whitespace-pre-line" lang={gesture.language} dir="auto">
          {gesture.note}
        </p>
      )}

      <div className="mt-4 grid items-start gap-x-8 gap-y-4 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
        <PathLine path={gesture.path} label={t("review.gestures.path")} />
        <div>
          <div dir="ltr">
            <GestureFrieze
              strokes={gesture.strokes}
              asked={{ way: WAY[gesture.counts], counts: gesture.counts, count: gesture.strokes.length }}
            />
          </div>
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums text-muted">
            <span>{t("studio.given.movements", { n: gesture.count })}</span>
            {gesture.beat !== null && (
              <span>{t("studio.gesture.pace", { n: number(60_000 / gesture.beat, locale) })}</span>
            )}
            {gesture.length !== null && (
              <span>
                {t(gesture.counts === "turn" ? "studio.gesture.radius" : "studio.gesture.length", {
                  n: number(gesture.length, locale, 1),
                })}
              </span>
            )}
          </p>
        </div>
      </div>
      {gesture.is_sample && (
        <div className="mt-4 max-w-[44rem]">
          <Notice>{t("review.gestures.sample")}</Notice>
        </div>
      )}

      <div className="mt-5">
        {gesture.own ? (
          <p className="text-muted">{t("review.gestures.own")}</p>
        ) : asking ? (
          <Confirm
            id={`${id}-${asking}`}
            tone={asking === "accept" ? "calm" : "warn"}
            title={t(asking === "accept" ? "review.gestures.acceptTitle" : "review.gestures.declineTitle")}
            body={t(asking === "accept" ? "review.gestures.acceptBody" : "review.gestures.declineBody")}
            yes={t(asking === "accept" ? "review.gestures.accept" : "review.gestures.decline")}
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
              {t("review.gestures.accept")}
            </button>
            <button
              type="button"
              id={`${id}-decline`}
              className="btn btn-ghost btn-sm"
              onClick={() => ask("decline", `${id}-decline`)}
            >
              {t("review.gestures.decline")}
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
