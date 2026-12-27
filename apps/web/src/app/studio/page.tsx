import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Offline } from "@/components/Offline";
import { RecordingList } from "@/components/record/RecordingList";
import { Words } from "@/i18n/Words";
import type { RecordingSummary } from "@/lib/contribute";
import { signInHref } from "@/lib/door";
import { getI18n, serverRead } from "@/lib/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.studio"), robots: { index: false, follow: false } };
}

export default async function RecordingsPage() {
  const [{ t }, recordings] = await Promise.all([
    getI18n(),
    serverRead<RecordingSummary[]>("/contributions", { asUser: true }),
  ]);
  if (recordings.status === 401) redirect(signInHref("/studio"));
  if (!recordings.data) return <Offline />;
  return (
    <div className="wrap py-10 lg:py-14">
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 pb-8">
        <div>
          <h1 className="title-page">{t("nav.studio")}</h1>
          <p className="mt-3 max-w-[60ch] text-lg text-muted">{t("record.list.lead")}</p>
        </div>
        {recordings.data.length > 0 && (
          <Link href="/studio/new" className="btn btn-env">
            {t("record.list.create")}
          </Link>
        )}
      </header>
      <Words of={["record"]}>
        <RecordingList initial={recordings.data} />
      </Words>
    </div>
  );
}
