import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Film } from "lucide-react";
import { Offline } from "@/components/Offline";
import { EnvPanel, Eyebrow } from "@/components/ui";
import { getI18n, serverApi } from "@/lib/server";
import type { Atlas, WorkshopCard } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("studio.listTitle"), description: t("studio.listBody") };
}

export default async function WorkshopsPage() {
  const [{ t }, shops, atlas] = await Promise.all([
    getI18n(),
    serverApi<WorkshopCard[]>("/workshops"),
    serverApi<Atlas>("/atlas"),
  ]);
  if (!shops || !atlas) return <Offline />;
  const crafts = new Map(atlas.crafts.map((c) => [c.id, c]));
  return (
    <div className="wrap py-10 lg:py-14">
      <header className="max-w-3xl">
        <Eyebrow>{t("studio.eyebrow")}</Eyebrow>
        <h1 className="mt-4 text-[clamp(2rem,4vw,3.2rem)]">{t("studio.listTitle")}</h1>
        <p className="mt-4 text-lg text-muted">{t("studio.listBody")}</p>
      </header>
      <ul className="mt-10 grid gap-6 md:grid-cols-2">
        {shops.map((shop) => {
          const craft = crafts.get(shop.craft_id);
          const levels = shop.levels ?? [];
          const card = (
            <>
              <p className="text-sm opacity-80">{craft ? `${craft.name} · ${craft.environment.bench}` : null}</p>
              <h2 className="mt-auto pt-12 text-3xl">{shop.title}</h2>
            </>
          );
          return (
            <li key={shop.id} className="panel flex flex-col">
              <Link href={`/workshops/${shop.slug}`} className="group block focus-visible:outline-offset-4">
                {craft ? (
                  <EnvPanel env={craft.environment} className="flex min-h-[11rem] flex-col p-6" strength={0.32}>
                    {card}
                  </EnvPanel>
                ) : (
                  <div className="flex min-h-[11rem] flex-col bg-[var(--fg)] p-6 text-[var(--bg)]">{card}</div>
                )}
              </Link>
              <div className="flex flex-1 flex-col p-6">
                <p>{shop.description}</p>
                <ul className="mt-4 flex flex-wrap gap-1.5 text-sm">
                  <li className="chip">{t("unit.exercises", { n: shop.challenge_count ?? 0 })}</li>
                  {levels.map((level) => (
                    <li key={level} className="chip">
                      {t(`difficulty.${level}` as "difficulty.beginner")}
                    </li>
                  ))}
                  {shop.kind === "process" && (
                    <li className="chip">
                      <Film size={13} aria-hidden="true" className="me-1 inline" />
                      {t("studio.fromRecording")}
                    </li>
                  )}
                </ul>
                <p className="mt-4 text-sm text-muted">
                  <span className="font-semibold text-fg">{t("studio.cannot")}.</span> {shop.limitation}
                </p>
                <Link
                  href={`/workshops/${shop.slug}`}
                  className="btn mt-6 self-start"
                  style={craft ? { background: craft.environment.accent, color: "#fff" } : undefined}
                >
                  {t("studio.enter")}
                  <ArrowRight size={16} aria-hidden="true" className="rtl:rotate-180" />
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
