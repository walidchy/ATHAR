import { PageState } from "@/components/PageState";
import { Retry } from "@/components/Retry";
import { getI18n } from "@/lib/server";

/** Shown by a page whose first data could not be read from the API. */
export async function Offline() {
  const { t } = await getI18n();
  return (
    <PageState title={t("state.failed")} body={t("state.offline")}>
      <Retry label={t("action.retry")} />
    </PageState>
  );
}
