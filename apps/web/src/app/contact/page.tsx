import type { Metadata } from "next";
import Link from "next/link";
import { CopyButton } from "@/components/CopyButton";
import { DocPage } from "@/components/DocPage";
import { EnvCard } from "@/components/ui";
import { contactHref, letterBody, mailto, reasonFor, type Reason } from "@/lib/letter";
import { PROJECT } from "@/lib/project";
import { getI18n, serverApi, SITE } from "@/lib/server";
import type { World } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("pages.contact.title"), description: t("pages.contact.lead") };
}

type Search = { about?: string | string[]; for?: string | string[] };

export default async function ContactPage({ searchParams }: { searchParams: Promise<Search> }) {
  const [{ t }, wanted] = await Promise.all([getI18n(), searchParams]);
  const craft =
    typeof wanted.about === "string" && wanted.about
      ? await serverApi<World>(`/crafts/${encodeURIComponent(wanted.about)}`)
      : null;
  const reason = reasonFor(wanted.for, craft);

  return (
    <DocPage group="project" path="/contact" title={t("pages.contact.title")} lead={t("pages.contact.lead")}>
      {reason ? (
        <Matter reason={reason} craft={craft} />
      ) : (
        <>
          <h2>{t("pages.contact.mail.title")}</h2>
          <p>{t("pages.contact.mail.body")}</p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <a href={mailto(PROJECT.email, t("pages.contact.mail.subject"))} className="btn btn-env">
              {t("pages.contact.mail.write", { name: PROJECT.maintainer })}
            </a>
            <CopyButton text={PROJECT.email}>{t("pages.contact.mail.copy")}</CopyButton>
          </div>
          <p dir="ltr" className="text-muted rtl:text-end">
            {PROJECT.email}
          </p>
        </>
      )}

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

/** What the reader came to say, with the letter already begun. A craft keeps the colours of its own page. */
async function Matter({ reason, craft }: { reason: Reason; craft: World | null }) {
  const { t } = await getI18n();
  const question = reason === "answer" ? craft?.open_questions[0] : undefined;

  const about = craft
    ? [t("pages.contact.letter.craft", { name: craft.name }), `${SITE}/crafts/${craft.slug}`]
    : [t("pages.contact.letter.craft", { name: "" }).trim()];
  if (question) about.push(t("pages.contact.letter.question", { question }));
  const asked = {
    answer: [t("pages.contact.letter.answer"), t("pages.contact.letter.source")],
    fact: [t("pages.contact.letter.change"), t("pages.contact.letter.source")],
    film: [t("pages.contact.letter.film"), t("pages.contact.letter.seen")],
  }[reason];
  const subject = craft
    ? t(reason === "film" ? "pages.contact.letter.filmOf" : "pages.contact.letter.about", { craft: craft.name })
    : t("pages.contact.letter.aFilm");
  const body = letterBody(about, asked);

  const matter = (
    <>
      {craft && (
        <p className="text-sm">
          <Link href={`/crafts/${craft.slug}`}>{craft.name}</Link>
        </p>
      )}
      <h2 className="mt-2 text-3xl">{question ?? t(`pages.contact.matter.${reason === "film" ? "film" : "fact"}`)}</h2>
      <p className="mt-3">{t(`pages.contact.matter.${reason}Body`)}</p>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <a href={mailto(PROJECT.email, subject, body)} className="btn btn-env">
          {t(question ? "pages.contact.matter.answer" : "pages.contact.matter.write")}
        </a>
        <CopyButton text={`${PROJECT.email}\n${subject}\n\n${body}`}>{t("pages.contact.matter.copy")}</CopyButton>
      </div>
      <p className="mt-4 text-sm">{t("pages.contact.matter.note", { email: PROJECT.email })}</p>
      {question && craft && (
        <p className="mt-1 text-sm">
          <Link href={contactHref(craft.slug, "fact")}>{t("pages.contact.matter.other")}</Link>
        </p>
      )}
    </>
  );
  return craft ? (
    <EnvCard env={craft.environment} className="mt-8">
      {matter}
    </EnvCard>
  ) : (
    <div className="panel mt-8 p-6">{matter}</div>
  );
}
