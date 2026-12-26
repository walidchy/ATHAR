import Link from "next/link";
import { Empty } from "@/components/ui";
import { getI18n } from "@/lib/server";

/** A portfolio that is switched off answers exactly like one that never existed: nobody can tell which. */
export default async function PortfolioNotFound() {
  const { t } = await getI18n();
  return (
    <div className="wrap-narrow py-20">
      <Empty
        title={t("space.portfolio.private")}
        action={
          <Link href="/" className="btn btn-env">
            {t("state.goHome")}
          </Link>
        }
      />
    </div>
  );
}
