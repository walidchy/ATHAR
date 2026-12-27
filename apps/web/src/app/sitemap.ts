import type { MetadataRoute } from "next";
import { DOC_PAGES } from "@/lib/project";
import { serverApi, SITE } from "@/lib/server";

export const dynamic = "force-dynamic";

type Listed = { slug: string }[];

/**
 * The pages anyone can open without an account. The crafts, lessons and studios are the ones
 * published right now; when the API cannot be asked they are left out, not guessed.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [atlas, courses, studios] = await Promise.all([
    serverApi<{ crafts: Listed }>("/atlas"),
    serverApi<Listed>("/courses"),
    serverApi<Listed>("/workshops"),
  ]);
  const paths = [
    "/",
    "/crafts",
    "/films",
    "/courses",
    "/workshops",
    "/paths",
    "/contribute",
    ...Object.values(DOC_PAGES).flatMap((group) => group.map(([href]) => href)),
    ...(atlas?.crafts ?? []).map((craft) => `/crafts/${craft.slug}`),
    ...(courses ?? []).map((course) => `/courses/${course.slug}`),
    ...(studios ?? []).map((studio) => `/workshops/${studio.slug}`),
  ];
  return paths.map((path) => ({ url: `${SITE}${path}` }));
}
