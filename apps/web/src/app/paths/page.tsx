import type { Metadata } from "next";
import Link from "next/link";
import { Offline } from "@/components/Offline";
import { PathSteps } from "@/components/PathSteps";
import { StarMark } from "@/components/space/StarMark";
import { Empty, EnvScope, Eyebrow, Notice } from "@/components/ui";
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
      <header className="max-w-[46rem]">
        <Eyebrow>{t("space.paths.eyebrow")}</Eyebrow>
        <h1 className="mt-4 text-[clamp(2rem,4vw,3.2rem)]">{t("space.paths.title")}</h1>
        <p className="mt-4 text-lg text-muted">{t("space.paths.body")}</p>
      </header>

      {!user && paths.length > 0 && (
        <div className="mt-8 max-w-[46rem]">
          <Notice
            action={
              <Link href={signInHref("/paths")} className="btn btn-ghost btn-sm">
                {t("nav.signIn")}
              </Link>
            }
          >
            {t("space.paths.signIn")}
          </Notice>
        </div>
      )}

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
        <div className="mt-10">
          {paths.map((path) => {
            const craft = crafts.get(path.craft_slug);
            const env = craft?.environment ?? HOUSE;
            const at = standing(path.items);
            const first = path.items[0];
            const door = at.state === "going" && at.next ? at.next.href : first?.href;
            return (
              <EnvScope
                key={path.slug}
                env={env}
                as="article"
                className="grid gap-x-14 gap-y-7 border-t border-line py-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]"
              >
                <div>
                  <p className="flex flex-wrap gap-x-4 text-sm text-muted">
                    {craft && (
                      <Link
                        href={`/crafts/${craft.slug}`}
                        className="font-medium text-[var(--env-text)] underline-offset-4 hover:underline"
                      >
                        {craft.name}
                      </Link>
                    )}
                    <span>{t(`difficulty.${path.difficulty}` as "difficulty.beginner")}</span>
                  </p>
                  <h2 className="mt-2 text-[1.75rem]">{path.title}</h2>
                  <p className="mt-2 max-w-[52ch] text-muted">{path.description}</p>

                  {/* the path at a glance: one star a step, laid when the step is taken */}
                  <div
                    className="mt-6 flex flex-wrap gap-1"
                    role="img"
                    aria-label={t("space.paths.trail", { done: at.done, total: at.total })}
                  >
                    {path.items.map((item) => (
                      <StarMark
                        key={item.href}
                        state={item.done ? "laid" : "pencil"}
                        accent={env.accent}
                        accent2={env.accent2}
                        size={28}
                        className="text-muted"
                      />
                    ))}
                  </div>
                  <p className="mt-3 flex flex-wrap gap-x-4 text-[0.95rem]">
                    {user && (
                      <span className="font-medium tabular-nums">
                        {at.state === "walked"
                          ? t("space.paths.walked")
                          : t("space.paths.standing", { done: at.done, total: at.total })}
                      </span>
                    )}
                    {at.state !== "walked" && (
                      <span className="tabular-nums text-muted">
                        {at.state === "going"
                          ? t("space.paths.left", { n: at.left })
                          : t("space.paths.whole", { n: at.minutes })}
                      </span>
                    )}
                  </p>
                  {door && (
                    <Link href={door} className="btn btn-env mt-6">
                      {at.state === "going"
                        ? t("space.paths.continue", { position: at.position })
                        : at.state === "walked"
                          ? t("space.paths.again")
                          : t("space.paths.start")}
                    </Link>
                  )}
                </div>
                <div className="self-start">
                  <PathSteps items={path.items} t={t} next={at.state === "going" ? at.next?.href : null} />
                </div>
              </EnvScope>
            );
          })}
        </div>
      )}
    </div>
  );
}
