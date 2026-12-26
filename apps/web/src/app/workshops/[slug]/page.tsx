import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Offline } from "@/components/Offline";
import { Studio } from "@/components/studio/Studio";
import { Words } from "@/i18n/Words";
import { serverRead } from "@/lib/server";
import type { Shop } from "@/lib/studio";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const read = async (slug: string) => serverRead<Shop>(`/workshops/${encodeURIComponent(slug)}`, { asUser: true });
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? undefined;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { data } = await read((await params).slug);
  return data ? { title: data.title, description: data.description } : {};
}

export default async function WorkshopPage({ params, searchParams }: Props) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const { data, status } = await read(slug);
  if (status === 404) notFound();
  if (!data) return <Offline />;
  return (
    <Words of={["studio"]}>
      <Studio shop={data} challenge={one(query.challenge)} project={one(query.project)} />
    </Words>
  );
}
