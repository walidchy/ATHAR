import type { Metadata } from "next";
import Link from "next/link";
import { Star } from "@/components/Logo";
import { MissingPage } from "@/components/Providers";
import { getI18n } from "@/lib/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("state.notFound"), robots: { index: false } };
}

export default async function NotFound() {
  const { t } = await getI18n();
  return (
    <div className="wrap-narrow flex flex-col items-center py-28 text-center">
      <MissingPage />
      <Star size={56} className="text-[var(--level-named)]" />
      <h1 className="mt-6 text-4xl">{t("state.notFound")}</h1>
      <p className="mt-3 text-muted">{t("state.notFoundBody")}</p>
      <Link href="/" className="btn mt-8">
        {t("state.goHome")}
      </Link>
    </div>
  );
}
