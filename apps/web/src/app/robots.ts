import type { MetadataRoute } from "next";
import { SITE } from "@/lib/server";

// read when asked, not when built: the address belongs to the install, not to the image
export const dynamic = "force-dynamic";

/** Behind a sign-in a crawler would only ever meet the sign-in page. */
const PRIVATE = ["/api/", "/admin", "/dashboard", "/profile", "/review", "/studio", "/tutor"];

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: PRIVATE }, sitemap: `${SITE}/sitemap.xml` };
}
