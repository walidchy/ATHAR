import type { Metadata } from "next";
import Link from "next/link";
import { BenchDrawing } from "@/components/BenchDrawing";
import { Said, TongueScope } from "@/components/learn/tongue";
import { Offline } from "@/components/Offline";
import { StarLine, type Step } from "@/components/StarLine";
import { EnvPanel, EnvScope } from "@/components/ui";
import { cx } from "@/lib/format";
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
    const env = craft?.environment ?? HOUSE;
    const [Title, Subtitle] = small ? (["h3", "h4"] as const) : (["h2", "h3"] as const);
    const steps: Step[] = shop.challenges.map((exercise) => ({
      href: `/workshops/${shop.slug}?challenge=${encodeURIComponent(exercise.id)}`,
      title: exercise.title,
      notes: [
        t(`difficulty.${exercise.level}` as "difficulty.beginner"),
        ...(exercise.minutes > 0 ? [t("unit.min", { n: exercise.minutes })] : []),
      ],
      done: exercise.passed,
    }));
    return (
      <TongueScope key={shop.id} language={shop.language}>
        <EnvScope env={env} as="article" className="cut cut-lg">
          <EnvPanel
            env={env}
            strength={0.3}
            className={cx("flex h-full flex-col p-6 sm:p-8", small ? undefined : "lg:p-12")}
          >
            <div
              className={cx(
                "grid flex-1 gap-x-12 gap-y-8 sm:items-center",
                small
                  ? "sm:grid-cols-[minmax(0,1fr)_minmax(0,9rem)] sm:items-start"
                  : "sm:grid-cols-[minmax(0,1fr)_minmax(0,17rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]",
              )}
            >
              <div>
                {craft && (
                  <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
                    <Link href={`/crafts/${craft.slug}`} className="link link-quiet font-semibold">
                      {craft.name}
                    </Link>
                    {!small && <span className="text-ivory/80">{craft.environment.bench}</span>}
                  </p>
                )}
                <Title className={cx("mt-3", small ? "text-2xl" : "text-[clamp(2rem,3.6vw,3rem)]")}>
                  <Said>{shop.title}</Said>
                </Title>
                <p className={cx("mt-3 max-w-[50ch] text-ivory/90", !small && "text-lg")}>
                  <Said>{shop.description}</Said>
                </p>
                <Link href={`/workshops/${shop.slug}`} className="btn btn-gold mt-6">
                  {t("studio.enter")}
                </Link>
                <p className="mt-6 max-w-[56ch] text-sm text-ivory/85">
                  <span className="font-semibold text-ivory">{t("studio.cannot")}.</span> <Said>{shop.limitation}</Said>
                </p>
              </div>
              <BenchDrawing
                kind={shop.kind}
                env={env}
                className={cx("mx-auto h-auto w-full", small ? "hidden sm:block" : "max-w-64 sm:max-w-none")}
              />
            </div>
            <Subtitle className="sr-only">{t("studio.exercises")}</Subtitle>
            <StarLine steps={steps} doneLabel={t("world.passed")} className="mt-8 border-t border-ivory/20 pt-6" />
          </EnvPanel>
        </EnvScope>
      </TongueScope>
    );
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
