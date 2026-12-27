import Link from "next/link";
import { getI18n } from "@/lib/server";

/** Shown to someone who is signed in and whose account has no business on the page they asked for. */
export async function NoEntry({ title, body }: { title: string; body: string }) {
  const { t } = await getI18n();
  return (
    <div className="wrap-narrow py-20">
      <h1 className="title-page">{title}</h1>
      <p className="mt-4 max-w-[58ch] text-lg text-muted">{body}</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/crafts" className="btn btn-env">
          {t("nav.atlas")}
        </Link>
        <Link href="/dashboard" className="btn btn-ghost">
          {t("nav.dashboard")}
        </Link>
      </div>
    </div>
  );
}
