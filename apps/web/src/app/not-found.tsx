import type { Metadata } from "next";
import Link from "next/link";
import { Star } from "@/components/Logo";
import { PageState } from "@/components/PageState";
import { MissingPage } from "@/components/Providers";
import { getI18n } from "@/lib/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("state.notFound"), robots: { index: false } };
}

export default async function NotFound() {
  const { t } = await getI18n();
  return (
    <>
      <MissingPage />
      <PageState
        mark={<Star size={56} className="text-[var(--level-named)]" />}
        title={t("state.notFound")}
        body={t("state.notFoundBody")}
      >
        <Link href="/" className="btn">
          {t("state.goHome")}
        </Link>
      </PageState>
    </>
  );
}
