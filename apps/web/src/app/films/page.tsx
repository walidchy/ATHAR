import type { Metadata } from "next";
import { FilmWall } from "@/components/film/FilmWall";
import { Offline } from "@/components/Offline";
import { Words } from "@/i18n/Words";
import { oneOf } from "@/lib/address";
import { getI18n, serverApi } from "@/lib/server";
import type { Atlas, FilmedCraft } from "@/lib/types";

const countOf = (crafts: FilmedCraft[]) => crafts.reduce((sum, craft) => sum + craft.films.length, 0);

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  const crafts = await serverApi<FilmedCraft[]>("/films");
  return { title: t("nav.films"), description: crafts ? t("films.lead", { n: countOf(crafts) }) : undefined };
}

export default async function FilmsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [crafts, atlas, params] = await Promise.all([
    serverApi<FilmedCraft[]>("/films"),
    serverApi<Atlas>("/atlas"),
    searchParams,
  ]);
  if (!crafts || !atlas) return <Offline />;
  const family = oneOf(params.family);
  return (
    <Words of={["films"]}>
      <FilmWall
        crafts={crafts}
        unfilmed={atlas.crafts.filter((craft) => craft.film_count === 0).map(({ slug, name }) => ({ slug, name }))}
        initial={{
          family: crafts.some((craft) => craft.family === family) ? family : "",
          follow: oneOf(params.follow) === "1",
        }}
      />
    </Words>
  );
}
