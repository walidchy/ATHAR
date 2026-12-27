"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Confirm, Problem, useAsking, useTrouble } from "@/components/form";
import { useToast } from "@/components/Providers";
import { useT } from "@/i18n/client";
import { api } from "@/lib/api";
import type { Recording } from "@/lib/contribute";

type Way = "withdraw" | "remove";

/**
 * A recording stays its author's: it can be withdrawn, which erases what was made from it, or
 * deleted with the line itself. Each is asked a second time, in place, before anything is erased.
 */
export function TakeBack({
  recording,
  withdrawn,
  onWithdrawn,
}: {
  recording: Recording;
  withdrawn: boolean;
  onWithdrawn: (next: Recording) => void;
}) {
  const { t } = useT();
  const trouble = useTrouble();
  const toast = useToast();
  const router = useRouter();
  const { asking, ask, close } = useAsking<Way>();
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    if (busy || !asking) return;
    setBusy(true);
    setFailure("");
    try {
      if (asking === "withdraw") {
        await api.post(`/contributions/${recording.id}/withdraw`);
        const next = await api.get<Recording>(`/contributions/${recording.id}`);
        close(true);
        setBusy(false);
        onWithdrawn(next);
        toast(t("record.bench.back.withdrawn"));
        // the button that asked is gone with the recording's work: the heading takes the keyboard
        document.getElementById("back-title")?.focus();
      } else {
        await api.del(`/contributions/${recording.id}`);
        toast(t("record.bench.back.removed"));
        router.push("/studio");
        router.refresh();
      }
    } catch (error) {
      setFailure(trouble(error));
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="back-title" className="border-t border-line py-8">
      <h2 id="back-title" tabIndex={-1} className="text-2xl">
        {t("record.bench.back.title")}
      </h2>
      {asking ? (
        <div className="mt-4">
          <Confirm
            id="back"
            title={t(asking === "withdraw" ? "record.bench.back.withdraw" : "record.bench.back.remove")}
            body={t(asking === "withdraw" ? "record.bench.back.withdrawBody" : "record.bench.back.removeBody")}
            yes={t(asking === "withdraw" ? "record.bench.back.withdrawYes" : "record.bench.back.removeYes")}
            no={t("record.bench.back.keep")}
            busy={busy}
            onYes={() => void confirm()}
            onNo={() => close()}
          />
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap gap-3">
          {!withdrawn && (
            <button
              type="button"
              id="back-withdraw"
              className="btn btn-ghost btn-sm"
              onClick={() => ask("withdraw", "back-withdraw")}
            >
              {t("record.bench.back.withdraw")}
            </button>
          )}
          <button
            type="button"
            id="back-remove"
            className="btn btn-ghost btn-sm"
            onClick={() => ask("remove", "back-remove")}
          >
            {t("record.bench.back.remove")}
          </button>
        </div>
      )}
      <div className="mt-4">
        <Problem id="back-problem">{failure}</Problem>
      </div>
    </section>
  );
}
