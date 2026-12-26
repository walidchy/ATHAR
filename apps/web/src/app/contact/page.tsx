import type { Metadata } from "next";
import Link from "next/link";
import { DocPage } from "@/components/DocPage";
import { Notice } from "@/components/ui";
import { PROJECT } from "@/lib/project";
import { getI18n, serverApi } from "@/lib/server";
import type { Atlas } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("pages.contact.title"), description: t("pages.contact.lead") };
}

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ about?: string | string[] }> }) {
  const [{ t }, { about }] = await Promise.all([getI18n(), searchParams]);
  // A craft page sends its reader here to correct a fact: the message then starts about that craft.
  const craft =
    typeof about === "string" && about
      ? (await serverApi<Atlas>("/atlas"))?.crafts.find((each) => each.slug === about)
      : undefined;
  const subject = craft ? t("pages.contact.mail.subjectAbout", { craft: craft.name }) : t("pages.contact.mail.subject");

  return (
    <DocPage group="project" path="/contact" title={t("pages.contact.title")} lead={t("pages.contact.lead")}>
      {craft && (
        <div className="mt-8">
          <Notice title={t("pages.contact.about", { craft: craft.name })}>{t("pages.contact.aboutBody")}</Notice>
        </div>
      )}

      <h2>{t("pages.contact.mail.title")}</h2>
      <p>{t("pages.contact.mail.body")}</p>
      <p className="flex flex-wrap items-center gap-x-5 gap-y-3 pt-2">
        <a href={`mailto:${PROJECT.email}?subject=${encodeURIComponent(subject)}`} className="btn btn-env">
          {t("pages.contact.mail.write", { name: PROJECT.maintainer })}
        </a>
        <span dir="ltr" className="text-muted">
          {PROJECT.email}
        </span>
      </p>

      <h2>{t("pages.contact.code.title")}</h2>
      <p>{t("pages.contact.code.body")}</p>
      <p>
        <a href={PROJECT.repository} target="_blank" rel="noopener noreferrer">
          {t("pages.contact.code.open")}
        </a>
      </p>

      <h2>{t("pages.contact.security.title")}</h2>
      <p>{t("pages.contact.security.body")}</p>

      <h2>{t("pages.contact.craft.title")}</h2>
      <p>{t("pages.contact.craft.body")}</p>
      <p>
        <Link href="/contribute?tab=name">{t("pages.contact.craft.open")}</Link>
      </p>
    </DocPage>
  );
}
