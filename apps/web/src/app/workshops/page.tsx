import type { Metadata } from "next";
import { BenchPanel } from "@/components/BenchPanel";
import { Offline } from "@/components/Offline";
import { HOUSE } from "@/lib/learn";
import { getI18n, serverApi } from "@/lib/server";
import type { Atlas, OpenWorkshop } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.workshops"), description: t("studio.listBody") };
}

export default async function WorkshopsPage() {
  const [{ t }, shops, atlas] = await Promise.all([
    getI18n(),
    serverApi<OpenWorkshop[]>("/workshops", { asUser: true }),
    serverApi<Atlas>("/atlas"),
  ]);
  if (!shops || !atlas) return <Offline />;
  const crafts = new Map(atlas.crafts.map((craft) => [craft.id, craft]));
  const recorded = shops.filter((shop) => shop.kind === "process");

  const bench = (shop: OpenWorkshop, small = false) => {
    const craft = crafts.get(shop.craft_id);
    return <BenchPanel key={shop.id} shop={shop} env={craft?.environment ?? HOUSE} craft={craft} small={small} />;
  };

  return (
    <div className="wrap py-10 lg:py-14">
      <header className="max-w-3xl">
        <h1 className="title-page">{t("studio.listTitle")}</h1>
        <p className="mt-4 text-lg text-muted">{t("studio.listBody")}</p>
      </header>
      <div className="mt-10 grid gap-8">
        {shops.filter((shop) => shop.kind !== "process").map((shop) => bench(shop))}
      </div>
      {recorded.length > 0 && (
        <section className="mt-16" aria-labelledby="recorded-title">
          <h2 id="recorded-title" className="text-3xl">
            {t("studio.recordedTitle")}
          </h2>
          <p className="mt-3 max-w-[62ch] text-muted">{t("studio.recordedBody")}</p>
          <div className="mt-8 grid gap-6 lg:grid-cols-2">{recorded.map((shop) => bench(shop, true))}</div>
        </section>
      )}
    </div>
  );
}
