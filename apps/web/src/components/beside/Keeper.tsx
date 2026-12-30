"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Reach } from "@/components/beside/Reach";
import { Confirm, handOver, Problem, useAsking, useTrouble } from "@/components/form";
import { useToast } from "@/components/Providers";
import { StandingMark } from "@/components/record/StandingMark";
import { useT } from "@/i18n/client";
import { api, ApiError } from "@/lib/api";
import { PLACE_SIGN, refusalOf, type OwnPlace } from "@/lib/beside";

/**
 * What only its practitioner does with a place: close it, which answers no to whoever still waits, or delete it.
 * A place where somebody learns or has learned is not deleted: the notebook is theirs as well.
 */
export function Keeper({ place }: { place: OwnPlace }) {
  const { t } = useT();
  const trouble = useTrouble();
  const toast = useToast();
  const router = useRouter();
  const { asking, ask, close } = useAsking<"close" | "remove">();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const open = place.status === "submitted" || place.status === "approved" || place.status === "suspended";

  const confirm = async () => {
    if (busy || !asking) return;
    setBusy(true);
    setFailure("");
    try {
      if (asking === "close") {
        await api.post(`/apprenticeships/${place.id}/close`);
        toast(t("beside.desk.closed"));
        close(true);
        handOver("keeper-title");
        router.refresh();
      } else {
        await api.del(`/apprenticeships/${place.id}`);
        toast(t("beside.desk.removed"));
        router.push("/apprenticeships");
        router.refresh();
        return;
      }
    } catch (error) {
      // somebody was said yes to since this page was read: the question is put away, and the page says why
      if (error instanceof ApiError && refusalOf(error.detail)?.problem === "shared") {
        close();
        router.refresh();
        setFailure(t("beside.desk.shared"));
      } else setFailure(trouble(error));
    }
    setBusy(false);
  };

  return (
    <section aria-labelledby="keeper-title" className="panel p-5">
      <h2 id="keeper-title" tabIndex={-1} className="text-xl outline-none">
        {t("beside.desk.manage")}
      </h2>
      <p className="mt-2">
        <StandingMark standing={PLACE_SIGN[place.status]} label={t(`beside.place.status.${place.status}`)} />
      </p>
      <dl className="mt-4">
        <dt className="text-sm font-semibold">{t("beside.place.contact")}</dt>
        <dd className="mt-1">
          <Reach text={place.contact} />
        </dd>
        <dd className="mt-1 text-sm text-muted">{t("beside.place.contactNote")}</dd>
      </dl>
      <div className="mt-5">
        {asking ? (
          <Confirm
            id={`keeper-${asking}`}
            title={t(asking === "close" ? "beside.desk.closeAsk" : "beside.desk.removeAsk")}
            body={t(asking === "close" ? "beside.desk.closeBody" : "beside.desk.removeBody")}
            yes={t(asking === "close" ? "beside.desk.close" : "beside.desk.remove")}
            no={t("beside.desk.keep")}
            busy={busy}
            onYes={() => void confirm()}
            onNo={() => close()}
          />
        ) : (
          <div className="flex flex-wrap gap-3">
            {open && (
              <button
                type="button"
                id="keeper-close"
                className="btn btn-ghost btn-sm"
                onClick={() => ask("close", "keeper-close")}
              >
                {t("beside.desk.close")}
              </button>
            )}
            {!place.shared && (
              <button
                type="button"
                id="keeper-remove"
                className="btn btn-ghost btn-sm"
                onClick={() => ask("remove", "keeper-remove")}
              >
                {t("beside.desk.remove")}
              </button>
            )}
          </div>
        )}
      </div>
      {place.shared && !failure && (
        <p className="mt-3 text-sm text-muted">{t(open ? "beside.desk.shared" : "beside.desk.sharedClosed")}</p>
      )}
      <div className="mt-3 empty:hidden">
        <Problem id="keeper-problem">{failure}</Problem>
      </div>
    </section>
  );
}
