import Link from "next/link";
import { Star } from "@/components/Logo";
import { getI18n } from "@/lib/server";

export default async function NotFound() {
  const { t } = await getI18n();
  return (
    <div className="wrap-narrow flex flex-col items-center py-28 text-center">
      <Star size={56} className="text-[var(--level-named)]" />
      <h1 className="mt-6 text-4xl">{t("state.notFound")}</h1>
      <p className="mt-3 text-muted">{t("state.notFoundBody")}</p>
      <Link href="/" className="btn mt-8">
        {t("state.goHome")}
      </Link>
    </div>
  );
}
