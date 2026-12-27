import type { Metadata } from "next";
import Link from "next/link";
import { Offline } from "@/components/Offline";
import { PathArticle } from "@/components/PathArticle";
import { Empty } from "@/components/ui";
import { signInHref } from "@/lib/door";
import { HOUSE } from "@/lib/learn";
import { getI18n, serverApi, serverUser } from "@/lib/server";
import type { LearningPath } from "@/lib/space";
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
            return <PathArticle key={path.slug} path={path} env={craft?.environment ?? HOUSE} craft={craft} />;
          })}
        </div>
      )}
    </div>
  );
}
