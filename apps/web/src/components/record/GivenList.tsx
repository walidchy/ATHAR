"use client";

import Link from "next/link";
import { useState } from "react";
import { Confirm, handOver, Problem, useAsking, useTrouble } from "@/components/form";
import { useToast } from "@/components/Providers";
import { StandingMark } from "@/components/record/StandingMark";
import { useT } from "@/i18n/client";
import { api } from "@/lib/api";
import type { Standing } from "@/lib/contribute";
import { formatDate, number } from "@/lib/format";
import { benchHref, type GestureStatus, type GivenGesture } from "@/lib/give";
import { tongue } from "@/lib/learn";

/** The sign of a recording that stands at the same point. */
const SIGN: Record<GestureStatus, Standing> = {
  submitted: "sent",
  approved: "published",
  declined: "back",
  withdrawn: "withdrawn",
};

/** The gestures a person gave, newest first: where each one stands, and the ways to take it back. */
export function GivenList({ gestures, onChanged }: { gestures: GivenGesture[]; onChanged: () => void }) {
  return (
    <ul className="mt-5 divide-y divide-line border-y border-line">
      {gestures.map((gesture) => (
        <GivenRow key={gesture.id} gesture={gesture} onChanged={onChanged} />
      ))}
    </ul>
  );
}

function GivenRow({ gesture, onChanged }: { gesture: GivenGesture; onChanged: () => void }) {
  const { t, locale } = useT();
  const trouble = useTrouble();
  const toast = useToast();
  const { asking, ask, close } = useAsking<"withdraw" | "remove">();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const id = `given-${gesture.id.slice(0, 8)}`;
  const shown = gesture.status === "submitted" || gesture.status === "approved";

  const confirm = async () => {
    if (busy || !asking) return;
    setBusy(true);
    setFailure("");
    try {
      if (asking === "withdraw") await api.post(`/gestures/${gesture.id}/withdraw`);
      else await api.del(`/gestures/${gesture.id}`);
      toast(t(asking === "withdraw" ? "record.give.withdrawn" : "record.give.removed"));
      // the button that was pressed is gone with the answer, and a deleted row with it: the heading takes the keyboard
      close(true);
      handOver("give-mine");
      onChanged();
    } catch (error) {
      setFailure(trouble(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="py-5">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <h3 className="min-w-0 text-xl">
          <bdi {...tongue(gesture.language, locale)}>{gesture.title}</bdi>
        </h3>
        <StandingMark standing={SIGN[gesture.status]} label={t(`record.give.status.${gesture.status}`)} />
      </div>
      <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
        <span>{gesture.workshop_title}</span>
        <span>{t(`studio.given.counts.${gesture.counts}`)}</span>
        <span className="tabular-nums">{t("studio.given.movements", { n: gesture.count })}</span>
        {gesture.beat !== null && (
          <span className="tabular-nums">{t("studio.gesture.pace", { n: number(60_000 / gesture.beat, locale) })}</span>
        )}
        <span>{t("record.give.given", { date: formatDate(gesture.created_at, locale) })}</span>
      </p>
      {gesture.review_note && (
        <p className="mt-2 max-w-[62ch]" dir="auto">
          {t("record.give.reviewer", { note: gesture.review_note })}
        </p>
      )}
      {gesture.is_sample && <p className="mt-2 max-w-[62ch] text-sm text-muted">{t("record.give.sample")}</p>}

      <div className="mt-4">
        {asking ? (
          <Confirm
            id={`${id}-ask`}
            title={t(asking === "withdraw" ? "record.give.withdrawAsk" : "record.give.removeAsk")}
            body={t(asking === "withdraw" ? "record.give.withdrawBody" : "record.give.removeBody")}
            yes={t(asking === "withdraw" ? "record.give.withdraw" : "record.give.remove")}
            no={t("record.give.keep")}
            busy={busy}
            onYes={() => void confirm()}
            onNo={() => close()}
          />
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            {gesture.exercise && (
              <Link href={benchHref(gesture)} className="btn btn-env btn-sm">
                {t("record.give.see")}
              </Link>
            )}
            {shown && (
              <button
                type="button"
                id={`${id}-withdraw`}
                className="btn btn-ghost btn-sm"
                onClick={() => ask("withdraw", `${id}-withdraw`)}
              >
                {t("record.give.withdraw")}
              </button>
            )}
            <button
              type="button"
              id={`${id}-remove`}
              className="btn btn-ghost btn-sm"
              onClick={() => ask("remove", `${id}-remove`)}
            >
              {t("record.give.remove")}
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
