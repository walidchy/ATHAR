"use client";

import Link from "next/link";
import { PageState } from "@/components/PageState";
import { useT } from "@/i18n/client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const { t } = useT();
  return (
    <PageState title={t("state.failed")} body={t("state.broke")}>
      <button type="button" className="btn" onClick={reset}>
        {t("action.retry")}
      </button>
      <Link href="/contact" className="btn btn-ghost">
        {t("footer.contact")}
      </Link>
    </PageState>
  );
}
