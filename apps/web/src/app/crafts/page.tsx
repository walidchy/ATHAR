import type { Metadata } from "next";
import { AtlasView } from "@/components/atlas/AtlasView";
import { Offline } from "@/components/Offline";
import { Words } from "@/i18n/Words";
import { getI18n, serverApi } from "@/lib/server";
import type { Atlas, OpenWorkshop } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.atlas"), description: t("atlas.body") };
}

export default async function CraftsPage() {
  const [atlas, shops] = await Promise.all([serverApi<Atlas>("/atlas"), serverApi<OpenWorkshop[]>("/workshops")]);
  if (!atlas) return <Offline />;
  // the first bench of a craft is its own; one cut from a recording comes after it
  const benches = Object.fromEntries([...(shops ?? [])].reverse().map((shop) => [shop.craft_id, shop.kind]));
  return (
    <Words of={["atlas"]}>
      <AtlasView atlas={atlas} benches={benches} />
    </Words>
  );
}
