import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Offline } from "@/components/Offline";
import { Studio } from "@/components/studio/Studio";
import { Words } from "@/i18n/Words";
import { serverRead } from "@/lib/server";
import type { Shop } from "@/lib/studio";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ challenge?: string | string[] }>;
};

/** The bench, with the model of its pattern book the address asks for: an exercise comes with the bench anyway. */
async function read({ params, searchParams }: Props) {
  const [{ slug }, { challenge }] = await Promise.all([params, searchParams]);
  const asked = typeof challenge === "string" ? challenge.slice(0, 80) : "";
  return serverRead<Shop>(`/workshops/${encodeURIComponent(slug)}?challenge=${encodeURIComponent(asked)}`, {
    asUser: true,
  });
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { data } = await read(props);
  if (!data) return {};
  return { title: data.model ? `${data.model.title}, ${data.title}` : data.title, description: data.description };
}

export default async function WorkshopPage(props: Props) {
  const { data, status } = await read(props);
  if (status === 404) notFound();
  if (!data) return <Offline />;
  return (
    <Words of={["studio"]}>
      {/* another model is another visit to the bench: the work on the last one is written down as it leaves */}
      <Studio key={data.model?.id ?? "exercises"} shop={data} />
    </Words>
  );
}
