import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Offline } from "@/components/Offline";
import { WorldPage } from "@/components/world/WorldPage";
import { Words } from "@/i18n/Words";
import { serverRead } from "@/lib/server";
import type { World } from "@/lib/types";

type Props = { params: Promise<{ slug: string }> };

const read = async (slug: string) => serverRead<World>(`/crafts/${encodeURIComponent(slug)}/world`, { asUser: true });

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { data } = await read((await params).slug);
  return data ? { title: data.name, description: data.summary } : {};
}

export default async function CraftPage({ params }: Props) {
  const { data, status } = await read((await params).slug);
  if (status === 404) notFound();
  if (!data) return <Offline />;
  return (
    <Words of={["world"]}>
      <WorldPage world={data} />
    </Words>
  );
}
