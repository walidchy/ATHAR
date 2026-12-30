import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { NoEntry } from "@/components/NoEntry";
import { Offline } from "@/components/Offline";
import { ReviewQueue } from "@/components/review/ReviewQueue";
import { Words } from "@/i18n/Words";
import { signInHref } from "@/lib/door";
import type { Queue } from "@/lib/review";
import { getI18n, serverRead } from "@/lib/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("review.title"), robots: { index: false, follow: false } };
}

export default async function ReviewPage() {
  const [{ t }, { data: queue, status }] = await Promise.all([
    getI18n(),
    serverRead<Queue>("/review/queue", { asUser: true }),
  ]);
  if (status === 401) redirect(signInHref("/review"));
  if (status === 403) return <NoEntry title={t("review.noEntry.title")} body={t("review.noEntry.body")} />;
  if (!queue) return <Offline />;

  return (
    <div className="wrap py-10 lg:py-14">
      <header>
        <h1 className="title-page">{t("review.title")}</h1>
        <p className="mt-3 max-w-[60ch] text-lg text-muted">{t("review.lead")}</p>
      </header>
      <Words of={["review", "studio", "beside"]}>
        <ReviewQueue initial={queue} />
      </Words>
    </div>
  );
}
