import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Offline } from "@/components/Offline";
import { WorldPage } from "@/components/world/WorldPage";
import { Words } from "@/i18n/Words";
import type { PlaceList } from "@/lib/beside";
import { serverApi, serverRead } from "@/lib/server";
import type { World } from "@/lib/types";

type Props = { params: Promise<{ slug: string }> };

const read = async (slug: string) => serverRead<World>(`/crafts/${encodeURIComponent(slug)}/world`, { asUser: true });

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { data } = await read((await params).slug);
  return data ? { title: data.name, description: data.summary } : {};
}

export default async function CraftPage({ params }: Props) {
  const { slug } = await params;
  // the places open in this craft are read at the same time: without them the page still stands
  const [{ data, status }, places] = await Promise.all([
    read(slug),
    serverApi<PlaceList>(`/apprenticeships?craft=${encodeURIComponent(slug)}`),
  ]);
  if (status === 404) notFound();
  if (!data) return <Offline />;
  return (
    <Words of={["films"]}>
      <WorldPage world={data} places={places?.openings ?? []} />
    </Words>
  );
}
