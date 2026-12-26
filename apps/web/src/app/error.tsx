"use client";

import { useT } from "@/i18n/client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const { t } = useT();
  return (
    <div className="wrap-narrow flex flex-col items-center py-28 text-center">
      <h1 className="text-4xl">{t("state.failed")}</h1>
      <p className="mt-3 text-muted">{t("state.offline")}</p>
      <button className="btn mt-8" onClick={reset}>
        {t("action.retry")}
      </button>
    </div>
  );
}
