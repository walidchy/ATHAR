import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { NoEntry } from "@/components/NoEntry";
import { Offline } from "@/components/Offline";
import { ReviewDesk } from "@/components/review/ReviewDesk";
import { Crumbs } from "@/components/ui";
import { Words } from "@/i18n/Words";
import { signInHref } from "@/lib/door";
import type { ReviewLesson } from "@/lib/review";
import { getI18n, serverRead } from "@/lib/server";

type Props = { params: Promise<{ id: string }> };

/** Asked once for the title of the tab and once for the page: the server is read a single time. */
const load = cache((id: string) =>
  /^[0-9a-f-]{8,40}$/i.test(id)
    ? serverRead<ReviewLesson>(`/review/courses/${id}`, { asUser: true })
    : Promise.resolve({ data: null, status: 404 }),
);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ t }, { id }] = await Promise.all([getI18n(), params]);
  const { data } = await load(id);
  return { title: data?.title ?? t("review.title"), robots: { index: false, follow: false } };
}

export default async function ReviewLessonPage({ params }: Props) {
  const { id } = await params;
  const [{ t }, { data: lesson, status }] = await Promise.all([getI18n(), load(id)]);
  if (status === 401) redirect(signInHref(`/review/${id}`));
  if (status === 403) return <NoEntry title={t("review.noEntry.title")} body={t("review.noEntry.body")} />;
  if (status === 404) notFound();
  if (!lesson) return <Offline />;

  return (
    <div className="wrap py-10 lg:py-14">
      <Crumbs
        label={t("nav.crumbs")}
        items={[{ href: "/review", label: t("review.title") }, { label: lesson.title }]}
      />
      <Words of={["review", "record", "learn", "figure"]}>
        <ReviewDesk initial={lesson} />
      </Words>
    </div>
  );
}
