import { Notice } from "@/components/ui";
import { getI18n } from "@/lib/server";

/** Shown by a page whose first data could not be read from the API. */
export async function Offline() {
  const { t } = await getI18n();
  return (
    <div className="wrap-narrow py-20">
      <Notice tone="warn" title={t("state.failed")}>
        {t("state.offline")}
      </Notice>
    </div>
  );
}
