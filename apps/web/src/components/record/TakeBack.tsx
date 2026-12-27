"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Problem, useTrouble } from "@/components/form";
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
  const [asking, setAsking] = useState<Way | null>(null);
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);

  // the question takes the place of the button that asked it; the safe answer gets the keyboard
  const last = useRef<Way | null>(null);
  useEffect(() => {
    if (asking) document.getElementById("back-keep")?.focus();
    else if (last.current) document.getElementById(`back-${last.current}`)?.focus();
    last.current = asking;
  }, [asking]);

  const confirm = async () => {
    if (busy || !asking) return;
    setBusy(true);
    setFailure("");
    try {
      if (asking === "withdraw") {
        await api.post(`/contributions/${recording.id}/withdraw`);
        const next = await api.get<Recording>(`/contributions/${recording.id}`);
        last.current = null;
        setAsking(null);
        setBusy(false);
        onWithdrawn(next);
        toast(t("record.bench.back.withdrawn"));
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
      <h2 id="back-title" className="text-2xl">
        {t("record.bench.back.title")}
      </h2>
      {asking ? (
        <div
          role="group"
          aria-labelledby="back-what"
          className="panel mt-4 max-w-[44rem] p-5"
          style={{ borderInlineStartWidth: 4, borderInlineStartColor: "var(--warn)" }}
        >
          <p id="back-what" className="font-semibold">
            {t(asking === "withdraw" ? "record.bench.back.withdraw" : "record.bench.back.remove")}
          </p>
          <p className="mt-1 text-muted">
            {t(asking === "withdraw" ? "record.bench.back.withdrawBody" : "record.bench.back.removeBody")}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" className="btn btn-sm" aria-disabled={busy} onClick={() => void confirm()}>
              {t(asking === "withdraw" ? "record.bench.back.withdrawYes" : "record.bench.back.removeYes")}
            </button>
            <button type="button" id="back-keep" className="btn btn-ghost btn-sm" onClick={() => setAsking(null)}>
              {t("record.bench.back.keep")}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap gap-3">
          {!withdrawn && (
            <button
              type="button"
              id="back-withdraw"
              className="btn btn-ghost btn-sm"
              onClick={() => setAsking("withdraw")}
            >
              {t("record.bench.back.withdraw")}
            </button>
          )}
          <button type="button" id="back-remove" className="btn btn-ghost btn-sm" onClick={() => setAsking("remove")}>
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
