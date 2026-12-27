import type { Key } from "@/i18n/messages";

/** Who stands behind ATHAR and where to reach them. Said once here, read by the pages that say it. */
export const PROJECT = {
  maintainer: "Walid Chyboub",
  site: "https://walidchyboub.com/",
  email: "chyboubwalid@gmail.com",
  repository: "https://github.com/walidchy/ATHAR",
  license: "MIT",
} as const;

/** What binds whoever plays a film here: YouTube asks every site that shows its player to lead to both. */
export const YOUTUBE_RULES = {
  terms: "https://www.youtube.com/t/terms",
  privacy: "https://www.google.com/policies/privacy",
} as const;

/** The pages that explain the project and its rules: listed in the footer, and beside each other. */
export const DOC_PAGES = {
  project: [
    ["/about", "footer.about"],
    ["/mission", "footer.mission"],
    ["/roadmap", "footer.roadmap"],
    ["/contact", "footer.contact"],
  ],
  rules: [
    ["/privacy", "footer.privacy"],
    ["/terms", "footer.terms"],
    ["/content-policy", "footer.content"],
    ["/accessibility", "footer.accessibility"],
  ],
} as const satisfies Record<string, readonly (readonly [string, Key])[]>;

export type DocGroup = keyof typeof DOC_PAGES;
