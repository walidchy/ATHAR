import type { Metadata } from "next";
import Link from "next/link";
import { DocPage } from "@/components/DocPage";
import { getI18n } from "@/lib/server";

/** The states a source can be in, as the API names them, from the least it allows to the least it shows. */
const RIGHTS = [
  "EMBED_ONLY",
  "AUTHORIZED_TRANSCRIPT",
  "AUTHORIZED_PROCESSING",
  "AUTHORIZED_TRAINING",
  "PUBLIC_DOMAIN",
  "REVIEW_REQUIRED",
  "RESTRICTED",
] as const;

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("pages.content.title"), description: t("pages.content.lead") };
}

export default async function ContentPolicyPage() {
  const { t } = await getI18n();
  return (
    <DocPage group="rules" path="/content-policy" title={t("pages.content.title")} lead={t("pages.content.lead")}>
      <h2>{t("pages.content.kinds.title")}</h2>
      <ul>
        <li>{t("pages.content.kinds.atlas")}</li>
        <li>{t("pages.content.kinds.editorial")}</li>
        <li>{t("pages.content.kinds.recordings")}</li>
        <li>{t("pages.content.kinds.films")}</li>
      </ul>

      <h2>{t("pages.content.statement.title")}</h2>
      <p>{t("pages.content.statement.body")}</p>

      <h2>{t("pages.content.status.title")}</h2>
      <p>{t("pages.content.status.body")}</p>
      <dl>
        {RIGHTS.map((status) => (
          <div key={status}>
            <dt>{t(`pages.content.status.name.${status}`)}</dt>
            <dd>{t(`pages.content.status.says.${status}`)}</dd>
          </div>
        ))}
      </dl>

      <h2>{t("pages.content.review.title")}</h2>
      <p>{t("pages.content.review.body")}</p>

      <h2>{t("pages.content.refused.title")}</h2>
      <ul>
        <li>{t("pages.content.refused.download")}</li>
        <li>{t("pages.content.refused.invent")}</li>
        <li>{t("pages.content.refused.voice")}</li>
        <li>{t("pages.content.refused.safety")}</li>
        <li>{t("pages.content.refused.place")}</li>
      </ul>

      <h2>{t("pages.content.withdraw.title")}</h2>
      <p>{t("pages.content.withdraw.recording")}</p>
      <p>{t("pages.content.withdraw.film")}</p>
      <p>{t("pages.content.withdraw.report")}</p>
      <p>
        <Link href="/contact">{t("footer.contact")}</Link>
      </p>
    </DocPage>
  );
}
