import Link from "next/link";
import { PageState } from "@/components/PageState";
import { getI18n } from "@/lib/server";

/** Shown to someone who is signed in and whose account has no business on the page they asked for. */
export async function NoEntry({ title, body }: { title: string; body: string }) {
  const { t } = await getI18n();
  return (
    <PageState title={title} body={body}>
      <Link href="/crafts" className="btn btn-env">
        {t("nav.atlas")}
      </Link>
      <Link href="/dashboard" className="btn btn-ghost">
        {t("nav.dashboard")}
      </Link>
    </PageState>
  );
}
