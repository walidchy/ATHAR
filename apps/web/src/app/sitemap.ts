import type { MetadataRoute } from "next";
import type { PlaceList } from "@/lib/beside";
import { DOC_PAGES } from "@/lib/project";
import { serverApi, SITE } from "@/lib/server";
import type { OpenWorkshop } from "@/lib/types";

export const dynamic = "force-dynamic";

type Listed = { slug: string }[];

/**
 * The pages anyone can open without an account. The crafts, lessons, studios and places are the ones
 * published right now; when the API cannot be asked they are left out, not guessed.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [atlas, courses, studios, places] = await Promise.all([
    serverApi<{ crafts: Listed }>("/atlas"),
    serverApi<Listed>("/courses"),
    serverApi<OpenWorkshop[]>("/workshops"),
    serverApi<PlaceList>("/apprenticeships"),
  ]);
  const paths = [
    "/",
    "/crafts",
    "/films",
    "/courses",
    "/workshops",
    "/paths",
    "/apprenticeships",
    "/contribute",
    ...Object.values(DOC_PAGES).flatMap((group) => group.map(([href]) => href)),
    ...(atlas?.crafts ?? []).map((craft) => `/crafts/${craft.slug}`),
    ...(courses ?? []).map((course) => `/courses/${course.slug}`),
    ...(studios ?? []).flatMap(({ slug, book }) =>
      book.models ? [`/workshops/${slug}`, `/workshops/${slug}/models`] : [`/workshops/${slug}`],
    ),
    // a place opened from a demonstration account is a sample: it can be read, and is not announced
    ...(places?.openings ?? []).filter((place) => !place.is_sample).map((place) => `/apprenticeships/${place.id}`),
  ];
  return paths.map((path) => ({ url: `${SITE}${path}` }));
}
