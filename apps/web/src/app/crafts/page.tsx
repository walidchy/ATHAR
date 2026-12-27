import type { Metadata } from "next";
import { AtlasView, type AtlasFilters } from "@/components/atlas/AtlasView";
import { Offline } from "@/components/Offline";
import { Words } from "@/i18n/Words";
import { oneOf } from "@/lib/address";
import { getI18n, serverApi } from "@/lib/server";
import type { Atlas, Level, OpenWorkshop } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.atlas"), description: t("atlas.body") };
}

export default async function CraftsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [atlas, shops, params] = await Promise.all([
    serverApi<Atlas>("/atlas"),
    serverApi<OpenWorkshop[]>("/workshops"),
    searchParams,
  ]);
  if (!atlas) return <Offline />;
  const level = oneOf(params.level);
  const initial: AtlasFilters = {
    q: oneOf(params.q).slice(0, 80),
    level: level in atlas.counts.by_level ? (level as Level) : "",
    family: oneOf(params.family) in atlas.counts.by_family ? oneOf(params.family) : "",
    risk: oneOf(params.risk) in atlas.counts.by_risk ? oneOf(params.risk) : "",
    film: oneOf(params.film) === "1",
  };
  // the first bench of a craft is its own; one cut from a recording comes after it
  const benches = Object.fromEntries([...(shops ?? [])].reverse().map((shop) => [shop.craft_id, shop.kind]));
  return (
    <Words of={["atlas"]}>
      <AtlasView atlas={atlas} benches={benches} initial={initial} />
    </Words>
  );
}
