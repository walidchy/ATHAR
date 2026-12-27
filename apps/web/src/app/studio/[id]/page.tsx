import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { Offline } from "@/components/Offline";
import { Workbench } from "@/components/record/Workbench";
import { Crumbs } from "@/components/ui";
import { Words } from "@/i18n/Words";
import type { FormInfo, Recording } from "@/lib/contribute";
import { signInHref } from "@/lib/door";
import { getI18n, serverApi, serverRead } from "@/lib/server";

type Props = { params: Promise<{ id: string }> };

/** Asked once for the title of the tab and once for the page: the server is read a single time. */
const load = cache((id: string) =>
  /^[0-9a-f-]{8,40}$/i.test(id)
    ? serverRead<Recording>(`/contributions/${id}`, { asUser: true })
    : Promise.resolve({ data: null, status: 404 }),
);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ t }, { id }] = await Promise.all([getI18n(), params]);
  const { data } = await load(id);
  return { title: data?.title ?? t("nav.studio"), robots: { index: false, follow: false } };
}

export default async function RecordingPage({ params }: Props) {
  const { id } = await params;
  const [{ t }, { data: recording, status }, form] = await Promise.all([
    getI18n(),
    load(id),
    serverApi<FormInfo>("/contributions/form"),
  ]);
  if (status === 401) redirect(signInHref(`/studio/${id}`));
  if (status === 404) notFound();
  if (!recording || !form) return <Offline />;

  return (
    <div className="wrap py-10 lg:py-14">
      <Crumbs
        label={t("nav.crumbs")}
        items={[{ href: "/studio", label: t("nav.studio") }, { label: recording.title }]}
      />
      <Words of={["record"]}>
        <Workbench initial={recording} terms={form.terms} />
      </Words>
    </div>
  );
}
