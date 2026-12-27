import type { Metadata } from "next";
import Link from "next/link";
import { Offline } from "@/components/Offline";
import { StarLine } from "@/components/StarLine";
import { Empty, EnvScope } from "@/components/ui";
import { signInHref } from "@/lib/door";
import { HOUSE } from "@/lib/learn";
import { getI18n, serverApi, serverUser } from "@/lib/server";
import { standing, type LearningPath } from "@/lib/space";
import type { Atlas } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.paths"), description: t("space.paths.body") };
}

export default async function PathsPage() {
  const [{ t }, paths, atlas, user] = await Promise.all([
    getI18n(),
    serverApi<LearningPath[]>("/paths", { asUser: true }),
    serverApi<Atlas>("/atlas"),
    serverUser(),
  ]);
  if (!paths || !atlas) return <Offline />;
  const crafts = new Map(atlas.crafts.map((craft) => [craft.slug, craft]));

  return (
    <div className="wrap py-10 lg:py-14">
      <header className="max-w-3xl">
        <h1 className="title-page">{t("space.paths.title")}</h1>
        <p className="mt-4 text-lg text-muted">{t("space.paths.body")}</p>
        {!user && paths.length > 0 && (
          <p className="mt-3">
            <Link href={signInHref("/paths")} className="link text-envtext">
              {t("space.paths.signIn")}
            </Link>
          </p>
        )}
      </header>

      {paths.length === 0 ? (
        <div className="mt-10">
          <Empty
            title={t("space.paths.empty")}
            action={
              <Link href="/courses" className="btn btn-env">
                {t("space.courses.browse")}
              </Link>
            }
          />
        </div>
      ) : (
        <div className="mt-10 border-b border-line">
          {paths.map((path) => {
            const craft = crafts.get(path.craft_slug);
            const env = craft?.environment ?? HOUSE;
            const at = standing(path.items);
            const door = at.state === "going" && at.next ? at.next.href : path.items[0]?.href;
            return (
              <EnvScope key={path.slug} env={env} as="article" className="border-t border-line py-9">
                <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
                  <div className="min-w-0">
                    <h2 className="text-3xl">{path.title}</h2>
                    <p className="mt-2 text-muted">{path.description}</p>
                    <p className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm text-muted">
                      {craft && (
                        <Link href={`/crafts/${craft.slug}`} className="link link-quiet font-semibold text-envtext">
                          {craft.name}
                        </Link>
                      )}
                      <span>{t(`difficulty.${path.difficulty}` as "difficulty.beginner")}</span>
                      {at.state !== "new" && (
                        <span className="font-semibold text-fg">
                          {at.state === "walked"
                            ? t("space.paths.walked")
                            : t("space.paths.standing", { done: at.done, total: at.total })}
                        </span>
                      )}
                      {at.state !== "walked" && (
                        <span>
                          {at.state === "going"
                            ? t("space.paths.left", { n: at.left })
                            : t("space.paths.whole", { n: at.minutes })}
                        </span>
                      )}
                    </p>
                  </div>
                  {door && (
                    <Link href={door} className="btn btn-env">
                      {at.state === "going"
                        ? t("space.paths.continue", { position: at.position })
                        : at.state === "walked"
                          ? t("space.paths.again")
                          : t("space.paths.start")}
                    </Link>
                  )}
                </div>
                <StarLine
                  className="mt-7"
                  steps={path.items.map((item) => ({
                    href: item.href,
                    title: item.title,
                    notes: [
                      item.type === "lesson" ? t("world.next.lesson") : t("world.next.challenge"),
                      t("unit.min", { n: item.minutes }),
                    ],
                    done: item.done,
                  }))}
                  doneLabel={t("world.done")}
                  here={at.state === "going" ? at.next?.href : null}
                  hereLabel={t("space.paths.nextStep")}
                />
              </EnvScope>
            );
          })}
        </div>
      )}
    </div>
  );
}
