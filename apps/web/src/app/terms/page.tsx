import type { Metadata } from "next";
import { DocPage } from "@/components/DocPage";
import { PROJECT, YOUTUBE_RULES } from "@/lib/project";
import { getI18n } from "@/lib/server";

const PARTS = ["use", "safety", "films", "account", "yours", "conduct", "code"] as const;

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("pages.terms.title"), description: t("pages.terms.lead") };
}

export default async function TermsPage() {
  const { t } = await getI18n();
  return (
    <DocPage group="rules" path="/terms" title={t("pages.terms.title")} lead={t("pages.terms.lead")}>
      {PARTS.flatMap((part) => [
        <h2 key={`${part}-title`}>{t(`pages.terms.${part}.title`)}</h2>,
        <p key={part}>{t(`pages.terms.${part}.body`, { license: PROJECT.license })}</p>,
        part === "films" && (
          <p key="youtube">
            <a href={YOUTUBE_RULES.terms} target="_blank" rel="noopener noreferrer">
              {t("pages.terms.films.youtube")}
              <span className="sr-only"> ({t("state.newTab")})</span>
            </a>
          </p>
        ),
      ])}
    </DocPage>
  );
}
